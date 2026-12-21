import argparse
import concurrent.futures
import json
import pathlib
import statistics
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]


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
        audio_lines = audio_path.read_text(encoding="utf-8", errors="replace").splitlines()
        import_count = sum(
            1 for line in audio_lines if "import" in line and "audioHistoryService" in line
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
    req = urllib.request.Request(url, headers={"User-Agent": "quran-pwa-360-test/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read()
            elapsed_ms = (time.perf_counter() - started) * 1000
            return resp.status, elapsed_ms, resp.headers.get("Retry-After"), None
    except urllib.error.HTTPError as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        retry_after = exc.headers.get("Retry-After") if exc.headers else None
        return exc.code, elapsed_ms, retry_after, str(exc)
    except Exception as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        return 0, elapsed_ms, None, str(exc)


def run_load_probe(
    label: str,
    urls: list[str],
    users: int,
    requests_per_user: int,
    concurrency: int,
) -> dict:
    total_requests = users * requests_per_user
    work_items = [urls[i % len(urls)] for i in range(total_requests)]

    latencies = []
    statuses = {}
    retry_afters = []
    rate_limited = 0
    errors = []

    wall_start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = [pool.submit(hit_url, url) for url in work_items]
        for fut in concurrent.futures.as_completed(futures):
            code, ms, retry_after, err = fut.result()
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
        "users": users,
        "requests_per_user": requests_per_user,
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


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="", help="Static app URL for load test")
    parser.add_argument("--api-url", default="", help="Optional upstream API URL for 429 burst probe")
    parser.add_argument("--users", type=int, default=30)
    parser.add_argument("--requests-per-user", type=int, default=5)
    parser.add_argument("--concurrency", type=int, default=20)
    parser.add_argument("--api-concurrency", type=int, default=4)
    args = parser.parse_args()

    failures = verify_offline_features()
    print(json.dumps({"offline_check_failures": failures}, indent=2))

    reports = []
    if args.base_url:
        base = args.base_url.rstrip("/")
        reports.append(
            run_load_probe(
                "static_bundle",
                [f"{base}/", f"{base}/manifest.json"],
                args.users,
                args.requests_per_user,
                args.concurrency,
            )
        )

    if args.api_url:
        api = args.api_url.rstrip("/")
        reports.append(
            run_load_probe(
                "upstream_api_burst",
                [f"{api}/surah/1", f"{api}/surah/112"],
                min(args.users, 10),
                2,
                args.api_concurrency,
            )
        )

    if reports:
        print(json.dumps({"load_reports": reports}, indent=2))

    hard_errors = any(r["error_count"] - r["rate_limited_429"] > 0 for r in reports)
    return 1 if (failures or hard_errors) else 0


if __name__ == "__main__":
    raise SystemExit(main())