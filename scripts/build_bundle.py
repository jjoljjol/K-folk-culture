#!/usr/bin/env python3
"""data/*.json → assets/js/data-bundle.js

fetch()가 막히는 환경(file:// 로 index.html을 직접 열 때 등)에서도 앱이 동작하도록
JSON 원본을 그대로 담은 번들을 만든다. JSON이 원본이며, 이 스크립트는 파생물만 만든다.

사용: python3 scripts/build_bundle.py [--check]
  --check : 번들이 원본과 다르면 종료코드 1로 알린다(CI/검증용).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "assets" / "js" / "data-bundle.js"


def build() -> str:
    docs = {}
    for key, name in (("folklore", "folklore.json"), ("artifacts", "artifacts.json")):
        with (DATA / name).open(encoding="utf-8") as fh:
            docs[key] = json.load(fh)
    payload = json.dumps(docs, ensure_ascii=False, separators=(",", ":"))
    return (
        "/* 자동 생성 파일 — 직접 고치지 마세요.\n"
        "   원본: data/folklore.json, data/artifacts.json\n"
        "   재생성: python3 scripts/build_bundle.py */\n"
        "window.KFOLK_DATA = " + payload + ";\n"
    )


def main() -> int:
    content = build()
    if "--check" in sys.argv:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != content:
            print("data-bundle.js is stale — run: python3 scripts/build_bundle.py")
            return 1
        print("data-bundle.js is up to date")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(content, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(content):,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
