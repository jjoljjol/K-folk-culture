#!/usr/bin/env python3
"""K-Folk Culture E2E 검증 (Playwright + 로컬 정적 서버)

검사
  · 콘솔 오류 / 페이지 예외 0
  · 데스크톱·모바일에서 가로 넘침 0 (모든 탭)
  · 필터·검색·상세·스크랩·룰렛 잠금·내보내기/가져오기·테마 동작
  · manifest 200, 서비스워커 등록
  · 스크린샷 저장

사용:
  python3 tests/e2e_check.py --shots downloads
  (headless Chromium은 `python3 -m playwright install chromium` 으로 준비)
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import socketserver
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
PORT = 8765
BASE = "http://127.0.0.1:0"

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(("PASS  " if ok else "FAIL  ") + name + (f" — {detail}" if detail else ""))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):  # 서버 로그 소음 제거
        pass


class ReusableServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def serve() -> tuple[socketserver.TCPServer, str]:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = ReusableServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}"


def overflow(page) -> int:
    return int(page.evaluate("Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth"))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default="downloads", help="스크린샷 저장 디렉터리(워크스페이스 기준)")
    ap.add_argument("--json", default="", help="결과 JSON 저장 경로")
    args = ap.parse_args()

    candidates = [
        os.environ.get("KFC_LDLIB", ""),
        str(ROOT.parent / ".libs" / "sys" / "usr" / "lib" / "x86_64-linux-gnu"),
        "/workspace/.libs/sys/usr/lib/x86_64-linux-gnu",
    ]
    for candidate in candidates:
        if candidate and Path(candidate).is_dir():
            os.environ["LD_LIBRARY_PATH"] = candidate + ":" + os.environ.get("LD_LIBRARY_PATH", "")
            break

    from playwright.sync_api import sync_playwright

    shots = Path(args.shots)
    if not shots.is_absolute():
        shots = ROOT.parent / shots
    shots.mkdir(parents=True, exist_ok=True)

    httpd, base = serve()
    console_errors: list[str] = []
    page_errors: list[str] = []

    try:
        with sync_playwright() as p:
            exe = os.environ.get("KFC_CHROMIUM") or None
            browser = p.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-dev-shm-usage"])

            # ---------- 데스크톱 ----------
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1, locale="ko-KR")
            page = ctx.new_page()
            page.on("console", lambda m: console_errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(f"pageerror: {e}"))

            page.goto(base + "/index.html", wait_until="load")
            page.wait_for_function("window.__kfolkDebug && window.__kfolkDebug.ready === true", timeout=15000)
            page.wait_for_timeout(400)

            total = page.locator(".card").count()
            check("데스크톱: 카드 렌더", total == 44, f"{total}건")
            check("데스크톱: 가로 넘침 없음", overflow(page) <= 0, f"overflow={overflow(page)}px")

            page.screenshot(path=str(shots / "k-folk-culture-desktop.png"))
            check("데스크톱 스크린샷", (shots / "k-folk-culture-desktop.png").exists())

            # 검색
            page.fill("#search", "성주")
            page.wait_for_timeout(300)
            n_search = page.locator(".card").count()
            check("검색 '성주'", 1 <= n_search <= 3, f"{n_search}건")
            page.fill("#search", "")
            page.wait_for_timeout(300)

            # 분야 필터
            page.click('#filter-category [data-cat="요괴·전승"]')
            page.wait_for_timeout(200)
            n_cat = page.locator(".card").count()
            check("분야 필터(요괴·전승)", n_cat == 6, f"{n_cat}건")
            page.click('#filter-category [data-cat=""]')
            page.wait_for_timeout(200)

            # 분위기 필터 + 지역
            page.click('#filter-mood [data-mood="생멸"]')
            page.wait_for_timeout(200)
            n_mood = page.locator(".card").count()
            check("분위기 필터(생멸)", n_mood > 0, f"{n_mood}건")
            page.click('#filter-mood [data-mood=""]')
            page.wait_for_timeout(200)

            # 상세 모달 + 스크랩 저장
            page.click('.card button[data-open]')
            page.wait_for_selector("#modal:not([hidden])")
            has_fact = page.locator(".block-fact").count() == 1
            has_creative = page.locator(".block-creative").count() == 1
            check("상세: 사실/창작 블록 분리", has_fact and has_creative)
            src_href = page.get_attribute(".src-line a", "href") or ""
            check("상세: 출처 링크", src_href.startswith("https://"), src_href[:60])
            page.fill("#modal-memo", "E2E 검증용 메모")
            page.click("#modal-save")
            page.wait_for_timeout(300)
            check("스크랩 저장", page.locator("#count-scrap").inner_text() == "1")

            # 룰렛
            page.click('.tab[data-view="roulette"]')
            page.click("#btn-roll")
            page.wait_for_function("!document.querySelector('#seed-text').textContent.includes('아직 조합하지')", timeout=5000)
            page.wait_for_timeout(100)
            seed = page.locator("#seed-text").inner_text()
            check("룰렛: 시드 문장 생성", len(seed) > 40 and "금기" in seed and "대가" in seed, seed.split("\n")[0][:50])
            being_before = page.locator("#slot-being").inner_text()
            page.click('.lock-btn[data-lock="being"]')
            page.click("#btn-roll")
            page.wait_for_timeout(150)
            page.click("#btn-roll")
            page.wait_for_timeout(150)
            being_after = page.locator("#slot-being").inner_text()
            check("룰렛: 슬롯 잠금 유지", being_before == being_after, f"{being_before} == {being_after}")
            check("룰렛: 가로 넘침 없음", overflow(page) <= 0, f"overflow={overflow(page)}px")
            page.screenshot(path=str((ROOT.parent / "work") / "kfolk-roulette.png"))

            # 스크랩북
            page.click('.tab[data-view="scrap"]')
            page.wait_for_timeout(200)
            check("스크랩북: 항목 표시", page.locator(".scrap-item").count() >= 1)
            check("스크랩북: 가로 넘침 없음", overflow(page) <= 0, f"overflow={overflow(page)}px")

            # 폴더 추가
            page.fill("#new-folder", "E2E 폴더")
            page.click("#btn-add-folder")
            page.wait_for_timeout(200)
            check("폴더 추가", page.locator("#io-folder-count").inner_text() == "1")

            # 룰렛 조합 저장
            page.click('.tab[data-view="roulette"]')
            page.click("#btn-roll-save")
            page.wait_for_timeout(200)
            page.click('.tab[data-view="scrap"]')
            page.wait_for_timeout(250)
            check("룰렛 조합 스크랩", page.locator("[data-combo]").count() == 1)

            # 내보내기
            page.click('.tab[data-view="io"]')
            page.wait_for_timeout(150)
            with page.expect_download() as dl_info:
                page.click("#btn-export-scrap")
            dl = dl_info.value
            tmp = Path(tempfile.mkdtemp()) / dl.suggested_filename
            dl.save_as(str(tmp))
            exported = json.loads(tmp.read_text(encoding="utf-8"))
            check("내보내기: 스키마", exported.get("schema") == "k-folk-culture-export-v1", dl.suggested_filename)
            check("내보내기: 스크랩 1건", len(exported.get("items", [])) == 1)
            check("내보내기: 원본 스냅샷 포함", bool(exported["items"][0].get("snapshot")))
            check("내보내기: 조합·폴더 포함", len(exported.get("combos", [])) == 1 and len(exported.get("folders", [])) == 1)

            # 가져오기(새 프로필에서 왕복)
            c2 = browser.new_context(viewport={"width": 1200, "height": 800}, locale="ko-KR")
            p2 = c2.new_page()
            p2.on("console", lambda m: console_errors.append(f"import.console.{m.type}: {m.text}") if m.type == "error" else None)
            p2.on("pageerror", lambda e: page_errors.append(f"import.pageerror: {e}"))
            p2.goto(base + "/index.html", wait_until="load")
            p2.wait_for_function("window.__kfolkDebug && window.__kfolkDebug.ready === true", timeout=15000)
            p2.click('.tab[data-view="io"]')
            p2.set_input_files("#import-file", str(tmp))
            p2.wait_for_function("document.querySelector('#io-message').textContent.includes('가져오기 완료')", timeout=8000)
            msg = p2.locator("#io-message").inner_text()
            check("가져오기: 스크랩 추가", "스크랩 1건" in msg, msg[:60])
            check("가져오기: 폴더·조합 복원", p2.locator("#io-folder-count").inner_text() == "1")
            p2.click('.tab[data-view="scrap"]')
            p2.wait_for_timeout(200)
            check("가져오기: 스크랩북 표시", p2.locator("[data-combo]").count() == 1)
            c2.close()

            # 테마
            theme_before = page.evaluate("document.documentElement.getAttribute('data-theme')")
            page.click("#btn-theme")
            page.wait_for_timeout(250)
            theme_after = page.evaluate("document.documentElement.getAttribute('data-theme')")
            check("테마 전환", theme_after != theme_before and theme_after in ("dark", "light"), f"{theme_before} → {theme_after}")
            page.click("#btn-theme")
            page.wait_for_timeout(150)

            # manifest / SW
            mf = page.request.get(base + "/manifest.webmanifest")
            check("manifest 200", mf.status == 200, str(mf.status))
            page.wait_for_timeout(800)
            sw = page.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)")
            check("서비스워커 등록", sw >= 1, f"{sw}개")

            check("콘솔 오류 0", len(console_errors) == 0, "; ".join(console_errors[:3]))
            check("페이지 예외 0", len(page_errors) == 0, "; ".join(page_errors[:3]))
            ctx.close()

            # ---------- 모바일 ----------
            m = browser.new_context(
                viewport={"width": 390, "height": 844}, device_scale_factor=3,
                is_mobile=True, has_touch=True, locale="ko-KR",
                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
            )
            mp = m.new_page()
            mp.on("console", lambda msg: console_errors.append(f"mobile.console.{msg.type}: {msg.text}") if msg.type == "error" else None)
            mp.on("pageerror", lambda e: page_errors.append(f"mobile.pageerror: {e}"))
            mp.goto(base + "/index.html", wait_until="load")
            mp.wait_for_function("window.__kfolkDebug && window.__kfolkDebug.ready === true", timeout=15000)
            mp.wait_for_timeout(400)
            check("모바일: 카드 렌더", mp.locator(".card").count() == 44)
            check("모바일: 가로 넘침 없음", overflow(mp) <= 0, f"overflow={overflow(mp)}px")
            mp.screenshot(path=str(shots / "k-folk-culture-mobile.png"))
            check("모바일 스크린샷", (shots / "k-folk-culture-mobile.png").exists())

            # 모바일: 룰렛/스크랩 넘침
            mp.click('.tab[data-view="roulette"]')
            mp.click("#btn-roll")
            mp.wait_for_timeout(200)
            check("모바일 룰렛: 가로 넘침 없음", overflow(mp) <= 0, f"overflow={overflow(mp)}px")
            mp.screenshot(path=str(ROOT.parent / "work" / "kfolk-mobile-roulette.png"))
            mp.click('.tab[data-view="scrap"]')
            mp.wait_for_timeout(200)
            check("모바일 스크랩: 가로 넘침 없음", overflow(mp) <= 0, f"overflow={overflow(mp)}px")

            # 모바일 상세 모달
            mp.click('.tab[data-view="db"]')
            mp.click('.card button[data-open]')
            mp.wait_for_selector("#modal:not([hidden])")
            check("모바일 상세: 가로 넘침 없음", overflow(mp) <= 0, f"overflow={overflow(mp)}px")
            mp.screenshot(path=str(ROOT.parent / "work" / "kfolk-mobile-modal.png"))
            m.close()
            browser.close()
    finally:
        httpd.shutdown()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} 통과")
    if console_errors:
        print("콘솔 오류:", console_errors[:5])
    if page_errors:
        print("페이지 예외:", page_errors[:5])

    if args.json:
        Path(args.json).write_text(
            json.dumps(
                {
                    "total": len(results),
                    "failed": [{"name": n, "detail": d} for n, ok, d in failed],
                    "console_errors": console_errors,
                    "page_errors": page_errors,
                    "checks": [{"name": n, "ok": ok, "detail": d} for n, ok, d in results],
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
