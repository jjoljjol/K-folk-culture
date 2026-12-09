#!/usr/bin/env python3
"""K-Folk Culture 데이터 검증기.

검사 항목
 1. JSON 문법 및 최상위 스키마
 2. 필수 필드, id 중복, 카테고리/지역/분위기 값
 3. 사실(facts)·출처(source)와 창작(creative)의 분리 여부
 4. 출처 URL 형식(https) 및 도메인 신뢰 목록 경고
 5. 슬롯(being/object/taboo) 커버리지 — 룰렛이 비지 않도록
 6. data-bundle.js 동기화
 7. index.html이 참조하는 파일 존재

사용:
  python3 scripts/validate_data.py           # 요약 출력, 문제가 있으면 종료코드 1
  python3 scripts/validate_data.py --strict  # 경고도 실패로 처리
  python3 scripts/validate_data.py --urls    # 출처 URL에 실제로 접속해 확인(네트워크 필요)
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILES = [("folklore", ROOT / "data" / "folklore.json"), ("artifact", ROOT / "data" / "artifacts.json")]

CATEGORIES = {"신앙", "의례", "요괴·전승", "유물·매개체", "금기·세시"}
MOODS = {"어두움", "신성", "기괴", "주술", "생멸"}
SLOTS = {"being", "object", "taboo"}
TRUSTED_HOSTS = (
    "folkency.nfm.go.kr",
    "museum.go.kr",
    "emuseum.go.kr",
    "heritage.go.kr",
    "encykorea.aks.ac.kr",
    "stdict.korean.go.kr",
    "busan.com",
)

errors: list[str] = []
warnings: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def warn(msg: str) -> None:
    warnings.append(msg)


def check_item(it: dict, doc_type: str, where: str) -> None:
    required = ["id", "name", "category", "summary", "facts", "source", "creative", "slots", "region", "moods"]
    for field in required:
        if field not in it or it[field] in ("", [], {}, None):
            err(f"{where}: 필수 필드 누락/빈 값 → {field}")

    if not re.fullmatch(r"[a-z0-9\-]+", str(it.get("id", ""))):
        err(f"{where}: id는 소문자·숫자·하이픈만 허용 → {it.get('id')!r}")

    if it.get("category") not in CATEGORIES:
        err(f"{where}: 알 수 없는 category → {it.get('category')!r}")

    moods = it.get("moods") or []
    if not set(moods) <= MOODS:
        err(f"{where}: 알 수 없는 분위기 태그 → {set(moods) - MOODS}")

    slots = it.get("slots") or []
    if not set(slots) <= SLOTS:
        err(f"{where}: 알 수 없는 slot → {set(slots) - SLOTS}")
    if not slots:
        warn(f"{where}: 슬롯 미지정 — 룰렛 조합에 등장하지 않음")

    facts = it.get("facts") or []
    if not isinstance(facts, list) or len(facts) < 1:
        err(f"{where}: facts가 비었음(사실 기록 필수)")
    if len(facts) > 6:
        warn(f"{where}: facts가 6개를 넘음 — 카드 가독성 확인")

    src = it.get("source") or {}
    for field in ("label", "org", "entry", "url", "verified"):
        if not src.get(field):
            err(f"{where}: source.{field} 누락")
    url = str(src.get("url", ""))
    if not url.startswith("https://"):
        err(f"{where}: source.url은 https여야 함 → {url!r}")
    else:
        host = re.sub(r"^https://([^/]+).*$", r"\1", url)
        if not any(host == h or host.endswith("." + h) for h in TRUSTED_HOSTS):
            warn(f"{where}: 신뢰 목록에 없는 출처 도메인 → {host}")

    cr = it.get("creative") or {}
    hooks = cr.get("hooks") or []
    if len(hooks) < 1:
        err(f"{where}: creative.hooks가 비었음(창작 변주 필수)")
    for field in ("taboo", "cost"):
        if not cr.get(field):
            err(f"{where}: creative.{field} 누락")
    if not cr.get("keywords"):
        warn(f"{where}: creative.keywords 없음")

    # 사실과 창작의 혼입 방지: 창작 훅에 출처 문구가 섞이면 경고
    for hook in hooks:
        if "따르면" in hook or "기록에" in hook:
            warn(f"{where}: 창작 훅에 사실 서술로 읽힐 표현이 있음 → {hook[:40]}…")

    if doc_type and it.get("doc_type", doc_type) != doc_type:
        err(f"{where}: doc_type 불일치 → {it.get('doc_type')!r} (기대 {doc_type!r})")


def check_urls(items: list[dict]) -> None:
    cache: dict[str, bool] = {}
    for it in items:
        url = it["source"]["url"]
        if url in cache:
            ok = cache[url]
        else:
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 k-folk-culture-validator"})
                with urllib.request.urlopen(req, timeout=25) as res:
                    ok = 200 <= res.status < 400
            except Exception as exc:  # noqa: BLE001
                ok = False
                warn(f"URL 접속 실패 {url} → {exc}")
            cache[url] = ok
        if not ok:
            err(f"출처 URL 확인 실패: {url} ({it['id']})")


def main() -> int:
    strict = "--strict" in sys.argv
    check_urls_flag = "--urls" in sys.argv

    all_items: list[dict] = []
    ids: dict[str, str] = {}

    for doc_type, path in DATA_FILES:
        if not path.exists():
            err(f"파일 없음: {path.relative_to(ROOT)}")
            continue
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            err(f"{path.name}: JSON 파싱 실패 → {exc}")
            continue

        if doc.get("schema") != "k-folk-culture-data-v1":
            err(f"{path.name}: schema 불일치 → {doc.get('schema')!r}")
        items = doc.get("items")
        if not isinstance(items, list) or not items:
            err(f"{path.name}: items 배열이 비었음")
            continue

        for idx, it in enumerate(items):
            where = f"{path.name}[{idx}] {it.get('name', '?')}"
            # 문서 수준 doc_type을 항목 기본값으로 채운다(앱 normalize와 동일 규칙)
            it.setdefault("doc_type", doc.get("doc_type", doc_type))
            check_item(it, doc_type, where)
            iid = str(it.get("id", ""))
            if iid in ids:
                err(f"id 중복: {iid} ({ids[iid]} / {where})")
            else:
                ids[iid] = where
            all_items.append(it)

        print(f"· {path.name}: {len(items)}건")

    # 슬롯 커버리지 — taboo 슬롯은 모든 항목의 creative.taboo 문장으로 채워지므로 함께 센다
    for slot in sorted(SLOTS):
        if slot == "taboo":
            n = sum(1 for it in all_items if (it.get("creative") or {}).get("taboo"))
            print(f"· 슬롯 taboo(금기 문장): {n}건")
        else:
            n = sum(1 for it in all_items if slot in (it.get("slots") or []))
            print(f"· 슬롯 {slot}: {n}건")
        if n < 3:
            err(f"슬롯 {slot} 후보가 {n}건뿐 — 룰렛 조합이 빈약함")

    # 카테고리 분포
    for cat in sorted(CATEGORIES):
        n = sum(1 for it in all_items if it.get("category") == cat)
        print(f"· 분야 {cat}: {n}건")
        if n == 0:
            warn(f"분야 {cat} 항목이 없음")

    total = len(all_items)
    print(f"· 총 항목 {total}건")
    if total < 30:
        err(f"항목이 {total}건 — 브리프 최소 30건 미달")

    # 번들 동기화
    bundle = ROOT / "assets" / "js" / "data-bundle.js"
    if not bundle.exists():
        err("assets/js/data-bundle.js 없음 — python3 scripts/build_bundle.py 실행")
    else:
        sys.path.insert(0, str(ROOT / "scripts"))
        try:
            from build_bundle import build  # type: ignore

            if bundle.read_text(encoding="utf-8") != build():
                err("data-bundle.js가 원본과 다름 — python3 scripts/build_bundle.py 실행")
        except Exception as exc:  # noqa: BLE001
            warn(f"번들 비교 실패: {exc}")

    # 앱이 참조하는 파일 존재
    for rel in ("index.html", "assets/css/app.css", "assets/js/app.js", "manifest.webmanifest", "sw.js"):
        if not (ROOT / rel).exists():
            err(f"필수 파일 없음: {rel}")

    # manifest 아이콘
    mf = ROOT / "manifest.webmanifest"
    if mf.exists():
        try:
            manifest = json.loads(mf.read_text(encoding="utf-8"))
            for icon in manifest.get("icons", []):
                p = ROOT / icon.get("src", "")
                if not p.exists():
                    err(f"manifest 아이콘 없음: {icon.get('src')}")
        except json.JSONDecodeError as exc:
            err(f"manifest.webmanifest 파싱 실패: {exc}")

    if check_urls_flag:
        check_urls(all_items)

    print()
    for w in warnings:
        print(f"[warn] {w}")
    for e in errors:
        print(f"[error] {e}")

    if errors or (strict and warnings):
        print(f"\n실패: 오류 {len(errors)}건, 경고 {len(warnings)}건")
        return 1
    print(f"통과: 항목 {total}건, 경고 {len(warnings)}건")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
