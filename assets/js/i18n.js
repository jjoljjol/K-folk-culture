/* K-Folk Culture — i18n (Scope A: chrome-only)
   한/영 전환용 문자열표. 화면 크롬(라벨·버튼·필터·토스트·메타)만 번역한다.
   소재 본문(요약·사실·훅·금기·대가·키워드·태그·출처 표기)은 한국어 그대로.
   고유명사 규칙: 소재 이름은 절대 번역하지 않는다. 한국어 그대로 + 로마자 표기
   (산신 (Sanshin), 도깨비 (Dokkaebi), 구미호 (Gumiho)).
   "mountain ghost" / "goblin" / "nine-tailed fox" 금지.
   로마자 표기는 아래 ROMAN 표(소재 id → 로마자)에서 가져온다. */
(function () {
  'use strict';

  var STR = {
    ko: {
      'meta.title': 'K-Folk Culture · 한국 민속·판타지 소재 DB',
      'meta.description': '판타지·민속 소설 집필용 한국 민속·토속·유물 소재 DB. 사실 기록과 창작 변주를 분리해 보관합니다.',
      'meta.ogDescription': '사실 기록과 창작 변주를 분리해 담은 44건의 한국 민속·유물 소재와 3슬롯 설정 룰렛. 설치도 가입도 없이 브라우저에서 바로 쓰는 무료 웹앱.',
      'meta.ogImageAlt': 'K-Folk Culture — 한국 민속·판타지 소재 DB 화면',
      'header.skip': '본문으로 건너뛰기',
      'header.subtitle': '한국 민속·판타지 소재 DB <span class="dim">· 사실과 창작을 분리해 보관</span>',
      'header.install': '설치',
      'header.installTitle': '홈 화면에 추가',
      'header.theme': '테마',
      'theme.toLight': '라이트 테마로 전환',
      'theme.toDark': '다크 테마로 전환',
      'lang.toEn': '영어로 전환',
      'lang.toKo': '한국어로 전환',
      'nav.aria': '주요 화면',
      'tab.db': '소재 DB',
      'tab.live': '소장품 검색',
      'tab.roulette': '설정 룰렛',
      'tab.scrap': '스크랩북',
      'tab.io': '내보내기·가져오기',
      'db.title': '소재 탐색',
      'db.desc': '박물관·민속대백과의 실제 항목을 <strong>사실</strong>로, 집필용 아이디어를 <strong>창작 변주</strong>로 분리해 수록했습니다. 카드의 <span class="legend-fact">사실</span> / <span class="legend-creative">창작</span> 표기를 확인하세요.',
      'db.searchLabel': '검색',
      'db.searchPh': '이름·이칭·키워드·지역 검색 (예: 성주, 방울, 저승)',
      'db.reset': '초기화',
      'filter.category': '분야',
      'filter.categoryAria': '분야 필터',
      'filter.mood': '분위기',
      'filter.moodAria': '분위기 필터',
      'filter.region': '지역',
      'filter.regionAria': '지역 필터',
      'filter.doctype': '자료 종류',
      'filter.doctypeAria': '자료 종류 필터',
      'filter.scrapOnly': '스크랩만',
      'filter.allRegions': '전체 지역',
      'filter.all': '전체',
      'doctype.folklore': '민속·전승',
      'doctype.artifact': '유물·의례기',
      'db.resultSuffix': '건 표시 중',
      'db.filtered': '(전체 {n}건)',
      'db.empty': '조건에 맞는 소재가 없습니다. 필터를 초기화해 보세요.',
      'card.hookLabel': '창작 훅',
      'card.details': '자세히',
      'card.scrap': '☆ 스크랩',
      'card.scrapped': '★ 스크랩됨',
      'modal.factTitle': '사실 기록',
      'modal.factBadge': '출처 기반',
      'modal.creativeTitle': '창작 변주',
      'modal.creativeBadge': '사실 아님 · 집필용',
      'modal.taboo': '금기',
      'modal.cost': '대가',
      'modal.keywords': '키워드',
      'modal.memoTitle': '나의 메모',
      'modal.memoNote': '이 기기에만 저장',
      'modal.memoPh': '이 소재를 어디에 쓸지, 어떤 변주를 할지 적어 두세요.',
      'modal.folderAria': '작품 폴더',
      'folder.uncategorized': '미분류',
      'modal.save': '스크랩 저장',
      'modal.unsave': '스크랩 해제',
      'modal.openSource': '원문 열기',
      'modal.closeAria': '닫기',
      'modal.source': '출처 ·',
      'modal.verified': '확인일',
      'roulette.title': '소설 설정 룰렛',
      'roulette.desc': '<strong>[존재·신격] × [매개 유물] × [금기·대가]</strong>를 무작위로 조합해 창작 시드를 만듭니다. 슬롯마다 🔒를 눌러 마음에 든 요소를 고정하세요.',
      'roulette.slotBeing': '존재 · 신격',
      'roulette.slotObject': '매개 유물',
      'roulette.slotTaboo': '금기 · 대가',
      'roulette.lockTitle': '이 슬롯 고정',
      'roulette.roll': '조합하기',
      'roulette.copy': '시드 문장 복사',
      'roulette.save': '이 조합 메모에 저장',
      'roulette.seedLabel': '창작 시드 <span class="legend-creative">창작</span>',
      'roulette.seedPlaceholder': '아직 조합하지 않았습니다. ‘조합하기’를 눌러 주세요.',
      'roulette.historyTitle': '최근 조합',
      'roulette.historyEmpty': '기록 없음',
      'roulette.tabooMeta': '출처 소재 ·',
      'scrap.title': '내 집필 스크랩북',
      'scrap.desc': '북마크한 소재에 <strong>작품 폴더</strong>와 <strong>나만의 변주 메모</strong>를 붙여 이 기기에만 저장합니다(서버 전송 없음).',
      'scrap.folderLabel': '폴더 이름',
      'scrap.folderPh': '새 폴더 이름 (예: 무속 누아르)',
      'scrap.addFolder': '폴더 추가',
      'scrap.folderFilterAria': '폴더 필터',
      'scrap.allFolders': '전체 폴더',
      'scrap.empty': '아직 스크랩한 소재가 없습니다. 소재 DB 카드의 <strong>☆ 스크랩</strong>을 눌러 담아 보세요.',
      'scrap.memoPh': '변주 메모',
      'scrap.saved': '저장 {date}',
      'scrap.sourceLink': '원문',
      'scrap.details': '상세',
      'scrap.unsave': '스크랩 해제',
      'scrap.folderAssignAria': '폴더 지정',
      'scrap.comboHeading': '룰렛 조합 메모',
      'scrap.comboTitle': '룰렛 조합',
      'scrap.comboMemoPh': '이 조합으로 어떤 장면을 쓸지',
      'scrap.delete': '삭제',
      'io.title': 'JSON 내보내기 · 가져오기',
      'io.desc': '소설 집필 앱에서 그대로 불러올 수 있는 표준 스키마 <code>k-folk-culture-export-v1</code>으로 저장합니다. 스크랩·폴더·메모·원본 소재 스냅샷이 함께 담깁니다.',
      'io.exportTitle': '내보내기',
      'io.filename': '파일명 <code>k-folk-culture-export-v1.json</code>',
      'io.statScraps': '스크랩',
      'io.statFolders': '폴더',
      'io.statItems': '소재 DB',
      'io.exportScrap': '스크랩 내보내기',
      'io.exportAll': 'DB 전체 내보내기',
      'io.importTitle': '가져오기',
      'io.importDesc': '내보낸 JSON을 불러와 이 기기의 스크랩과 병합합니다. 같은 소재는 메모가 있는 쪽을 남깁니다.',
      'io.chooseFile': 'JSON 파일 선택',
      'io.schemaSummary': '내보내기 스키마 보기',
      'io.exportScrapOk': '스크랩 {n}건을 내보냈습니다.',
      'io.exportDbOk': 'DB {n}건을 내보냈습니다.',
      'io.jsonParseFail': 'JSON을 읽을 수 없습니다.',
      'io.unsupportedSchema': '지원하지 않는 스키마입니다: {schema}',
      'io.none': '없음',
      'io.importDone': '가져오기 완료 · 스크랩 {scraps}건, 폴더 {folders}개, 조합 {combos}건 추가',
      'io.fileReadFail': '파일을 읽지 못했습니다.',
      'footer.line1': '<strong>K-Folk Culture</strong> · 개인 집필용 소재 DB · 데이터는 이 브라우저에만 저장됩니다.',
      'footer.line2': '사실 정보 출처: 국립민속박물관 한국민속대백과사전 · 국립중앙박물관 소장품 · 국가유산포털 · 한국민족문화대백과사전 · 국립국어원 표준국어대사전. 창작 변주는 사실 기록이 아닙니다.',
      'footer.line3': '© AIorSI · jjoljjol',
      'toast.scrapAdded': '스크랩했습니다 · {name}',
      'toast.scrapRemoved': '스크랩에서 뺐습니다 · {name}',
      'toast.saved': '저장했습니다 · {name}',
      'toast.unsaved': '스크랩을 해제했습니다',
      'toast.rollFirst': '먼저 조합해 주세요',
      'toast.copyOk': '시드 문장을 복사했습니다',
      'toast.copyFail': '복사에 실패했습니다',
      'toast.comboSaved': '스크랩북에 조합을 저장했습니다',
      'toast.folderEmpty': '폴더 이름을 입력해 주세요',
      'toast.folderDup': '같은 이름의 폴더가 있습니다',
      'toast.folderAdded': '폴더를 추가했습니다 · {name}',
      'toast.folderMoved': '폴더를 옮겼습니다 · {name}',
      'toast.comboDeleted': '조합을 삭제했습니다',
      'toast.noScraps': '스크랩한 소재가 없습니다',
      'toast.installHint': '브라우저 메뉴에서 “앱 설치” 또는 “홈 화면에 추가”를 선택하세요.',
      'error.dataLoad': '데이터를 불러오지 못했습니다. <code>data/*.json</code> 경로를 확인하세요.',
      'live.title': '소장품 실시간 검색',
      'live.desc': '국립중앙박물관 e뮤지엄이 공개한 <strong>약 297만 건</strong>의 소장품을 그때그때 불러와 검색합니다. 위 소재 DB 44건과는 별개이며, 마음에 드는 유물은 스크랩해 이 기기에 저장할 수 있습니다.',
      'live.searchLabel': '소장품 검색',
      'live.searchPh': '유물 이름으로 검색 (예: 동검, 향로, 부적)',
      'live.scopeAria': '검색 범위',
      'live.scopeName': '명칭(한글)',
      'live.scopeCn': '한자명',
      'live.scopeIndex': '색인어',
      'live.search': '검색',
      'live.resultSuffix': '건',
      'live.empty': '검색어를 입력하고 검색을 누르세요. 예: 동검, 향로, 청동',
      'live.more': '더 보기',
      'live.note': '출처: 국립중앙박물관 e뮤지엄 소장품 정보 OpenAPI(공공데이터포털, 공공저작물 자유이용). 응답은 캐시되어 하루 호출 한도 안에서 동작합니다.',
      'live.loading': '불러오는 중…',
      'live.loadingDetail': '상세 정보를 불러오는 중…',
      'live.pageInfo': '· {page} / {pages} 페이지',
      'live.fail': '검색에 실패했습니다: {msg}',
      'live.noEndpoint': '실시간 검색 주소가 설정되지 않았습니다.',
      'live.untitled': '(이름 없음)',
      'live.museumFallback': '국립박물관 소장품',
      'live.sourceLabel': '국립중앙박물관 e뮤지엄 소장품 정보(OpenAPI)',
      'live.hookPlaceholder': '(자동 수집) 이 유물로 만들 창작 훅을 직접 채워 넣으세요.',
      'live.imageAlt': '{name} 사진',
      'live.fieldMaterial': '재질',
      'live.fieldPurpose': '용도',
      'live.fieldNationality': '국적',
      'live.fieldPeriod': '시대',
      'live.fieldSize': '크기'
    },
    en: {
      'meta.title': 'K-Folk Culture · Korean Folklore & Fantasy Motif DB',
      'meta.description': 'A DB of Korean folklore, folk belief and artifact motifs for fantasy/folklore fiction writing. Fact records and creative variations are kept separate.',
      'meta.ogDescription': '44 Korean folklore & artifact motifs with fact records kept separate from creative variations, plus a 3-slot setting roulette. A free web app — no install, no sign-up, runs right in the browser.',
      'meta.ogImageAlt': 'K-Folk Culture — Korean folklore & fantasy motif DB screen',
      'header.skip': 'Skip to main content',
      'header.subtitle': 'Korean Folklore & Fantasy Motif DB <span class="dim">· fact and fiction kept separate</span>',
      'header.install': 'Install',
      'header.installTitle': 'Add to home screen',
      'header.theme': 'Theme',
      'theme.toLight': 'Switch to light theme',
      'theme.toDark': 'Switch to dark theme',
      'lang.toEn': 'Switch to English',
      'lang.toKo': 'Switch to Korean',
      'nav.aria': 'Main views',
      'tab.db': 'Motif DB',
      'tab.live': 'Museum Search',
      'tab.roulette': 'Setting Roulette',
      'tab.scrap': 'Scrapbook',
      'tab.io': 'Export · Import',
      'db.title': 'Browse Motifs',
      'db.desc': 'Real entries from museum and folklore encyclopedias are listed as <strong>Fact</strong>; writing ideas as <strong>Creative variation</strong>. Check the <span class="legend-fact">Fact</span> / <span class="legend-creative">Creative</span> marks on each card.',
      'db.searchLabel': 'Search',
      'db.searchPh': 'Search name, alias, keyword, or region (e.g. 성주, 방울, 저승)',
      'db.reset': 'Reset',
      'filter.category': 'Category',
      'filter.categoryAria': 'Category filter',
      'filter.mood': 'Mood',
      'filter.moodAria': 'Mood filter',
      'filter.region': 'Region',
      'filter.regionAria': 'Region filter',
      'filter.doctype': 'Source type',
      'filter.doctypeAria': 'Source type filter',
      'filter.scrapOnly': 'Scrapped only',
      'filter.allRegions': 'All regions',
      'filter.all': 'All',
      'doctype.folklore': 'Folklore & Tradition',
      'doctype.artifact': 'Artifacts & Ritual Objects',
      'db.resultSuffix': ' items shown',
      'db.filtered': '(of {n} total)',
      'db.empty': 'No motifs match these filters. Try resetting the filters.',
      'card.hookLabel': 'Creative hook',
      'card.details': 'Details',
      'card.scrap': '☆ Scrap',
      'card.scrapped': '★ Scrapped',
      'modal.factTitle': 'Fact Record',
      'modal.factBadge': 'Source-based',
      'modal.creativeTitle': 'Creative Variation',
      'modal.creativeBadge': 'Not fact · for writing',
      'modal.taboo': 'Taboo',
      'modal.cost': 'Cost',
      'modal.keywords': 'Keywords',
      'modal.memoTitle': 'My Memo',
      'modal.memoNote': 'Saved on this device only',
      'modal.memoPh': 'Note where you will use this motif and what variation you will give it.',
      'modal.folderAria': 'Work folder',
      'folder.uncategorized': 'Uncategorized',
      'modal.save': 'Save scrap',
      'modal.unsave': 'Remove scrap',
      'modal.openSource': 'Open source text',
      'modal.closeAria': 'Close',
      'modal.source': 'Source ·',
      'modal.verified': 'Verified',
      'roulette.title': 'Fiction Setting Roulette',
      'roulette.desc': 'Randomly combine <strong>[Being · Deity] × [Medium Artifact] × [Taboo · Cost]</strong> to make a creative seed. Tap 🔒 on a slot to lock an element you like.',
      'roulette.slotBeing': 'Being · Deity',
      'roulette.slotObject': 'Medium Artifact',
      'roulette.slotTaboo': 'Taboo · Cost',
      'roulette.lockTitle': 'Lock this slot',
      'roulette.roll': 'Roll combination',
      'roulette.copy': 'Copy seed sentence',
      'roulette.save': 'Save this combination to memo',
      'roulette.seedLabel': 'Creative seed <span class="legend-creative">Creative</span>',
      'roulette.seedPlaceholder': 'Nothing rolled yet. Press ‘Roll combination’.',
      'roulette.historyTitle': 'Recent combinations',
      'roulette.historyEmpty': 'No history yet',
      'roulette.tabooMeta': 'Source item ·',
      'scrap.title': 'My Writing Scrapbook',
      'scrap.desc': 'Attach a <strong>work folder</strong> and your <strong>own variation memo</strong> to bookmarked motifs. Stored on this device only (nothing is sent to a server).',
      'scrap.folderLabel': 'Folder name',
      'scrap.folderPh': 'New folder name (e.g. 무속 누아르)',
      'scrap.addFolder': 'Add folder',
      'scrap.folderFilterAria': 'Folder filter',
      'scrap.allFolders': 'All folders',
      'scrap.empty': 'No scrapped motifs yet. Tap <strong>☆ Scrap</strong> on a Motif DB card to add one.',
      'scrap.memoPh': 'Variation memo',
      'scrap.saved': 'Saved {date}',
      'scrap.sourceLink': 'Source',
      'scrap.details': 'Details',
      'scrap.unsave': 'Remove scrap',
      'scrap.folderAssignAria': 'Assign folder',
      'scrap.comboHeading': 'Roulette combination memos',
      'scrap.comboTitle': 'Roulette combination',
      'scrap.comboMemoPh': 'What scene will you write with this combination?',
      'scrap.delete': 'Delete',
      'io.title': 'JSON Export · Import',
      'io.desc': 'Saved in the standard schema <code>k-folk-culture-export-v1</code>, ready to load as-is into a fiction-writing app. Scraps, folders, memos and original motif snapshots are included.',
      'io.exportTitle': 'Export',
      'io.filename': 'Filename <code>k-folk-culture-export-v1.json</code>',
      'io.statScraps': 'Scraps',
      'io.statFolders': 'Folders',
      'io.statItems': 'Motif DB',
      'io.exportScrap': 'Export scraps',
      'io.exportAll': 'Export full DB',
      'io.importTitle': 'Import',
      'io.importDesc': 'Load an exported JSON and merge it with this device’s scraps. For the same motif, the copy with a memo is kept.',
      'io.chooseFile': 'Choose JSON file',
      'io.schemaSummary': 'View export schema',
      'io.exportScrapOk': 'Exported {n} scraps.',
      'io.exportDbOk': 'Exported {n} DB items.',
      'io.jsonParseFail': 'Could not read the JSON.',
      'io.unsupportedSchema': 'Unsupported schema: {schema}',
      'io.none': 'none',
      'io.importDone': 'Import complete · {scraps} scraps, {folders} folders, {combos} combinations added',
      'io.fileReadFail': 'Could not read the file.',
      'footer.line1': '<strong>K-Folk Culture</strong> · a motif DB for personal writing · data is stored only in this browser.',
      'footer.line2': 'Fact sources: National Folk Museum of Korea, Encyclopedia of Korean Folk Culture · National Museum of Korea collections · Cultural Heritage Portal · Encyclopedia of Korean Culture · Standard Korean Language Dictionary (National Institute of Korean Language). Creative variations are not fact records.',
      'footer.line3': '© AIorSI · jjoljjol',
      'toast.scrapAdded': 'Scrapped {name}',
      'toast.scrapRemoved': 'Removed {name} from scraps',
      'toast.saved': 'Saved {name}',
      'toast.unsaved': 'Scrap removed',
      'toast.rollFirst': 'Please roll a combination first',
      'toast.copyOk': 'Seed sentence copied',
      'toast.copyFail': 'Copy failed',
      'toast.comboSaved': 'Combination saved to the scrapbook',
      'toast.folderEmpty': 'Please enter a folder name',
      'toast.folderDup': 'A folder with this name already exists',
      'toast.folderAdded': 'Folder added · {name}',
      'toast.folderMoved': 'Moved to folder · {name}',
      'toast.comboDeleted': 'Combination deleted',
      'toast.noScraps': 'No scrapped motifs to export',
      'toast.installHint': 'In your browser menu, choose “Install app” or “Add to home screen”.',
      'error.dataLoad': 'Could not load the data. Check the <code>data/*.json</code> paths.',
      'live.title': 'Museum Collection Search (Live)',
      'live.desc': 'Search about <strong>2.97 million</strong> collection records published by the National Museum of Korea\'s eMuseum, fetched live. Separate from the 44 motifs above; scrap an artifact to keep it on this device.',
      'live.searchLabel': 'Collection search',
      'live.searchPh': 'Search by artifact name (e.g. 동검, 향로, 부적)',
      'live.scopeAria': 'Search field',
      'live.scopeName': 'Name (Korean)',
      'live.scopeCn': 'Hanja name',
      'live.scopeIndex': 'Index word',
      'live.search': 'Search',
      'live.resultSuffix': 'found',
      'live.empty': 'Type a name and press Search. e.g. 동검, 향로, 청동',
      'live.more': 'Load more',
      'live.note': 'Source: National Museum of Korea eMuseum collection OpenAPI (data.go.kr, free public license). Responses are cached within the daily call limit.',
      'live.loading': 'Loading…',
      'live.loadingDetail': 'Loading details…',
      'live.pageInfo': '· page {page} / {pages}',
      'live.fail': 'Search failed: {msg}',
      'live.noEndpoint': 'No live search endpoint is configured.',
      'live.untitled': '(untitled)',
      'live.museumFallback': 'National museum collection',
      'live.sourceLabel': 'National Museum of Korea eMuseum collection OpenAPI',
      'live.hookPlaceholder': '(auto-collected) Write the story hook for this artifact yourself.',
      'live.imageAlt': 'Photo of {name}',
      'live.fieldMaterial': 'Material',
      'live.fieldPurpose': 'Purpose',
      'live.fieldNationality': 'Origin',
      'live.fieldPeriod': 'Period',
      'live.fieldSize': 'Size'
    }
  };

  /* 일반 명사 라벨 용어집 (고유명사가 아닌 분류·분위기·지역 라벨만 번역) */
  var GLOSS = {
    category: {
      '신앙': 'Belief',
      '의례': 'Ritual',
      '요괴·전승': 'Spirits & Lore',
      '유물·매개체': 'Artifacts & Mediums',
      '금기·세시': 'Taboos & Seasonal Rites'
    },
    mood: {
      '어두움': 'Dark',
      '신성': 'Sacred',
      '기괴': 'Eerie',
      '주술': 'Sorcery',
      '생멸': 'Life & Death'
    },
    region: {
      '전국': 'Nationwide',
      '서울': 'Seoul',
      '경기': 'Gyeonggi',
      '강원': 'Gangwon',
      '충청': 'Chungcheong',
      '전라': 'Jeolla',
      '경상': 'Gyeongsang',
      '제주': 'Jeju'
    },
    doc: {
      folklore: 'Folklore & Tradition',
      artifact: 'Artifacts & Ritual Objects'
    }
  };

  /* 소재 이름 로마자 표기 (개정 로마자 표기법). id → 로마자. */
  var ROMAN = {
    'folk-seongju': 'Seongju',
    'folk-jowang': 'Jowang',
    'folk-teoju': 'Teoju',
    'folk-cheuksin': 'Cheuksin',
    'folk-samsin': 'Samsin',
    'folk-eop': 'Eop',
    'folk-munjeonje': 'Munjeonje',
    'folk-seonang': 'Seonang',
    'folk-seonangdang': 'Seonangdang',
    'folk-jangseung': 'Jangseung',
    'folk-sotdae': 'Sotdae',
    'folk-sansin': 'Sanshin',
    'folk-yongsin': 'Yongsin',
    'folk-chilseong': 'Chilseongsin',
    'folk-jeoseungsaja': 'Jeoseungsaja',
    'folk-cheoyong': 'Cheoyong',
    'folk-dokkaebi': 'Dokkaebi',
    'folk-dokkaebibul': 'Dokkaebibul',
    'folk-bulgasari': 'Bulgasari',
    'folk-barigongju': 'Barigongju',
    'folk-donghaean-ogugut': 'Donghaean Ogugut',
    'folk-donghaean-byeolsingut': 'Donghaean Byeolsingut',
    'folk-jindo-ssitgimgut': 'Jindo Ssitgimgut',
    'folk-dongje': 'Dongje',
    'folk-geumjul': 'Geumjul',
    'folk-samjae': 'Samjae',
    'folk-yeondeunghoe': 'Yeondeunghoe',
    'folk-bujeok': 'Bujeok',
    'folk-son-eomneun-nal': 'Son Eomneun Nal',
    'folk-duyeokssini': 'Dueoksini',
    'folk-jangsanbeom': 'Jangsanbeom',
    'art-sehyeong-donggeom': 'Sehyeong Donggeom',
    'art-cheongdong-paljuryeong': 'Cheongdong Paljuryeong',
    'art-danyu-semungyeong': 'Danyu Semungyeong',
    'art-baekje-hyangno': 'Baekje Geumdong Daehyangno',
    'art-gwimyeonwa': 'Gwimyeonwa',
    'art-ssangho-hungbae': 'Ssangho Hyungbae',
    'art-jakdoho': 'Jakhodo',
    'art-ori-togi': 'Orimoyang Togi',
    'art-cheonmado': 'Cheonmado',
    'art-cheonmachong-geumgwan': 'Cheonmachong Geumgwan',
    'art-guksadang-musindo': 'Guksadang Musindo',
    'art-sinkal': 'Sinkal',
    'art-gwimyeon': 'Gwimyeon'
  };

  /* 룰렛 시드 영문 템플릿 (Scope A: 금기·대가 본문은 한국어 그대로 — 시드는 이중언어) */
  function seedEn(tmpl, p) {
    if (tmpl === 0) {
      return p.being + ' manifests in ' + p.place + ' through ' + p.object + '.\n' +
        'Taboo — ' + p.taboo + '\nCost — ' + p.cost;
    }
    if (tmpl === 1) {
      return p.object + ' was found in ' + p.place + '. Whoever holds it is asked their name by ' + p.being + '.\n' +
        'Taboo — ' + p.taboo + '\nCost — ' + p.cost;
    }
    return p.being + ' remains in ' + p.place + ', having swallowed ' + p.object + '.\n' +
      'Taboo — ' + p.taboo + '\nCost — ' + p.cost;
  }

  function setMeta(attr, value, content) {
    var el = document.querySelector('meta[' + attr + '="' + value + '"]');
    if (el) el.setAttribute('content', content);
  }

  function each(sel, fn) {
    var list = document.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) fn(list[i]);
  }

  var I18N = {
    lang: 'ko',

    t: function (key, vars) {
      var dict = STR[this.lang] || STR.ko;
      var s = dict[key];
      if (s === undefined) s = STR.ko[key];
      if (s === undefined) return key;
      if (vars) {
        Object.keys(vars).forEach(function (k) {
          s = s.split('{' + k + '}').join(String(vars[k]));
        });
      }
      return s;
    },

    gloss: function (kind, ko) {
      if (this.lang !== 'en') return ko;
      var m = GLOSS[kind];
      return (m && m[ko]) || ko;
    },

    roman: function (id) {
      return ROMAN[id] || '';
    },

    seedEn: seedEn,

    /* 정적 DOM(메타 + data-i18n 속성)을 현재 언어로 교체한다. */
    applyStatic: function (lang) {
      this.lang = lang;
      var s = STR[lang] || STR.ko;
      document.documentElement.lang = lang;
      document.title = s['meta.title'];
      setMeta('name', 'description', s['meta.description']);
      setMeta('property', 'og:title', s['meta.title']);
      setMeta('property', 'og:description', s['meta.ogDescription']);
      setMeta('property', 'og:image:alt', s['meta.ogImageAlt']);
      setMeta('property', 'og:locale', lang === 'en' ? 'en_US' : 'ko_KR');
      setMeta('name', 'twitter:title', s['meta.title']);
      setMeta('name', 'twitter:description', s['meta.ogDescription']);
      each('[data-i18n]', function (el) {
        var v = s[el.getAttribute('data-i18n')];
        if (v !== undefined) el.textContent = v;
      });
      each('[data-i18n-html]', function (el) {
        var v = s[el.getAttribute('data-i18n-html')];
        if (v !== undefined) el.innerHTML = v;
      });
      each('[data-i18n-ph]', function (el) {
        var v = s[el.getAttribute('data-i18n-ph')];
        if (v !== undefined) el.setAttribute('placeholder', v);
      });
      each('[data-i18n-aria]', function (el) {
        var v = s[el.getAttribute('data-i18n-aria')];
        if (v !== undefined) el.setAttribute('aria-label', v);
      });
      each('[data-i18n-title]', function (el) {
        var v = s[el.getAttribute('data-i18n-title')];
        if (v !== undefined) el.setAttribute('title', v);
      });
    }
  };

  window.I18N = I18N;
})();
