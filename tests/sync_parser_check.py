#!/usr/bin/env python3
"""sync_folk_db.py 파서 단위 검증 (네트워크 불필요).

data.go.kr e뮤지엄 OpenAPI의 실제 응답 형식(<data> 블록 + <item key value/>)을
그대로 옮긴 표본으로 xml_items / xml_error / to_artifact_item 을 검사한다.
2026-12-11 실응답을 보고 만든 표본이다.

사용: python3 tests/sync_parser_check.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from sync_folk_db import to_artifact_item, xml_error, xml_items  # noqa: E402

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, bool(ok), detail))
    print(("PASS  " if ok else "FAIL  ") + name + (f" — {detail}" if detail else ""))


LIST_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<result><numOfRows>2</numOfRows><pageNo>1</pageNo><totalCount>97</totalCount>
<resultCode>0000</resultCode><resultMsg>정상적으로 처리되었습니다.</resultMsg>
<list>
<data>
  <item key="museumName2" value="국립중앙박물관"/>
  <item key="museumName3" value="본관"/>
  <item key="name" value="細形銅劍"/>
  <item key="nameCn" value="細形銅劍"/>
  <item key="nameKr" value="세형동검"/>
  <item key="id" value="PS0100100100100638500000"/>
  <item key="relicNo" value="6385"/>
  <item key="indexWord" value="본관6385번"/>
  <item key="imgThumUriS" value="http://www.emuseum.go.kr/openapi/img?serviceKey=a%2Bb%3D&amp;imageId=x"/>
</data>
<data>
  <item key="museumName2" value="국립경주박물관"/>
  <item key="name" value="금관"/>
  <item key="id" value="PS0100100200100000100000"/>
  <item key="materialName1" value="금속"/>
  <item key="materialName2" value="금"/>
  <item key="nationalityName1" value="한국"/>
  <item key="nationalityName2" value="신라"/>
  <item key="sizeInfo" value="높이 44.5cm"/>
</data>
</list></result>"""

ERROR_XML = """<?xml version="1.0" encoding="UTF-8"?>
<result><resultCode>0001</resultCode><resultMsg>필수값이 누락되었습니다.(id)</resultMsg></result>"""

LEGACY_XML = """<?xml version="1.0" encoding="UTF-8"?>
<result><resultCode>0000</resultCode><resultMsg>ok</resultMsg>
<list><item><name>세형동검</name><id>PS01</id></item></list></result>"""


def main() -> int:
    rows = xml_items(LIST_XML.encode("utf-8"))
    check("xml_items: <data> 블록 수", len(rows) == 2, f"{len(rows)}행")
    check("xml_items: key/value 속성 파싱", rows and rows[0].get("nameKr") == "세형동검", str(rows[0].get("nameKr") if rows else ""))
    check("xml_items: 엔티티 복원", bool(rows) and "&" in rows[0].get("imgThumUriS", "") and "%3D" in rows[0]["imgThumUriS"], rows[0]["imgThumUriS"][:60] if rows else "")

    legacy = xml_items(LEGACY_XML.encode("utf-8"))
    check("xml_items: 옛 자식 요소 형식 호환", len(legacy) == 1 and legacy[0].get("name") == "세형동검")

    check("xml_error: 정상 응답은 빈 문자열", xml_error(LIST_XML.encode("utf-8")) == "")
    check("xml_error: 오류 코드·메시지", xml_error(ERROR_XML.encode("utf-8")).startswith("0001:"), xml_error(ERROR_XML.encode("utf-8")))

    art = to_artifact_item(rows[0])
    check("to_artifact_item: id 규칙", bool(re.fullmatch(r"[a-z0-9\-]+", art["id"])), art["id"])
    check("to_artifact_item: 한글 이름 유지", art["name"] == "세형동검")
    check("to_artifact_item: 출처 URL https", art["source"]["url"].startswith("https://www.emuseum.go.kr/detail?relicId="), art["source"]["url"])
    check("to_artifact_item: facts 1개 이상", len(art["facts"]) >= 1, art["facts"][0][:50])
    check("to_artifact_item: 카테고리·슬롯", art["category"] == "유물·매개체" and art["slots"] == ["object"])

    det = to_artifact_item(rows[1])
    check("to_artifact_item: 상세 필드(재질·국적·크기)", any("금" in f for f in det["facts"]) and det["era"] == "신라" and any("44.5" in f for f in det["facts"]), " / ".join(det["facts"]))

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} 통과")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
