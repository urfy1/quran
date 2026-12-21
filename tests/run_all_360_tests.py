import argparse
import concurrent.futures
import json
import os
import pathlib
import shutil
import socket
import statistics
import subprocess
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]


def find_npm() -> str:
    for candidate in ("npm.cmd", "npm"):
        found = shutil.which(candidate)
        if found:
            return found
    return "npm.cmd" if os.name == "nt" else "npm"


def find_npx() -> str:
    for candidate in ("npx.cmd", "npx"):
        found = shutil.which(candidate)
        if found:
            return found
    return "npx.cmd" if os.name == "nt" else "npx"


def run_cmd(cmd: list[str], extra_env: dict[str, str] | None = None, timeout: int = 300) -> dict:
    env = os.environ.copy()
    if extra_env:
        env.update(extra_env)
    started = time.perf_counter()
    proc = subprocess.run(
        cmd,
        cwd=str(ROOT),
        env=env,
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    elapsed_s = round(time.perf_counter() - started, 2)
    return {
        "cmd": " ".join(cmd),
        "returncode": proc.returncode,
        "elapsed_s": elapsed_s,
        "stdout_tail": "\n".join(proc.stdout.splitlines()[-20:]),
        "stderr_tail": "\n".join(proc.stderr.splitlines()[-20:]),
    }


def verify_offline_features() -> list[str]:
    failures = []
    required = {
        ROOT / "src/audioHistoryService.js": [
            "recordListenedAyah",
            "getListenedHistory",
            "clearListenedHistory",
            "getCachedAudioSummary",
            "qalam_listened_ayah_history_v1",
        ],
        ROOT / "src/offlineAvailability.js": [
            "getOfflineAvailability",
            "textSurahs",
            "audioSurahs",
            "cachedAyahAudio",
        ],
        ROOT / "src/OfflineAudioDrawer.js": [
            "OfflineAudioDrawer",
            "Listened",
            "Stored Offline",
            "parseCachedKey",
        ],
        ROOT / "src/useQuranAudio.js": [
            "recordListenedAyah",
        ],
        ROOT / "src/QuranReaderPage.js": [
            "OfflineAudioDrawer",
            "getOfflineAvailability",
            "showing saved content only",
            "onOfflineDrawerOpen",
        ],
    }
    for path, tokens in required.items():
        if not path.exists():
            failures.append(f"Missing file: {path.relative_to(ROOT)}")
            continue
        content = path.read_text(encoding="utf-8", errors="replace")
        for token in tokens:
            if token not in content:
                failures.append(f"{path.relative_to(ROOT)} missing token: {token}")

    audio_path = ROOT / "src/useQuranAudio.js"
    if audio_path.exists():
        import_count = sum(
            1
            for line in audio_path.read_text(encoding="utf-8", errors="replace").splitlines()
            if "import" in line and "audioHistoryService" in line
        )
        if import_count != 1:
            failures.append(
                f"src/useQuranAudio.js has {import_count} audioHistoryService imports (expected 1)"
            )

    page_path = ROOT / "src/QuranReaderPage.js"
    if page_path.exists():
        page_text = page_path.read_text(encoding="utf-8", errors="replace")
        if "cachedAyahAudio,\r\n  useEffect(" in page_text or "cachedAyahAudio,\n  useEffect(" in page_text:
            failures.append("src/QuranReaderPage.js has useEffect nested inside useQuranAudio destructuring")
        if "aria-label=" not in page_text:
            failures.append("src/QuranReaderPage.js missing aria-label attributes for controls")
    return failures


def hit_url(url: str, timeout: float = 8.0) -> tuple[int, float, str | None, str | None]:
    started = time.perf_counter()
    req = urllib.request.Request(url, headers={"User-Agent": "quran-pwa-360-runner/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read()
            return resp.status, (time.perf_counter() - started) * 1000, resp.headers.get("Retry-After"), None
    except urllib.error.HTTPError as exc:
        retry_after = exc.headers.get("Retry-After") if exc.headers else None
        return exc.code, (time.perf_counter() - started) * 1000, retry_after, str(exc)
    except Exception as exc:
        return 0, (time.perf_counter() - started) * 1000, None, str(exc)


def run_load_probe(label: str, urls: list[str], users: int, requests_per_user: int, concurrency: int) -> dict:
    total_requests = users * requests_per_user
    work_items = [urls[i % len(urls)] for i in range(total_requests)]
    latencies, statuses, retry_afters, errors = [], {}, [], []
    rate_limited = 0

    wall_start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        for code, ms, retry_after, err in pool.map(hit_url, work_items):
            latencies.append(ms)
            statuses[str(code)] = statuses.get(str(code), 0) + 1
            if retry_after:
                retry_afters.append(retry_after)
            if code == 429:
                rate_limited += 1
            if code == 0 or code >= 400:
                errors.append(f"{code}: {err}")

    wall_s = max(time.perf_counter() - wall_start, 1e-6)
    latencies.sort()
    p95_idx = min(len(latencies) - 1, int(len(latencies) * 0.95))
    return {
        "label": label,
        "targets": urls,
        "total_requests": total_requests,
        "rps": round(total_requests / wall_s, 2),
        "statuses": statuses,
        "rate_limited_429": rate_limited,
        "retry_after_samples": retry_afters[:5],
        "error_count": len(errors),
        "latency_ms": {
            "min": round(latencies[0], 2) if latencies else 0,
            "median": round(statistics.median(latencies), 2) if latencies else 0,
            "p95": round(latencies[p95_idx], 2) if latencies else 0,
            "max": round(latencies[-1], 2) if latencies else 0,
        },
        "sample_errors": errors[:5],
    }


def port_open(host: str, port: int) -> bool:
    try:
        with socket.create_connection((host, port), timeout=0.5):
            return True
    except OSError:
        return False


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--users", type=int, default=30)
    parser.add_argument("--requests-per-user", type=int, default=5)
    parser.add_argument("--concurrency", type=int, default=20)
    parser.add_argument("--api-url", default="https://api.alquran.cloud/v1")
    parser.add_argument("--api-concurrency", type=int, default=3)
    parser.add_argument("--skip-unit", action="store_true")
    parser.add_argument("--skip-build", action="store_true")
    parser.add_argument("--skip-api", action="store_true")
    parser.add_argument("--skip-e2e", action="store_true")
    args = parser.parse_args()

    npm, npx = find_npm(), find_npx()
    report = {"steps": {}, "load_reports": []}
    failed = False

    failures = verify_offline_features()
    report["steps"]["static_contract"] = {"ok": len(failures) == 0, "failures": failures}
    failed = failed or bool(failures)

    if not args.skip_unit:
        res = run_cmd([npm, "test", "--", "--watchAll=false", "--passWithNoTests"], {"CI": "true"})
        report["steps"]["unit_tests"] = res
        failed = failed or res["returncode"] != 0

    if not args.skip_build:
        res = run_cmd([npm, "run", "build"], {"CI": "true"}, timeout=600)
        report["steps"]["production_build"] = res
        failed = failed or res["returncode"] != 0

    base_url = f"http://127.0.0.1:{args.port}"
    started_server = None
    try:
        if not port_open("127.0.0.1", args.port):
            started_server = subprocess.Popen(
                [npx, "serve", "-s", "build", "-l", str(args.port)],
                cwd=str(ROOT),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            for _ in range(30):
                if port_open("127.0.0.1", args.port):
                    break
                time.sleep(0.5)

        if not port_open("127.0.0.1", args.port):
            report["steps"]["static_load"] = {"ok": False, "error": f"Server did not open :{args.port}"}
            failed = True
        else:
            st = run_load_probe("static_bundle", [f"{base_url}/", f"{base_url}/manifest.json"], args.users, args.requests_per_user, args.concurrency)
            report["load_reports"].append(st)
            hard_err = st["error_count"] - st["rate_limited_429"]
            report["steps"]["static_load"] = {"ok": hard_err == 0}
            failed = failed or hard_err > 0

        if not args.skip_api and args.api_url:
            api = args.api_url.rstrip("/")
            al = run_load_probe("upstream_api_burst", [f"{api}/surah/1", f"{api}/surah/112"], min(args.users, 10), 2, args.api_concurrency)
            report["load_reports"].append(al)
            hard_err = al["error_count"] - al["rate_limited_429"]
            report["steps"]["upstream_api_burst"] = {"ok": hard_err == 0}
            failed = failed or hard_err > 0

        if not args.skip_e2e:
            e2e = run_cmd([npx, "playwright", "test", "tests/e2e/offline_pwa.spec.js"], {"PW_BASE_URL": base_url}, timeout=180)
            report["steps"]["playwright_e2e"] = e2e
            failed = failed or e2e["returncode"] != 0
    finally:
        if started_server is not None and started_server.poll() is None:
            started_server.terminate()
            try:
                started_server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                started_server.kill()

    print(json.dumps(report, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())