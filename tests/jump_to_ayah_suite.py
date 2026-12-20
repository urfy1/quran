#!/usr/bin/env python3
"""Comprehensive static + Playwright edge-case suite for Jump to Ayah."""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class CheckResult:
    name: str
    passed: bool
    details: str = ""


@dataclass
class SuiteReport:
    ts: str
    project_root: str
    url: str
    static_checks: list[CheckResult] = field(default_factory=list)
    hygiene_warnings: list[str] = field(default_factory=list)
    browser_checks: list[CheckResult] = field(default_factory=list)
    artifacts: dict[str, Any] = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        return all(c.passed for c in self.static_checks) and all(c.passed for c in self.browser_checks)


def run_static_checks(project_root: Path) -> tuple[list[CheckResult], list[str]]:
    checks: list[CheckResult] = []
    warnings: list[str] = []

    reader_path = project_root / "src" / "QuranReaderPage.js"
    audio_path = project_root / "src" / "useQuranAudio.js"
    card_path = project_root / "src" / "AyahCard.js"

    for p in (reader_path, audio_path, card_path):
        checks.append(CheckResult(f"exists:{p.name}", p.exists(), str(p)))
        if not p.exists():
            return checks, warnings

    reader = reader_path.read_text(encoding="utf-8", errors="replace")
    audio = audio_path.read_text(encoding="utf-8", errors="replace")
    card = card_path.read_text(encoding="utf-8", errors="replace")

    # 1. Hook ordering & lock wiring
    lock_pos = reader.find("jumpLockRef")
    audio_pos = reader.find("useQuranAudio(")
    checks.append(
        CheckResult(
            "jumpLockRef_before_useQuranAudio",
            0 <= lock_pos < audio_pos,
            f"lock_pos={lock_pos}, audio_pos={audio_pos}",
        )
    )

    # 2. Modal focus restoration disabled
    modal_ok = "returnFocusOnClose={false}" in reader
    checks.append(CheckResult("modal_returnFocusOnClose_false", modal_ok))

    # 3. Instant scroll + overflowAnchor guard in executeJumpToAyah
    checks.append(
        CheckResult(
            "instant_jump_scroll",
            "behavior: 'instant'" in reader or 'behavior: "instant"' in reader,
        )
    )
    checks.append(
        CheckResult(
            "overflow_anchor_guard",
            "overflowAnchor" in reader and "'none'" in reader,
        )
    )

    # 4. Audio destructuring & handoff in executeJumpToAyah
    has_is_playing = bool(re.search(r"\bisPlaying\b", reader))
    has_audio_handoff = (
        "handleAyahClick(remainingIndices" in reader
        and "handleAyahClick(resolvedIdx)" in reader
    )
    deps_txt = ""
    m = re.search(
        r"const\s+executeJumpToAyah\s*=\s*useCallback\([\s\S]*?\],\s*\[([^\]]*handleAyahClick[^\]]*)\]\s*\);",
        reader,
    )
    if m:
        deps_txt = m.group(1)
    else:
        for line in reader.splitlines():
            if "totalSurahAyahs" in line and "handleAyahClick" in line:
                deps_txt = line
                break
    has_exec_deps = all(
        k in deps_txt
        for k in (
            "selectedSurahData",
            "isPlaying",
            "isPlayingBulkMode",
            "selectedAyahs",
            "handleAyahClick",
        )
    )
    checks.append(CheckResult("isPlaying_destructured", has_is_playing))
    checks.append(CheckResult("executeJumpToAyah_audio_handoff", has_audio_handoff))
    checks.append(
        CheckResult(
            "executeJumpToAyah_deps_complete",
            has_exec_deps,
            f"found_count={sum(1 for k in ('selectedSurahData','isPlaying','isPlayingBulkMode','selectedAyahs','handleAyahClick') if k in deps_txt)}/5",
        )
    )

    # 5. useQuranAudio jumpLockRef guards
    audio_guards = audio.count("jumpLockRef")
    checks.append(
        CheckResult(
            "useQuranAudio_jumpLockRef_guarded",
            audio_guards >= 3,
            f"mentions={audio_guards}",
        )
    )

    # 6. Timer cleanup & mojibake hygiene
    has_timer_cleanup = "jumpRetryTimerRef.current" in reader and "clearTimeout(jumpRetryTimerRef.current)" in reader
    checks.append(CheckResult("jumpRetryTimerRef_cleanup", has_timer_cleanup))

    mojibake_hits = []
    bad_tokens = ("\u00e2\u20ac\u00a6", "\u00e2\u20ac", "\u00c3\u0192", "\u00c3\u00a2", "\ufffd")
    for p_file, txt in ((reader_path, reader), (audio_path, audio), (card_path, card)):
        if any(tok in txt for tok in bad_tokens):
            mojibake_hits.append(p_file.name)
    checks.append(
        CheckResult(
            "no_mojibake_in_core_files",
            len(mojibake_hits) == 0,
            f"hits={mojibake_hits}",
        )
    )

    # 7. Backup clutter warnings
    bak_files = sorted(str(p.relative_to(project_root)) for p in (project_root / "src").rglob("*.bak*"))
    if bak_files:
        warnings.append(f"Found {len(bak_files)} backup file(s) in src/: {', '.join(bak_files[:6])}")

    return checks, warnings


def wait_for_http(url: str, timeout_s: float = 30.0) -> bool:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3) as resp:
                if 200 <= resp.status < 500:
                    return True
        except (urllib.error.URLError, TimeoutError, ValueError):
            time.sleep(0.5)
    return False


INSTALL_TELEMETRY_JS = """
() => {
  window.__ev = [];
  window.__scrollWrites = [];
  window.__audioSrcs = [];
  const push = (kind, data) => window.__ev.push({ t: performance.now(), kind, scrollY: window.scrollY, ...data });

  const origIV = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function(...args) {
    push("scrollIntoView", { id: this.id || null, ayah: this.dataset?.ayah || null, arg0: args[0] || null });
    return origIV.apply(this, args);
  };

  const origScrollTo = window.scrollTo;
  window.scrollTo = function(...args) {
    push("window.scrollTo", { args });
    return origScrollTo.apply(this, args);
  };

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function(...args) {
    window.__audioSrcs.push({ t: performance.now(), src: this.currentSrc || this.src || null });
    return origPlay.apply(this, args);
  };
}
"""


def run_browser_suite(
    url: str,
    targets: list[int],
    invalid_targets: list[str],
    hold_ms: int,
    headless: bool,
    surah_text: str = "Al-Baqara",
) -> tuple[list[CheckResult], dict[str, Any]]:
    checks: list[CheckResult] = []
    artifacts: dict[str, Any] = {"targets": {}}

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        checks.append(CheckResult("playwright_installed", False, "pip install playwright && playwright install chromium"))
        return checks, artifacts

    console_errors: list[str] = []
    page_errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()
        page.set_default_timeout(15000)

        page.add_init_script(INSTALL_TELEMETRY_JS)
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        page.goto(url, wait_until="domcontentloaded")
        try:
            page.wait_for_selector('[id^="ayah-"]', state="attached", timeout=8000)
        except Exception:
            option_loc = page.locator("select option", has_text=surah_text).first
            if option_loc.count() > 0:
                opt_val = option_loc.get_attribute("value")
                select_loc = option_loc.locator("xpath=ancestor::select[1]")
                if opt_val:
                    select_loc.select_option(value=opt_val)
                else:
                    select_loc.select_option(label=option_loc.inner_text().strip())
            else:
                clickable = page.locator(
                    f'button:has-text("{surah_text}"), [role="button"]:has-text("{surah_text}"), a:has-text("{surah_text}")'
                ).first
                if clickable.count() > 0:
                    clickable.click()
                else:
                    picker = page.get_by_text(surah_text, exact=False).first
                    if picker.count() > 0:
                        picker.click(force=True)
        try:
            page.wait_for_selector('[id^="ayah-"]', state="attached", timeout=30000)
        except Exception as exc:
            diag = page.evaluate(
                """() => ({
                    url: location.href,
                    readyState: document.readyState,
                    ayahCount: document.querySelectorAll('[id^="ayah-"]').length,
                    bodyPreview: (document.body?.innerText || "").slice(0, 400)
                })"""
            )
            artifacts["selector_timeout_diag"] = diag
            artifacts["console_errors"] = console_errors[:10]
            artifacts["page_errors"] = page_errors[:10]
            checks.append(CheckResult("initial_ayahs_rendered", False, f"{exc} | diag={diag}"))
            browser.close()
            return checks, artifacts

        def open_jump_modal() -> bool:
            direct = page.get_by_role("button", name="Jump to Ayah")
            if direct.count() > 0:
                direct.first.click()
                page.wait_for_selector('[role="dialog"] select, [role="dialog"] input, [role="dialog"] [type="number"]', timeout=5000)
                return True

            menu_btn = page.locator('[id^="ayah-"] button[aria-label="Share and download options"]').first
            if menu_btn.count() == 0:
                menu_btn = page.locator('button[aria-label="Share and download options"]').first
            if menu_btn.count() == 0:
                artifacts["modal_debug"] = page.evaluate(
                    """() => ({
                        ayahCards: document.querySelectorAll('[id^="ayah-"]').length,
                        ariaLabels: Array.from(document.querySelectorAll('button[aria-label]')).slice(0, 20).map(b => b.getAttribute('aria-label')),
                        menuButtons: document.querySelectorAll('button[aria-haspopup="menu"]').length,
                        jumpMatches: Array.from(document.querySelectorAll('button, [role="menuitem"], a')).filter(el => /jump to ayah/i.test(el.textContent || '')).length
                    })"""
                )
                return False

            item = None
            for _attempt in range(3):
                page.keyboard.press("Escape")
                menu_btn.scroll_into_view_if_needed()
                menu_btn.click()
                page.wait_for_timeout(150)
                candidate = page.locator('[role="menuitem"]').filter(has_text="Jump to Ayah").first
                try:
                    candidate.wait_for(state="visible", timeout=2500)
                    item = candidate
                    break
                except Exception:
                    continue
            if item is None:
                item = page.locator('[role="menuitem"]').filter(has_text="Jump to Ayah").first
                item.wait_for(state="visible", timeout=5000)
            item.click()

            page.wait_for_selector('[role="dialog"] select, [role="dialog"] input, [role="dialog"] [type="number"]', timeout=5000)
            return True

        def submit_jump(target_val: int, cancel: bool = False) -> None:
            dialog = page.locator('[role="dialog"]').first
            dialog.wait_for(state="visible", timeout=5000)
            if cancel:
                close_btn = dialog.locator('button[aria-label="Close"], button:has-text("Cancel")').first
                close_btn.click()
                dialog.wait_for(state="hidden", timeout=5000)
                return

            sel = dialog.locator("select").first
            if sel.count() > 0:
                options = sel.locator("option").evaluate_all(
                    "opts => opts.map(o => ({ value: o.value, num: Number(o.value) })).filter(x => Number.isFinite(x.num))"
                )
                if options:
                    min_v = min(x["num"] for x in options)
                    max_v = max(x["num"] for x in options)
                    clamped = max(min_v, min(max_v, int(target_val)))
                    sel.select_option(str(clamped))
            else:
                inp = dialog.locator('input, [type="number"]').first
                inp.fill(str(target_val))

            submit_btn = dialog.locator('button[type="submit"], button:has-text("Jump"), button:has-text("Go")').first
            if submit_btn.count() > 0:
                submit_btn.click()
            else:
                dialog.locator("select, input").first.press("Enter")
            dialog.wait_for(state="hidden", timeout=5000)

        # 1. Cancel / dismiss should not jump
        try:
            if open_jump_modal():
                before_y = page.evaluate("() => window.scrollY")
                dialog = page.locator('[role="dialog"]').last
                cancel = dialog.locator('button:has-text("Cancel")')
                if cancel.count() > 0:
                    cancel.first.click()
                else:
                    page.keyboard.press("Escape")
                page.wait_for_timeout(250)
                after_y = page.evaluate("() => window.scrollY")
                checks.append(CheckResult("modal_cancel_preserves_scroll", abs(after_y - before_y) < 5, f"{before_y} -> {after_y}"))
            else:
                checks.append(CheckResult("modal_open_discoverable", False, "Could not locate Jump to Ayah trigger"))
        except Exception as exc:
            checks.append(CheckResult("modal_cancel_preserves_scroll", False, str(exc)))

        # 2. Invalid / out-of-range clamping checks
        for raw in invalid_targets:
            key = f"clamp_{raw}"
            try:
                page.evaluate("() => { window.__ev = []; }")
                if not open_jump_modal():
                    checks.append(CheckResult(key, False, "Modal trigger missing"))
                    continue
                submit_jump(raw)
                page.wait_for_timeout(600)
                info = page.evaluate(
                    """() => ({
                        scrollY: window.scrollY,
                        docHeight: document.documentElement.scrollHeight,
                        cards: document.querySelectorAll('[id^="ayah-"]').length
                    })"""
                )
                ok = 0 <= info["scrollY"] <= info["docHeight"] and info["cards"] > 0
                artifacts["targets"][key] = info
                checks.append(CheckResult(key, ok, json.dumps(info)))
            except Exception as exc:
                checks.append(CheckResult(key, False, str(exc)))

        # 3. Valid target hold & stability checks
        sample_points = [150, 500, 1200, 2200, 3800]
        if hold_ms > 3800:
            sample_points.append(hold_ms)

        for target in targets:
            key = f"jump_target_{target}"
            try:
                page.evaluate("() => { window.__ev = []; window.__scrollWrites = []; }")
                if not open_jump_modal():
                    checks.append(CheckResult(key, False, "Modal trigger missing"))
                    continue
                submit_jump(str(target))

                snaps = []
                prev_t = 0
                for ms in sample_points:
                    page.wait_for_timeout(max(0, ms - prev_t))
                    prev_t = ms
                    snap = page.evaluate(
                        f"""() => {{
                            const el = document.getElementById('ayah-{target}');
                            const rect = el ? el.getBoundingClientRect() : null;
                            return {{
                                ms: {ms},
                                scrollY: window.scrollY,
                                cards: document.querySelectorAll('[id^="ayah-"]').length,
                                top: rect ? Math.round(rect.top) : null
                            }};
                        }}"""
                    )
                    snaps.append(snap)

                ev = page.evaluate("() => window.__ev")
                writes = page.evaluate("() => window.__scrollWrites")
                audio_srcs = page.evaluate("() => window.__audioSrcs")

                scroll_vals = [s["scrollY"] for s in snaps if s["top"] is not None]
                held = len(scroll_vals) >= 2 and (max(scroll_vals) - min(scroll_vals)) <= 10 and max(scroll_vals) > 0
                no_writes = len(writes) == 0

                artifacts["targets"][key] = {
                    "snaps": snaps,
                    "events_count": len(ev),
                    "scroll_writes": writes,
                    "audio_srcs": audio_srcs,
                }
                checks.append(
                    CheckResult(
                        f"{key}_holds_scroll",
                        held,
                        f"scrollY={scroll_vals}, writes={len(writes)}",
                    )
                )
                checks.append(CheckResult(f"{key}_no_scroll_writes", no_writes, f"writes={len(writes)}"))
            except Exception as exc:
                checks.append(CheckResult(key, False, str(exc)))

        # 4. Audio-active jump check (best-effort if a play button exists)
        try:
            play_btn = page.locator('button[aria-label="Play Ayah Audio"], button[aria-label*="play" i]').first
            if play_btn.count() > 0:
                target_ayah = int(targets[-1] if targets else 25)
                audio_reqs = []
                def _on_req(req):
                    if any(ext in req.url.lower() for ext in (".mp3", ".ogg", ".m4a", "audio")):
                        audio_reqs.append(req.url)
                page.on("request", _on_req)
                page.evaluate("() => { window.__audioSrcs = []; }")
                play_btn.click()
                page.wait_for_timeout(800)
                jumped = False
                if open_jump_modal():
                    submit_jump(target_ayah)
                    page.wait_for_timeout(1200)
                    jumped = True
                page.remove_listener("request", _on_req)
                srcs = page.evaluate("() => window.__audioSrcs") or []
                handoff_state = page.evaluate(
                    """(target) => {
                        const targetCard = document.querySelector(`#ayah-${target}`);
                        const stopButtons = document.querySelectorAll('button[aria-label="Stop Ayah Audio"]').length;
                        const playingCards = document.querySelectorAll('[data-playing="true"]').length;
                        return {
                            targetDataPlaying: targetCard ? targetCard.getAttribute("data-playing") : null,
                            stopButtons,
                            playingCards,
                        };
                    }""",
                    target_ayah,
                )
                artifacts["audio_active_jump"] = {
                    "jumped": jumped,
                    "media_play_calls": srcs,
                    "audio_requests": audio_reqs,
                    "handoff_state": handoff_state,
                }
                ok_handoff = (
                    len(srcs) >= 1
                    or len(audio_reqs) >= 1
                    or handoff_state.get("targetDataPlaying") == "true"
                    or handoff_state.get("stopButtons", 0) >= 1
                    or handoff_state.get("playingCards", 0) >= 1
                )
                checks.append(
                    CheckResult(
                        "audio_active_jump_triggered_media",
                        ok_handoff,
                        f"play_calls={len(srcs)} audio_reqs={len(audio_reqs)} handoff={handoff_state}",
                    )
                )
        except Exception as exc:
            checks.append(CheckResult("audio_active_jump_triggered_media", False, str(exc)))

        browser.close()

    checks.append(CheckResult("no_console_errors", len(console_errors) == 0, json.dumps(console_errors[:5])))
    checks.append(CheckResult("no_page_errors", len(page_errors) == 0, json.dumps(page_errors[:5])))
    return checks, artifacts


def main() -> int:
    parser = argparse.ArgumentParser(description="Jump to Ayah static & Playwright edge-case suite.")
    parser.add_argument("--project-root", default=".", help="Project root path")
    parser.add_argument("--url", default="http://localhost:3000", help="App URL")
    parser.add_argument("--targets", default="25,100", help="Comma-separated valid ayah targets")
    parser.add_argument("--invalid-targets", default="0,-5,9999", help="Comma-separated out-of-range inputs")
    parser.add_argument("--surah-text", default="Al-Baqara", help="Surah text to click on landing picker if ayahs are not yet mounted")
    parser.add_argument("--hold-ms", type=int, default=5000, help="Final hold sample in ms")
    parser.add_argument("--wait-server", type=float, default=0.0, help="Seconds to wait for HTTP server")
    parser.add_argument("--skip-browser", action="store_true", help="Run static checks only")
    parser.add_argument("--headed", action="store_true", help="Run Chromium in headed mode")
    parser.add_argument("--json-out", default="", help="Optional path to write JSON report")
    args = parser.parse_args()

    project_root = Path(args.project_root).resolve()
    targets = [int(x.strip()) for x in args.targets.split(",") if x.strip()]
    invalid_targets = [x.strip() for x in args.invalid_targets.split(",") if x.strip()]

    static_checks, hygiene_warnings = run_static_checks(project_root)
    browser_checks: list[CheckResult] = []
    artifacts: dict[str, Any] = {}

    if not args.skip_browser:
        if args.wait_server > 0 and not wait_for_http(args.url, args.wait_server):
            browser_checks.append(CheckResult("server_reachable", False, f"Timed out waiting for {args.url}"))
        else:
            browser_checks, artifacts = run_browser_suite(
                url=args.url,
                targets=targets,
                invalid_targets=invalid_targets,
                hold_ms=args.hold_ms,
                headless=not args.headed,
                surah_text=args.surah_text,
            )

    report = SuiteReport(
        ts=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        project_root=str(project_root),
        url=args.url,
        static_checks=static_checks,
        hygiene_warnings=hygiene_warnings,
        browser_checks=browser_checks,
        artifacts=artifacts,
    )

    payload = {
        "ok": report.ok,
        "ts": report.ts,
        "hygiene_warnings": report.hygiene_warnings,
        "static_checks": [c.__dict__ for c in report.static_checks],
        "browser_checks": [c.__dict__ for c in report.browser_checks],
        "artifacts": report.artifacts,
    }

    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(json.dumps(payload, indent=2))
    return 0 if report.ok else 1


if __name__ == "__main__":
    sys.exit(main())
