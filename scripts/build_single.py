#!/usr/bin/env python3
"""단일 파일 빌드 — dist/kfolk-single.html

CSS·JS·데이터를 index.html 하나에 모두 인라인해, 파일 하나만 복사해도 열리는
오프라인 휴대용 버전을 만든다. (정식 배포는 여러 파일 버전을 쓴다.)
서비스워커는 단일 파일에서 의미가 없으므로 등록 구문을 제거한다.

사용: python3 scripts/build_single.py
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "kfolk-single.html"


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def main() -> int:
    html = read("index.html")
    css = read("assets/css/app.css")
    app_js = read("assets/js/app.js")
    i18n_js = read("assets/js/i18n.js")
    bundle = read("assets/js/data-bundle.js")

    html = html.replace(
        '<link rel="stylesheet" href="assets/css/app.css" />',
        "<style>\n" + css + "\n</style>",
    )
    html = html.replace(
        '<link rel="manifest" href="manifest.webmanifest" />\n<link rel="icon" href="assets/icons/favicon.svg" type="image/svg+xml" />\n<link rel="apple-touch-icon" href="assets/icons/icon-192.png" />',
        "",
    )
    html = html.replace(
        '<script src="assets/js/data-bundle.js"></script>\n<script src="assets/js/i18n.js"></script>\n<script src="assets/js/app.js"></script>',
        "<script>\n" + bundle + "\n</script>\n<script>\n" + i18n_js + "\n</script>\n<script>\n" + app_js + "\n</script>",
    )
    # 단일 파일에서는 서비스워커 등록을 끈다
    html = html.replace("      registerSW();\n", "      /* single-file build: service worker 미등록 */\n")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(html):,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
