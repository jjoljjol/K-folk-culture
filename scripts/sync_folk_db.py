#!/usr/bin/env python3
"""K-Folk Culture — 공공데이터 OpenAPI 확장 수집 스크립트

목적
  사용자가 data.go.kr에서 발급받은 인증키(serviceKey)를 환경변수로 넣으면,
  국립중앙박물관 e뮤지엄과 국립민속박물관 한국민속대백과사전에서 표제어·유물을 받아와
  이 앱의 데이터 스키마(k-folk-culture-data-v1)로 변환해 로컬 JSON에 병합한다.

빠른 시작
  export DATA_GO_KR_SERVICE_KEY="발급받은_일반_인증키"
  python3 scripts/sync_folk_db.py --list-sources
  python3 scripts/sync_folk_db.py --source emuseum --name "세형동검" --dry-run
  python3 scripts/sync_folk_db.py --source emuseum --name "세형동검" --merge --target artifacts

무키(keyless) 미리보기
  한국민속대백과사전은 공개 검색 엔드포인트로도 표제어를 확인할 수 있어,
  인증키가 없어도 결과 형태를 미리 볼 수 있다(초당 1회 이하로 호출).
  python3 scripts/sync_folk_db.py --source folkency --keyword "성주" --dry-run

주의
  · 자동 수집 항목의 사실(facts)은 해당 기관이 공개한 요약문을 그대로 옮긴 것이고,
    창작 변주(creative.hooks/taboo/cost)는 자동 생성 자리표시자다. 반드시 직접 채워 넣을 것.
  · 병합 후에는 `python3 scripts/build_bundle.py` 로 번들을 다시 만들고
    `python3 scripts/validate_data.py` 로 검증한다.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

SOURCES = {
    "emuseum": {
        "dataset_id": "15159017",
        "title": "국립중앙박물관_e뮤지엄_박물관 소장품 정보",
        "base": "https://apis.data.go.kr/1371027/openapi",
        "operations": {"list": "/list", "detail": "/detail", "code": "/code"},
        "docs": "https://www.data.go.kr/data/15159017/openapi.do",
        "format": "xml",
        "key_required": True,
        "target": "artifacts",
    },
    "emuseum-relic": {
        "dataset_id": "15104964",
        "title": "국립중앙박물관_e뮤지엄_유물정보",
        "base": "https://apis.data.go.kr/1371027/openapi",
        "operations": {"list": "/list", "detail": "/detail", "code": "/code"},
        "docs": "https://www.data.go.kr/data/15104964/openapi.do",
        "format": "xml",
        "key_required": True,
        "target": "artifacts",
    },
    "folkency-multimedia": {
        "dataset_id": "15126343",
        "title": "국립민속박물관_한국민속대백과사전멀티미디어서비스JSON",
        "base": None,
        "operations": {},
        "docs": "https://www.data.go.kr/data/15126343/openapi.do",
        "format": "json",
        "key_required": True,
        "target": "folklore",
        "note": "요청 URL은 활용신청 승인 후 '기술문서/요청주소'에서 확인해 --base 로 지정하세요.",
    },
    "folkency": {
        "dataset_id": None,
        "title": "한국민속대백과사전 공개 검색(무키)",
        "base": "https://folkency.nfm.go.kr/api/v1/_search",
        "operations": {"search": "/nfmw_topic_2025"},
        "docs": "https://folkency.nfm.go.kr/",
        "format": "json",
        "key_required": False,
        "target": "folklore",
    },
}

UA = "k-folk-culture-sync/1.0 (personal writing database)"


# ----------------------------------------------------------------------------- utils
def http_get(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.read()


def http_post_json(url: str, payload: dict, timeout: int = 30) -> dict:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url, data=data, headers={"User-Agent": UA, "Content-Type": "application/json", "Accept": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.loads(res.read().decode("utf-8"))


def local_name(tag: str) -> str:
    return tag.split("}")[-1]


def xml_items(raw: bytes) -> list[dict]:
    """data.go.kr XML 응답을 dict 목록으로 변환 (item 태그 기준)."""
    root = ET.fromstring(raw)
    out: list[dict] = []
    for el in root.iter():
        if local_name(el.tag) != "item":
            continue
        row: dict[str, str] = {}
        for child in el:
            row[local_name(child.tag)] = (child.text or "").strip()
        if row:
            out.append(row)
    # 중복 제거
    seen, uniq = set(), []
    for r in out:
        key = json.dumps(r, ensure_ascii=False, sort_keys=True)
        if key not in seen:
            seen.add(key)
            uniq.append(r)
    return uniq


def slugify(text: str) -> str:
    base = re.sub(r"[^0-9A-Za-z가-힣]+", "-", text).strip("-").lower()
    base = re.sub(r"-{2,}", "-", base)
    return base or "item"


# ----------------------------------------------------------------------------- sources
def fetch_emuseum(name: str, limit: int, base: str | None, key: str) -> list[dict]:
    cfg = SOURCES["emuseum"]
    base = (base or cfg["base"]).rstrip("/")
    params = {
        "serviceKey": key,
        "numOfRows": str(max(limit, 1)),
        "pageNo": "1",
        "nameKr": name,
    }
    url = base + cfg["operations"]["list"] + "?" + urllib.parse.urlencode(params, safe="%")
    print(f"GET {url.replace(urllib.parse.quote(key, safe=''), '***')}")
    raw = http_get(url)
    rows = xml_items(raw)
    if not rows:
        print("응답에서 item을 찾지 못했습니다. 인증키 승인 상태와 요청 파라미터를 확인하세요.")
        print(raw[:400].decode("utf-8", "replace"))
    return rows


def fetch_folkency(keyword: str, limit: int) -> list[dict]:
    cfg = SOURCES["folkency"]
    url = cfg["base"] + cfg["operations"]["search"]
    data = http_post_json(url, {"keyword": keyword, "size": max(limit, 1)})
    hits = (data.get("data") or {}).get("hits") or []
    rows = []
    for h in hits:
        rows.append(
            {
                "seq": str(h.get("topic_seq")),
                "subject": h.get("display_subject", ""),
                "dic": h.get("dic_name", ""),
                "depth": h.get("depth_fullname", ""),
                "desc": (h.get("short_description") or "").strip(),
                "writer": h.get("writer_name", ""),
            }
        )
    time.sleep(1.0)  # 공개 엔드포인트 예절: 초당 1회 이하
    return rows


# ----------------------------------------------------------------------------- mapping
def to_folklore_item(row: dict, category: str = "신앙") -> dict:
    seq = row.get("seq") or slugify(row.get("subject", ""))
    depth = row.get("depth") or ""
    sub = " > ".join(depth.split(" > ")[1:]) if " > " in depth else depth
    return {
        "id": f"import-folk-{seq}",
        "doc_type": "folklore",
        "name": row.get("subject", ""),
        "hanja": "—",
        "aliases": [],
        "category": category,
        "sub": sub or "자동 수집",
        "region": "전국",
        "place": "",
        "era": "",
        "slots": ["being"],
        "moods": ["신성"],
        "summary": row.get("desc", ""),
        "facts": [row.get("desc", "")] if row.get("desc") else [],
        "source": {
            "label": f"한국민속대백과사전 · {row.get('dic', '')}".strip(),
            "org": "국립민속박물관",
            "entry": row.get("subject", ""),
            "url": f"https://folkency.nfm.go.kr/topic/detail/{seq}",
            "verified": date.today().isoformat(),
        },
        "creative": {
            "hooks": ["(자동 수집) 이 표제어로 만들 창작 훅을 직접 채워 넣으세요."],
            "taboo": "(미작성)",
            "cost": "(미작성)",
            "keywords": [],
        },
        "tags": ["자동수집"],
        "imported": True,
    }


def to_artifact_item(row: dict) -> dict:
    name = row.get("nameKr") or row.get("name") or row.get("relicName") or "이름 없음"
    rid = row.get("id") or row.get("relicId") or slugify(name)
    desc = row.get("description") or row.get("content") or row.get("summary") or ""
    era = row.get("era") or row.get("period") or ""
    return {
        "id": f"import-art-{slugify(str(rid))}",
        "doc_type": "artifact",
        "name": name,
        "hanja": row.get("nameCn") or "—",
        "aliases": [x for x in [row.get("nameEn")] if x],
        "category": "유물·매개체",
        "sub": row.get("classification") or "자동 수집",
        "region": "전국",
        "place": row.get("excavationSite") or row.get("place") or "",
        "era": era,
        "slots": ["object"],
        "moods": ["신성"],
        "summary": desc[:300],
        "facts": [desc] if desc else [],
        "source": {
            "label": "국립중앙박물관 e뮤지엄 소장품 정보(OpenAPI)",
            "org": "국립중앙박물관",
            "entry": name,
            "url": f"https://www.emuseum.go.kr/detail?relicId={rid}",
            "verified": date.today().isoformat(),
        },
        "creative": {
            "hooks": ["(자동 수집) 이 유물로 만들 창작 훅을 직접 채워 넣으세요."],
            "taboo": "(미작성)",
            "cost": "(미작성)",
            "keywords": [],
        },
        "tags": ["자동수집"],
        "imported": True,
    }


# ----------------------------------------------------------------------------- merge
def merge(target: str, new_items: list[dict]) -> None:
    path = DATA / ("folklore.json" if target == "folklore" else "artifacts.json")
    doc = json.loads(path.read_text(encoding="utf-8"))
    existing = {it["id"] for it in doc["items"]}
    existing_urls = {it.get("source", {}).get("url") for it in doc["items"]}
    added = 0
    for it in new_items:
        if it["id"] in existing or it["source"]["url"] in existing_urls:
            continue
        doc["items"].append(it)
        existing.add(it["id"])
        existing_urls.add(it["source"]["url"])
        added += 1
    doc["updated"] = date.today().isoformat()
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {added}건 추가 (총 {len(doc['items'])}건)")

    import subprocess

    subprocess.run([sys.executable, str(ROOT / "scripts" / "build_bundle.py")], check=False)
    subprocess.run([sys.executable, str(ROOT / "scripts" / "validate_data.py")], check=False)


# ----------------------------------------------------------------------------- cli
def main() -> int:
    ap = argparse.ArgumentParser(description="K-Folk Culture 공공데이터 수집·병합")
    ap.add_argument("--list-sources", action="store_true", help="사용 가능한 데이터셋 목록 출력")
    ap.add_argument("--source", choices=sorted(SOURCES), help="데이터 소스")
    ap.add_argument("--keyword", help="한국민속대백과사전 검색어(무키 소스)")
    ap.add_argument("--name", help="e뮤지엄 유물 명칭(한글)")
    ap.add_argument("--limit", type=int, default=10)
    ap.add_argument("--base", help="OpenAPI 요청 주소를 직접 지정(승인 후 기술문서의 주소)")
    ap.add_argument("--service-key", default=os.environ.get("DATA_GO_KR_SERVICE_KEY", ""))
    ap.add_argument("--target", choices=["folklore", "artifacts"], help="병합 대상 파일")
    ap.add_argument("--category", default="신앙", help="민속 항목의 분야(신앙/의례/요괴·전승/유물·매개체/금기·세시)")
    ap.add_argument("--merge", action="store_true", help="실제로 로컬 JSON에 병합")
    ap.add_argument("--dry-run", action="store_true", help="결과만 출력")
    args = ap.parse_args()

    if args.list_sources or not args.source:
        print("데이터 소스")
        for key, cfg in SOURCES.items():
            print(f"  {key:22s} {cfg['title']}")
            print(f"  {'':22s} dataset {cfg['dataset_id'] or '-':9s} key={'필요' if cfg['key_required'] else '불필요'} 형식={cfg['format']}")
            print(f"  {'':22s} {cfg['docs']}")
            if cfg.get("note"):
                print(f"  {'':22s} ※ {cfg['note']}")
        return 0

    cfg = SOURCES[args.source]
    target = args.target or cfg["target"]

    if args.source in ("emuseum", "emuseum-relic"):
        if not args.name:
            print("--name 으로 유물 명칭을 지정하세요.")
            return 2
        if not args.service_key:
            print("serviceKey가 없습니다. export DATA_GO_KR_SERVICE_KEY=... 또는 --service-key")
            return 2
        rows = fetch_emuseum(args.name, args.limit, args.base, args.service_key)
        items = [to_artifact_item(r) for r in rows]
    elif args.source == "folkency-multimedia":  # pragma: no cover
        print("한국민속대백과사전 멀티미디어 API는 승인 후 --base 로 요청 주소를 지정해야 합니다.")
        return 2
    else:  # folkency (무키)
        if not args.keyword:
            print("--keyword 로 검색어를 지정하세요.")
            return 2
        rows = fetch_folkency(args.keyword, args.limit)
        items = [to_folklore_item(r, args.category) for r in rows]

    print(f"\n{len(items)}건 수집")
    for it in items:
        print(f"  · {it['name']} | {it['category']} | {it['source']['url']}")
        print(f"    {it['summary'][:110]}")

    if not items:
        return 0
    if args.merge and not args.dry_run:
        merge(target, items)
    else:
        print("\n(미리보기) 실제 반영은 --merge 를 붙여 실행하세요. 병합 후 창작 훅을 반드시 채워 넣으세요.")
        print(json.dumps(items[:1], ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
