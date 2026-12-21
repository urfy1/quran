import argparse, json, re, sys, time
from pathlib import Path

def static_audit(root: Path) -> dict:
    report = {"files": {}}
    for name in ("QuranReaderPage.js", "useQuranAudio.js", "AyahCard.js"):
        p = root / "src" / name
        if not p.exists():
            report["files"][name] = {"missing": True}
            continue
        text = p.read_text(encoding="utf-8", errors="replace")
        report["files"][name] = {
            "jumpLockRef_mentions": len(re.findall(r"\bjumpLockRef\b", text)),
            "scrollIntoView": [{"line": i + 1, "code": l.strip()} for i, l in enumerate(text.splitlines()) if "scrollIntoView" in l],
            "scrollTo": [{"line": i + 1, "code": l.strip()} for i, l in enumerate(text.splitlines()) if "scrollTo(" in l],
        }
    reader = (root / "src" / "QuranReaderPage.js").read_text(encoding="utf-8", errors="replace")
    lock_pos = reader.find("const jumpLockRef = useRef")
    audio_pos = reader.find("useQuranAudio({")
    report["jumpLockRef_before_useQuranAudio"] = (lock_pos != -1 and audio_pos != -1 and lock_pos < audio_pos)
    return report

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--project-root", default=".")
    ap.add_argument("--url", default="")
    ap.add_argument("--target", type=int, default=25)
    args = ap.parse_args()
    root = Path(args.project_root).resolve()
    out = {"ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "static_audit": static_audit(root)}
    if args.url:
        try:
            from playwright.sync_api import sync_playwright
            logs, errs = [], []
            with sync_playwright() as p:
                b = p.chromium.launch(headless=True)
                page = b.new_page(viewport={"width": 1280, "height": 900})
                page.on("console", lambda m: logs.append({"type": m.type, "text": m.text}))
                page.on("pageerror", lambda e: errs.append(str(e)))
                page.goto(args.url, wait_until="domcontentloaded", timeout=25000)
                page.wait_for_timeout(4000)
                page.evaluate("""() => {
                    window.__ev = [];
                    window.__scrollWrites = [];
                    const desc = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
                    if (desc && desc.set) {
                        Object.defineProperty(Element.prototype, "scrollTop", {
                            get: desc.get,
                            set(v) {
                                if (this === document.documentElement || this === document.body) {
                                    window.__scrollWrites.push({ t: Math.round(performance.now()), v, active: document.activeElement?.tagName || null, id: document.activeElement?.id || null });
                                }
                                return desc.set.call(this, v);
                            },
                            configurable: true,
                        });
                    }
                    const push = (kind, extra) => window.__ev.push({ t: Math.round(performance.now()), kind, scrollY: Math.round(window.scrollY), ...extra });
                    const oST = window.scrollTo.bind(window);
                    window.scrollTo = (...a) => { push("scrollTo", { a: a.map(String) }); return oST(...a); };
                    const oIV = Element.prototype.scrollIntoView;
                    Element.prototype.scrollIntoView = function(...a) { push("scrollIntoView", { id: this.id || null, ayah: this.dataset?.ayah || null }); return oIV.apply(this, a); };
                }""")
                try:
                    page.wait_for_selector('[id^="ayah-"]', timeout=3000)
                except Exception:
                    loaded = False
                    for _ in range(3):
                        try:
                            page.wait_for_function("() => (document.body?.innerText || '').includes('Al-Baqara')", timeout=12000)
                            loaded = True
                            break
                        except Exception:
                            page.reload(wait_until="domcontentloaded", timeout=25000)
                    if not loaded:
                        raise RuntimeError("Al-Baqara never hydrated after 3 reloads")
                    sel = page.locator("select").first
                    sel.select_option(value="2")
                    sel.dispatch_event("change")
                    try:
                        page.wait_for_selector('[id^="ayah-"]', timeout=20000)
                    except Exception:
                        diag = page.evaluate("() => ({ url: location.href, title: document.title, rootLen: (document.getElementById('root')?.innerHTML || '').length, text: (document.body?.innerText || '').slice(0, 300) })")
                        raise RuntimeError(f"No ayah cards rendered before timeout: {diag}")
                card_count = page.locator('[id^="ayah-"]').count()
                cards = page.locator('[id^="ayah-"]')
                card_idx = min(2, card_count - 1) if card_count > 0 else 0
                target_card = cards.nth(card_idx)
                target_card.scroll_into_view_if_needed(timeout=5000)
                ayah_num_btn = target_card.get_by_role("button", name="Ayah Number").first
                if ayah_num_btn.count() > 0:
                    ayah_num_btn.click(timeout=5000)
                else:
                    target_card.click(timeout=5000)

                menu_btn = target_card.get_by_role("button", name="Share and download options").first
                used_audio_fallback = False
                try:
                    menu_btn.wait_for(state="visible", timeout=2500)
                except Exception:
                    play_btn = target_card.get_by_role("button", name="Play Ayah Audio").first
                    if play_btn.count() > 0:
                        play_btn.click(timeout=5000)
                        used_audio_fallback = True
                    menu_btn.wait_for(state="visible", timeout=5000)

                menu_btn.click(timeout=5000)

                jump_item = page.locator('[role="menuitem"]').filter(has_text="Jump").first
                try:
                    jump_item.wait_for(state="visible", timeout=5000)
                except Exception:
                    jump_item = page.get_by_text("Jump", exact=False).locator("visible=true").first
                    jump_item.wait_for(state="visible", timeout=5000)
                jump_item.click(timeout=5000)

                if used_audio_fallback:
                    stop_btn = page.get_by_role("button", name="Stop Ayah Audio").first
                    if stop_btn.count() > 0:
                        stop_btn.click(timeout=3000)

                dialog = page.get_by_role("dialog").last
                dialog.wait_for(state="visible", timeout=5000)
                target_str = str(args.target)
                modal_select = dialog.locator("select").first
                if modal_select.count() > 0:
                    modal_select.select_option(value=target_str)
                    modal_select.dispatch_event("change")
                else:
                    modal_input = dialog.locator("input").first
                    modal_input.fill(target_str)
                dialog.get_by_role("button", name="Go").click(timeout=5000)


                scroller_info = page.evaluate("""() => {
                    const el = document.getElementById('ayah-25');
                    const se = document.scrollingElement;
                    const ancestors = [];
                    let cur = el ? el.parentElement : null;
                    while (cur && cur !== document.body) {
                        const cs = getComputedStyle(cur);
                        if (/(auto|scroll|clip)/.test(cs.overflowY) || cur.scrollHeight > cur.clientHeight + 4) {
                            ancestors.push({
                                tag: cur.tagName,
                                id: cur.id || null,
                                overflowY: cs.overflowY,
                                scrollTop: cur.scrollTop,
                                clientHeight: cur.clientHeight,
                                scrollHeight: cur.scrollHeight,
                            });
                        }
                        cur = cur.parentElement;
                    }
                    return {
                        windowScrollY: window.scrollY,
                        scrollingElementTop: se ? se.scrollTop : null,
                        ayahRect: el ? el.getBoundingClientRect().toJSON() : null,
                        ancestors,
                    };
                }""")

                post_go_check = page.evaluate("""() => {
                    const el = document.getElementById('ayah-25');
                    const rect = el ? el.getBoundingClientRect() : null;
                    const beforeY = window.scrollY;
                    const targetY = rect ? Math.max(0, Math.round(window.scrollY + rect.top - window.innerHeight * 0.35)) : null;
                    return { beforeY, rectTop: rect ? rect.top : null, targetY };
                }""")

                snaps = []
                for ms in (150, 500, 1200, 2200, 3800, 5000):
                    wait = ms if not snaps else ms - snaps[-1]["ms"]
                    page.wait_for_timeout(wait)
                    snaps.append(page.evaluate("([ms, t]) => { const el = document.getElementById('ayah-' + t); return { ms, scrollY: Math.round(window.scrollY), cards: document.querySelectorAll('[id^=\"ayah-\"]').length, top: el ? Math.round(el.getBoundingClientRect().top) : null }; }", [ms, args.target]))
                opts = modal_select.locator("option").all_inner_texts() if modal_select.count() > 0 else []
                val = target_str
                out["browser"] = {"ok": True, "options": len(opts), "selected": val, "card_count": card_count, "snaps": snaps, "scroller_info": scroller_info, "post_go_check": post_go_check, "events": page.evaluate("() => window.__ev"), "scroll_writes": page.evaluate("() => window.__scrollWrites || []"), "logs": logs[-20:], "errors": errs}
                b.close()
        except Exception as exc:
            out["browser"] = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
    print(json.dumps(out, indent=2))
    return 0

if __name__ == "__main__":
    sys.exit(main())