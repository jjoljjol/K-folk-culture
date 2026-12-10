# 🏺 K-Folk Culture — 한국 민속·판타지 소재 DB

판타지·민속 소설을 쓰기 위한 **개인용 소재 데이터베이스 웹앱**입니다.
국립민속박물관 《한국민속대백과사전》과 국립중앙박물관 소장품 등 **실제 공개 항목**을 사실 기록으로 수록하고,
그 위에 **집필용 창작 변주(훅·금기·대가)** 를 *명확히 분리*해 붙였습니다.
서버가 없는 정적 앱이며, 스크랩·폴더·메모는 **이 브라우저의 localStorage에만** 저장됩니다.

- 앱 버전: **1.1.0** (2026-12-11)
- 라이브: **https://jjoljjol.github.io/K-folk-culture/** (GitHub Pages)
- 내장 데이터: **44건** (민속·전승 31건 + 유물·의례기 13건)
- 실시간 검색: 국립중앙박물관 e뮤지엄 소장품 **약 297만 건** (Supabase Edge Function 프록시)
- 오프라인/PWA 지원, 다크·라이트 테마, 한국어 UI

---

## 1. 기능

| 화면 | 내용 |
| --- | --- |
| **소재 DB** | 분야(신앙/의례/요괴·전승/유물·매개체/금기·세시) · 지역 · 분위기(어두움·신성·기괴·주술·생멸) · 자료 종류 필터 + 검색(이름·이칭·키워드·지역·사실문) |
| **소장품 검색** | 국립중앙박물관 e뮤지엄 OpenAPI(**약 297만 건**)를 실시간 검색. 명칭(한글)/한자명/색인어 검색, 썸네일·페이지 더 보기, 상세(재질·용도·국적·시대·크기·이미지), 스크랩 저장 |
| **설정 룰렛** | `[존재·신격] × [매개 유물] × [금기·대가]` 3슬롯 랜덤 조합. 슬롯별 🔒 고정, 창작 시드 문장 생성·복사·스크랩 |
| **스크랩북** | 항목별 ☆ 북마크, 작품별 폴더 태깅, 나만의 변주 메모, 룰렛 조합 메모 |
| **내보내기/가져오기** | `k-folk-culture-export-v1` 표준 JSON. 소설 집필 앱에서 그대로 불러올 수 있는 스키마(원본 소재 스냅샷 포함) |
| **상세 보기** | `사실 기록`(출처·원문 링크·확인일) / `창작 변주`(훅·금기·대가·키워드)를 시각적으로 분리 |

### 사실과 창작의 분리 원칙

카드와 상세 화면에서 두 영역은 **색·라벨·구획**으로 분리되어 있습니다.

- `사실 기록` — 초록색 계열, `출처 기반` 라벨, 기관명·항목명·URL·확인일 표기
- `창작 변주` — 주홍색 계열, `사실 아님 · 집필용` 라벨

데이터 파일에서도 `facts` / `source`(사실)와 `creative`(창작)는 서로 다른 키로만 존재하며,
`scripts/validate_data.py`가 두 영역의 누락·혼입을 검사합니다.

---

## 2. 실행

### 로컬 정적 서버 (권장)

```bash
cd K-folk-culture
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080
```

`index.html`을 **파일로 직접 열어도** 됩니다(`file://`).
`fetch()`가 막히는 환경에서는 `assets/js/data-bundle.js`(JSON 원본을 그대로 담은 번들)로 자동 대체됩니다.

### 단일 파일로 휴대하기

```bash
python3 scripts/build_single.py   # → dist/kfolk-single.html
```

CSS·JS·데이터를 모두 인라인한 **파일 하나짜리 버전**입니다. USB·메신저로 폰에 옮겨 브라우저로 열면
offline에서도 스크랩까지 그대로 동작합니다(서비스워커는 미등록).

### PWA 설치

Chrome/Edge(Android·데스크톱)에서 주소 표시줄의 설치 아이콘 또는 브라우저 메뉴 → **앱 설치 / 홈 화면에 추가**를 선택하세요.
이 앱은 `beforeinstallprompt`를 **가로채지 않습니다**(`preventDefault()` 미사용). 설치 UI는 브라우저가 직접 띄웁니다.
`sw.js`가 앱 셸과 데이터를 캐시하므로, 한 번 열어 둔 뒤에는 **비행기 모드에서도** 열립니다.

---

## 3. 데이터

```
data/
├── folklore.json    # 민속·전승 31건
└── artifacts.json   # 유물·의례기 13건
assets/js/data-bundle.js   # 위 두 파일을 그대로 담은 오프라인 폴백 번들(자동 생성)
```

### 항목 스키마

```jsonc
{
  "id": "folk-seongju",          // 소문자·숫자·하이픈
  "name": "성주",
  "hanja": "城主",
  "aliases": ["성주신", "성조(成造)"],
  "category": "신앙",             // 신앙 | 의례 | 요괴·전승 | 유물·매개체 | 금기·세시
  "sub": "가정신앙 > 신격",
  "region": "전국", "place": "전국", "era": "조선~현대",
  "slots": ["being"],            // being(존재·신격) | object(매개 유물) | taboo
  "moods": ["신성", "어두움"],
  "summary": "…",                // 1~2문장 사실 요약
  "facts": ["…", "…"],          // 출처에서 확인한 사실 문장
  "source": { "label": "…", "org": "…", "entry": "…", "url": "https://…", "verified": "2026-12-09" },
  "creative": {                  // 창작 변주 (사실 아님)
    "hooks": ["…"], "taboo": "…", "cost": "…", "keywords": ["…"]
  },
  "tags": ["가택신", "집"]
}
```

### 수록 출처

| 출처 | 기관 | 항목 수 | 비고 |
| --- | --- | --- | --- |
| [한국민속대백과사전](https://folkency.nfm.go.kr/) (한국민속신앙사전·한국민속문학사전·한국민속사회사전·한국세시풍속사전·한국의식주생활사전·한국민속상징사전) | 국립민속박물관 | 29 | 표제어별 `topic/detail/{id}` 링크 |
| [국립중앙박물관 소장품](https://www.museum.go.kr/) (소장품 검색·큐레이터 추천·전시 안내) | 국립중앙박물관 | 9 | 소장품번호(`신수2578`, `남산797`, `덕수2506` 등) 병기 |
| [국가유산포털](https://www.heritage.go.kr/) | 국가유산청 | 1 | 천마도 |
| [한국민족문화대백과사전](https://encykorea.aks.ac.kr/) | 한국학중앙연구원 | 1 | 다뉴세문경(정문경) |
| [표준국어대사전](https://stdict.korean.go.kr/) | 국립국어원 | 1 | 두억시니 |
| [부산일보 2017-07-12](https://www.busan.com/view/busan/view.php?code=20170712000121) | 언론 | 1 | 장산범 — **현대 구전**으로 명시 |

- 모든 출처 URL은 **2026-12-09에 실제 접속해 응답과 항목명을 확인**했습니다(`python3 scripts/validate_data.py --urls`).
- **두억시니**: 한국민속대백과사전에 독립 표제어가 없어 표준국어대사전 표제어를 근거로 삼았고, 항목 안에 그 한계를 적었습니다.
- **장산범**: 백과사전 표제어가 아닌 **2010년대 인터넷·구전 괴담**입니다. `sub`에 `현대 구전 (백과사전 미수록)`으로 표시했습니다.
- 사실 문장은 기관 공개 요약문을 바탕으로 요약·정리한 것이며, 원문 전체가 필요하면 각 항목의 출처 링크를 이용하세요.

---

## 4. 스크립트

```bash
python3 scripts/validate_data.py           # 스키마·필수필드·슬롯·번들 동기화 검증
python3 scripts/validate_data.py --urls    # + 출처 URL 실제 접속 확인
python3 scripts/build_bundle.py            # data/*.json → assets/js/data-bundle.js
python3 scripts/generate_icons.py          # PWA 아이콘 재생성(Pillow)
python3 scripts/sync_folk_db.py --list-sources
```

### 공공데이터 OpenAPI로 확장하기 — `scripts/sync_folk_db.py`

`data.go.kr`에서 인증키를 발급받아 환경변수로 넣으면 표제어·유물을 받아와 로컬 JSON에 병합합니다.

```bash
export DATA_GO_KR_SERVICE_KEY="발급받은_일반_인증키"

# 1) 국립중앙박물관 e뮤지엄 소장품 정보 (15159017)
python3 scripts/sync_folk_db.py --source emuseum --name "청동팔주령" --dry-run
python3 scripts/sync_folk_db.py --source emuseum --name "청동팔주령" --merge --target artifacts

# 2) 인증키 없이 결과 형태만 미리 보기(한국민속대백과사전 공개 검색)
python3 scripts/sync_folk_db.py --source folkency --keyword "굿" --limit 5 --dry-run
```

병합하면 `assets/js/data-bundle.js` 재생성과 `validate_data.py` 검증이 자동 실행됩니다.
자동 수집 항목의 `creative`는 **자리표시자**이므로 반드시 직접 채워 넣으세요(`tags`에 `자동수집` 표시).

> `--source folkency-multimedia`(15126343)는 JSON 서비스로 요청 주소가 페이지에 공개되지 않습니다.
> 활용신청 승인 후 기술문서의 요청 주소를 `--base`로 지정해야 합니다.
> 브리프에 적힌 `15000432`는 2026-12-09 기준 data.go.kr에서 페이지가 열리지 않아(포털 index로 리다이렉트) 목록에서 제외했습니다.

### 확인된 e뮤지엄 API 스펙 (2026-12-11 실응답 기준)

| 항목 | 값 |
| --- | --- |
| Base | `https://apis.data.go.kr/1371027/openapi` (국립중앙박물관 e뮤지엄, 15159017) |
| 오퍼레이션 | `/list`(목록) · `/detail`(상세, `id` 필수) · `/code`(코드 목록) |
| 포맷 | XML. 행 하나 = `<data>` 블록, 필드는 `<item key="필드명" value="값"/>` |
| 전체 규모 | `totalCount` **2,968,554건** |
| 검색 파라미터 | `nameKr`(한글 명칭, 부분일치) · `nameCn`(한자명) · `indexWord`(색인어) |
| 페이징 | `numOfRows`(최대 9,999까지 응답) · `pageNo` |

⚠️ `keyword` 파라미터는 **무시**되어 조건 없이 전체 297만 건이 옵니다(2026-12-11 확인). `eraCode`·`classificationCode`·`museumCode1`·`nameEn`도 필터로 동작하지 않았습니다.
재질·용도·국적·시대·크기(`materialName2`·`purposeName4`·`nationalityName1/2`·`sizeInfo`)는 `/detail` 응답에만 있습니다.
개발계정 트래픽은 **하루 1,000회**이므로 대량 수집 시 주의하세요(운영계정은 활용사례 등록 시 증액).

### 실시간 검색 프록시 — `supabase/functions/kfolk-search`

정적 사이트에서 OpenAPI를 직접 부르면 인증키가 노출되고 브라우저 CORS에 막힙니다.
그래서 키를 서버에만 두는 Supabase Edge Function을 두고, 응답은 테이블에 캐시합니다.

```bash
# 배포된 주소(서울 프로젝트 Tailradar 내 함수)
# https://gikurqhcebsmsfzponlp.supabase.co/functions/v1/kfolk-search
curl "…/kfolk-search?q=동검&rows=3"                    # 목록
curl "…/kfolk-search?mode=detail&id=PS0100100100100638500000"   # 상세
```

- 시크릿: `DATA_GO_KR_API_KEY` (프로젝트 → Edge Functions → Secrets). 공개 레포·프론트엔드에는 절대 넣지 않습니다.
- 캐시: `public.kfolk_search_cache`(`supabase/migrations/0001_kfolk_search_cache.sql`, RLS on). 목록 6시간·상세 24시간·코드 7일 TTL로 하루 호출 한도를 지킵니다.
- 배포(Management API): `POST /v1/projects/{ref}/functions/deploy?slug=kfolk-search` — `metadata={entrypoint_path, verify_jwt:false}`, `file=index.ts`.
- 프론트엔드는 `assets/js/app.js`의 `LIVE.endpoint`를 바꾸거나 `?live=<url>`로 다른 배포를 가리킬 수 있습니다.
- 무료 플랜은 프로젝트 2개까지라 **새 프로젝트를 만들지 않고** 서울 프로젝트(`gikurqhcebsmsfzponlp`)에 함수만 추가했습니다.

---

## 5. 배포

### Cloudflare Pages (권장)

1. Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Connect to Git** → 이 저장소 선택
2. 빌드 설정: **Framework preset `None`**, Build command 비움, **Build output directory `/`**
3. 배포 후 `https://<project>.pages.dev` 에서 앱이 열립니다. (`_headers` 로 캐시 정책을 조정할 수 있습니다.)

### Cloudflare Pages **Private** 배포 (개인용으로 잠그기)

이 앱은 개인 메모를 브라우저에만 저장하지만, 앱 자체를 남에게 보이고 싶지 않다면 **Cloudflare Access**로 잠급니다.

1. Cloudflare Zero Trust → **Access → Applications → Add an application → Self-hosted**
2. Application domain에 배포된 Pages 도메인(`<project>.pages.dev`)을 지정
3. Policy: **Action `Allow`**, Include **Emails** 에 본인 이메일만 등록
4. (선택) `Session duration` 1개월, `One-time PIN` 로그인 사용 — 비밀번호 없이 메일 코드로 입장
5. 저장 후 시크릿 창에서 접속해 **로그인 화면이 먼저 뜨는지** 확인

> 저장소 자체를 비공개로 두려면 GitHub → Settings → General → **Danger Zone → Change visibility → Private**.
> 무료 플랜에서 Private 저장소는 GitHub Pages를 쓸 수 없지만, Cloudflare Pages는 비공개 저장소와 연동됩니다.

### GitHub Pages

`Settings → Pages → Source: Deploy from a branch → main / (root)` 로 바로 배포됩니다(`.nojekyll` 포함).
**단, 이 저장소는 현재 공개(public) 상태**이므로 Pages 주소도 공개됩니다. 개인용이라면 위의 Cloudflare Access를 권합니다.

---

## 6. 개인정보·보안

- 서버·DB·분석 도구를 쓰지 않습니다. 앱 자체는 정적 파일만으로 동작하고(폰트·CDN 미사용), 외부 요청은 **소장품 검색을 눌렀을 때만** Supabase Edge Function(`supabase/functions/kfolk-search`)으로 나갑니다.
- 공공데이터 인증키(`DATA_GO_KR_API_KEY`)는 **Edge Function 시크릿에만** 있고 브라우저로 내려오지 않습니다. 프론트엔드·저장소 어디에도 키를 두지 않습니다.
- 소장품 검색은 검색어·페이지번호만 전송하며, 이용자 식별정보·쿠키를 보내지 않습니다. 프록시는 허용 오리진(공개 사이트·로컬 테스트)에만 응답합니다.
- 스크랩·폴더·메모·테마는 `localStorage`(`kfc.scraps.v1`, `kfc.folders.v1`, `kfc.combos.v1`, `kfc.theme`)에만 저장됩니다.
- 브라우저 데이터를 지우면 스크랩도 사라지므로, **내보내기 JSON으로 주기적으로 백업**하세요.
- 저장소·화면 어디에도 실명·개인 메일을 넣지 않았습니다(표기: `AIorSI · jjoljjol`).

---

## 7. 검증 기록 (2026-12-11)

| 항목 | 결과 |
| --- | --- |
| 데이터 검증 | `validate_data.py --urls` 통과 — 44건, 오류 0, 경고 0 |
| 출처 URL | 44/44 HTTP 200 + 항목명 일치 확인 |
| E2E(Playwright, headless Chromium) | **47/47 통과** — `tests/e2e_check.py`(실시간 검색 응답은 route stub으로 검증) |
| OpenAPI 파서 단위 검증 | `tests/sync_parser_check.py` **12/12 통과** — 실제 응답 형식 표본 |
| 실시간 검색 실호출 | `kfolk-search` 200 — `q=동검` total **334건**, 상세(세형동검) 재질·시대·크기 반환, 2번째 호출 `cached:true` |
| 콘솔 오류 | 0 (데스크톱 1440×900, 모바일 390×844) |
| 가로 넘침 | 0 (`scrollWidth - innerWidth = 0px`, 모든 탭·모달) |
| 기능 | 검색·분야/분위기 필터·상세 모달·스크랩 저장·폴더·룰렛 잠금·조합 저장·내보내기/가져오기 왕복·테마 전환·소장품 실시간 검색·새로고침 뒤 스크랩 유지 확인 |
| 명암 대비 | 다크 본문 14.4:1 / 보조 6.4:1, 라이트 본문 15.1:1 / 보조 5.9:1 (WCAG AA 충족) |
| PWA | manifest 200, 서비스워커 등록 1개 |
| 오프라인 | `file://index.html`·`dist/kfolk-single.html` 둘 다 44건 렌더, 콘솔 오류 0, 넘침 0 |
| 스크린샷 | `downloads/k-folk-culture-desktop.png`, `downloads/k-folk-culture-mobile.png` |

E2E를 직접 다시 돌리려면:

```bash
python3 -m pip install playwright && python3 -m playwright install chromium
python3 tests/e2e_check.py --shots downloads
```

---

## 8. 파일 구조

```
K-folk-culture/
├── index.html
├── manifest.webmanifest
├── sw.js
├── .nojekyll
├── assets/
│   ├── css/app.css
│   ├── js/app.js
│   ├── js/data-bundle.js      # 자동 생성
│   └── icons/ (favicon.svg, icon-192.png, icon-512.png, icon-maskable-512.png)
├── data/ (folklore.json, artifacts.json)
├── scripts/ (validate_data.py, build_bundle.py, build_single.py, sync_folk_db.py, generate_icons.py)
├── tests/ (e2e_check.py, sync_parser_check.py)
├── supabase/
│   ├── functions/kfolk-search/index.ts        # 실시간 소장품 검색 프록시(키는 시크릿에만)
│   └── migrations/0001_kfolk_search_cache.sql # 응답 캐시 테이블(TTL)
├── dist/ (kfolk-single.html — 파일 하나 휴대용 빌드)
└── README.md
```

---

## 데이터 이용 안내

사실 정보의 저작권은 각 기관(국립민속박물관·국립중앙박물관·국가유산청·한국학중앙연구원·국립국어원)에 있습니다.
개인 집필 참고용으로 출처를 표기해 인용했으며, 재배포 시에는 각 기관의 공공누리 이용조건을 확인하세요.
`creative`(창작 변주)는 이 저장소의 창작물입니다.
