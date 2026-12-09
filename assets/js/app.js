/* K-Folk Culture — 한국 민속·판타지 소재 DB
   정적 단일 페이지 앱. 서버 없이 동작하며 스크랩·메모는 localStorage에만 저장합니다. */
(function () {
  'use strict';

  var APP_VERSION = '1.0.0';
  var LS = {
    theme: 'kfc.theme',
    scraps: 'kfc.scraps.v1',
    folders: 'kfc.folders.v1',
    combos: 'kfc.combos.v1'
  };
  var CATEGORY_ORDER = ['신앙', '의례', '요괴·전승', '유물·매개체', '금기·세시'];
  var MOODS = ['어두움', '신성', '기괴', '주술', '생멸'];
  var DOC_LABEL = { folklore: '민속·전승', artifact: '유물·의례기' };
  var REGION_ORDER = ['전국', '서울', '경기', '강원', '충청', '전라', '경상', '제주'];

  var debug = { errors: [], ready: false, version: APP_VERSION };
  window.__kfolkDebug = debug;
  window.addEventListener('error', function (e) {
    debug.errors.push(String(e.message || e.error || 'error'));
  });
  window.addEventListener('unhandledrejection', function (e) {
    debug.errors.push('unhandledrejection: ' + String(e.reason));
  });

  var state = {
    items: [],
    byId: Object.create(null),
    q: '',
    cat: '',
    mood: '',
    region: '',
    docType: '',
    scrapOnly: false,
    folder: '',
    theme: 'dark',
    scraps: Object.create(null),
    folders: [],
    combos: [],
    locks: { being: false, object: false, taboo: false },
    roll: { being: null, object: null, taboo: null },
    seed: ''
  };

  /* ---------------- utils ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function store(key, value) {
    try {
      if (value === undefined) {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      }
      localStorage.setItem(key, JSON.stringify(value));
      return value;
    } catch (err) {
      debug.errors.push('storage: ' + key + ' ' + err.message);
      return null;
    }
  }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2600);
  }

  var HANGUL_START = 0xac00, HANGUL_END = 0xd7a3;
  function hasBatchim(word) {
    var w = String(word || '').trim();
    if (!w) return false;
    var code = w.charCodeAt(w.length - 1);
    if (code < HANGUL_START || code > HANGUL_END) return false;
    return (code - HANGUL_START) % 28 !== 0;
  }
  function josa(word, pair) {
    var parts = pair.split('/');
    // '이/가' → 받침 있으면 이, 없으면 가
    return hasBatchim(word) ? parts[0] : parts[1];
  }

  function today() { return new Date().toISOString(); }

  /* ---------------- data ---------------- */
  function fetchJSON(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error(url + ' HTTP ' + res.status);
      return res.json();
    });
  }

  function normalize(doc) {
    var list = (doc && doc.items) || [];
    return list.map(function (it) {
      it.doc_type = it.doc_type || doc.doc_type || 'folklore';
      it.slots = it.slots || [];
      it.moods = it.moods || [];
      it.aliases = it.aliases || [];
      it.facts = it.facts || [];
      it.tags = it.tags || [];
      it.creative = it.creative || {};
      it.creative.hooks = it.creative.hooks || [];
      it.creative.taboo = it.creative.taboo || '';
      it.creative.cost = it.creative.cost || '';
      it.creative.keywords = it.creative.keywords || [];
      it.search = [
        it.name, it.hanja, it.aliases.join(' '), it.summary, it.place, it.region,
        it.category, it.sub, it.source && it.source.entry, it.source && it.source.label,
        it.tags.join(' '), it.creative.keywords.join(' '), it.facts.join(' ')
      ].join(' ').toLowerCase();
      return it;
    });
  }

  function loadData() {
    var fallback = window.KFOLK_DATA || null;
    // file:// 로 직접 연 경우 fetch가 차단되므로 번들을 바로 쓴다(콘솔 오류 방지)
    if (location.protocol === 'file:' && fallback && fallback.folklore && fallback.artifacts) {
      return Promise.resolve().then(function () {
        var items = normalize(fallback.folklore).concat(normalize(fallback.artifacts));
        items.forEach(function (it) { state.byId[it.id] = it; });
        state.items = items;
      });
    }
    var jobs = [
      fetchJSON('data/folklore.json').catch(function (err) {
        if (fallback && fallback.folklore) return fallback.folklore;
        throw err;
      }),
      fetchJSON('data/artifacts.json').catch(function (err) {
        if (fallback && fallback.artifacts) return fallback.artifacts;
        throw err;
      })
    ];
    return Promise.all(jobs).then(function (docs) {
      var items = normalize(docs[0]).concat(normalize(docs[1]));
      items.forEach(function (it) { state.byId[it.id] = it; });
      state.items = items;
    });
  }

  /* ---------------- persistence ---------------- */
  function loadStored() {
    state.theme = store(LS.theme) || 'dark';
    state.scraps = store(LS.scraps) || Object.create(null);
    state.folders = store(LS.folders) || [];
    state.combos = store(LS.combos) || [];
  }
  function saveScraps() { store(LS.scraps, state.scraps); }
  function saveFolders() { store(LS.folders, state.folders); }
  function saveCombos() { store(LS.combos, state.combos); }

  function scrapOf(id) { return state.scraps[id] || null; }
  function scrapCount() { return Object.keys(state.scraps).length; }

  function toggleScrap(id) {
    var item = state.byId[id];
    if (!item) return;
    if (state.scraps[id]) {
      delete state.scraps[id];
      toast('스크랩에서 뺐습니다 · ' + item.name);
    } else {
      state.scraps[id] = { id: id, folderId: '', memo: '', savedAt: today() };
      toast('스크랩했습니다 · ' + item.name);
    }
    saveScraps();
    refreshAll();
  }

  function folderName(fid) {
    if (!fid) return '미분류';
    var f = state.folders.filter(function (x) { return x.id === fid; })[0];
    return f ? f.name : '미분류';
  }

  /* ---------------- theme ---------------- */
  function applyTheme(t) {
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    var btn = $('#btn-theme');
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? '라이트 테마로 전환' : '다크 테마로 전환');
    store(LS.theme, t);
  }

  /* ---------------- filters / render DB ---------------- */
  function buildFilters() {
    var catBox = $('#filter-category');
    catBox.innerHTML = [{ v: '', label: '전체' }].concat(CATEGORY_ORDER.map(function (c) { return { v: c, label: c }; }))
      .map(function (o) {
        return '<button class="chip' + (state.cat === o.v ? ' is-active' : '') + '" data-cat="' + esc(o.v) + '" type="button">' + esc(o.label) + '</button>';
      }).join('');

    var moodBox = $('#filter-mood');
    moodBox.innerHTML = [{ v: '', label: '전체' }].concat(MOODS.map(function (m) { return { v: m, label: m }; }))
      .map(function (o) {
        return '<button class="chip' + (state.mood === o.v ? ' is-active' : '') + '" data-mood="' + esc(o.v) + '" type="button">' + esc(o.label) + '</button>';
      }).join('');

    var regions = [];
    state.items.forEach(function (it) {
      if (it.region && regions.indexOf(it.region) === -1) regions.push(it.region);
    });
    regions.sort(function (a, b) {
      var ia = REGION_ORDER.indexOf(a), ib = REGION_ORDER.indexOf(b);
      if (ia === -1) ia = 99;
      if (ib === -1) ib = 99;
      return ia - ib || a.localeCompare(b, 'ko');
    });
    var sel = $('#filter-region');
    sel.innerHTML = '<option value="">전체 지역</option>' + regions.map(function (r) {
      return '<option value="' + esc(r) + '"' + (state.region === r ? ' selected' : '') + '>' + esc(r) + '</option>';
    }).join('');

    $('#filter-doctype').value = state.docType;
    $('#filter-scrap').checked = state.scrapOnly;

    var folderSel = $('#filter-folder');
    folderSel.innerHTML = '<option value="">전체 폴더</option>' + state.folders.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (state.folder === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');
  }

  function currentList() {
    var q = state.q.trim().toLowerCase();
    return state.items.filter(function (it) {
      if (state.cat && it.category !== state.cat) return false;
      if (state.mood && it.moods.indexOf(state.mood) === -1) return false;
      if (state.region && it.region !== state.region) return false;
      if (state.docType && it.doc_type !== state.docType) return false;
      if (state.scrapOnly && !state.scraps[it.id]) return false;
      if (q) {
        var ok = q.split(/\s+/).every(function (term) { return it.search.indexOf(term) !== -1; });
        if (!ok) return false;
      }
      return true;
    }).sort(function (a, b) {
      var ca = CATEGORY_ORDER.indexOf(a.category), cb = CATEGORY_ORDER.indexOf(b.category);
      if (ca === -1) ca = 9;
      if (cb === -1) cb = 9;
      return ca - cb || a.name.localeCompare(b.name, 'ko');
    });
  }

  function cardHTML(it) {
    var saved = !!state.scraps[it.id];
    var hook = (it.creative.hooks && it.creative.hooks[0]) || '';
    return '' +
      '<article class="card' + (saved ? ' is-scrapped' : '') + '" data-id="' + esc(it.id) + '">' +
        '<div class="card-top">' +
          '<div class="card-badges">' +
            '<span class="badge cat">' + esc(it.category) + '</span>' +
            '<span class="badge doc">' + esc(DOC_LABEL[it.doc_type] || it.doc_type) + '</span>' +
            (it.region ? '<span class="badge">' + esc(it.region) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<h3 class="card-name">' + esc(it.name) + (it.hanja && it.hanja !== '—' ? '<small>' + esc(it.hanja) + '</small>' : '') + '</h3>' +
        (it.aliases.length ? '<p class="card-aliases">' + esc(it.aliases.slice(0, 3).join(' · ')) + '</p>' : '') +
        '<p class="card-summary">' + esc(it.summary) + '</p>' +
        (hook ? '<div class="card-hook"><b>창작 훅</b>' + esc(hook) + '</div>' : '') +
        '<div class="card-foot">' +
          '<div class="card-actions">' +
            '<button class="mini-btn" data-open="' + esc(it.id) + '" type="button">자세히</button>' +
            '<button class="mini-btn' + (saved ? ' on' : '') + '" data-scrap="' + esc(it.id) + '" type="button" aria-pressed="' + saved + '">' + (saved ? '★ 스크랩됨' : '☆ 스크랩') + '</button>' +
          '</div>' +
          '<span class="dim" style="font-size:.72rem">' + esc(it.source && it.source.org ? it.source.org : '') + '</span>' +
        '</div>' +
      '</article>';
  }

  function renderDB() {
    var list = currentList();
    $('#item-grid').innerHTML = list.map(cardHTML).join('');
    $('#result-count').textContent = list.length;
    $('#result-filtered').textContent = list.length === state.items.length ? '' : '(전체 ' + state.items.length + '건)';
    $('#empty-db').hidden = list.length !== 0;
    $('#count-db').textContent = state.items.length;
  }

  /* ---------------- modal ---------------- */
  function openModal(id) {
    var it = state.byId[id];
    if (!it) return;
    var sc = scrapOf(id);
    var folders = state.folders.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (sc && sc.folderId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');

    $('#modal-kicker').textContent = [it.category, it.sub, it.region, it.era].filter(Boolean).join(' · ');
    $('#modal-title').textContent = it.name + (it.hanja && it.hanja !== '—' ? ' (' + it.hanja + ')' : '');
    $('#modal-body').innerHTML = '' +
      '<div class="block block-fact">' +
        '<div class="block-head"><h3>사실 기록</h3><span class="legend-fact">출처 기반</span></div>' +
        '<p style="font-size:.95rem">' + esc(it.summary) + '</p>' +
        (it.facts.length ? '<ul class="fact-list">' + it.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '') +
        '<p class="src-line">출처 · ' + esc(it.source.label) + ' / ' + esc(it.source.entry) + '<br />' +
          '<a href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.source.url) + '</a>' +
          (it.source.verified ? '<br />확인일 ' + esc(it.source.verified) : '') + '</p>' +
      '</div>' +
      '<div class="block block-creative">' +
        '<div class="block-head"><h3>창작 변주</h3><span class="legend-creative">사실 아님 · 집필용</span></div>' +
        '<ul class="hook-list">' + it.creative.hooks.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' +
        '<dl class="kv">' +
          '<dt>금기</dt><dd>' + esc(it.creative.taboo) + '</dd>' +
          '<dt>대가</dt><dd>' + esc(it.creative.cost) + '</dd>' +
          '<dt>키워드</dt><dd>' + esc(it.creative.keywords.join(' · ')) + '</dd>' +
        '</dl>' +
        (it.tags.length ? '<div class="tag-row" style="margin-top:10px">' + it.tags.map(function (t) { return '<span class="badge">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div>' +
        '<div class="block-head"><h3>나의 메모</h3><span class="dim" style="font-size:.78rem">이 기기에만 저장</span></div>' +
        '<textarea class="modal-memo" id="modal-memo" placeholder="이 소재를 어디에 쓸지, 어떤 변주를 할지 적어 두세요.">' + esc(sc ? sc.memo : '') + '</textarea>' +
        '<div class="modal-actions" style="margin-top:10px">' +
          '<select id="modal-folder" aria-label="작품 폴더"' + (state.folders.length ? '' : ' disabled') + '>' +
            '<option value="">미분류</option>' + folders +
          '</select>' +
          '<button class="primary-btn" id="modal-save" type="button">스크랩 저장</button>' +
          '<button class="ghost-btn" id="modal-unsave" type="button"' + (sc ? '' : ' hidden') + '>스크랩 해제</button>' +
          '<a class="ghost-btn" href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none">원문 열기</a>' +
        '</div>' +
      '</div>';

    var modal = $('#modal');
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#modal-close').focus();

    $('#modal-save').addEventListener('click', function () {
      var memo = $('#modal-memo').value.trim();
      var fid = $('#modal-folder').value;
      var rec = state.scraps[id] || { id: id, savedAt: today() };
      rec.memo = memo;
      rec.folderId = fid;
      rec.updatedAt = today();
      state.scraps[id] = rec;
      saveScraps();
      refreshAll();
      toast('저장했습니다 · ' + it.name);
      closeModal();
    });
    var un = $('#modal-unsave');
    if (un) un.addEventListener('click', function () {
      delete state.scraps[id];
      saveScraps();
      refreshAll();
      closeModal();
      toast('스크랩을 해제했습니다');
    });
  }

  function closeModal() {
    $('#modal').hidden = true;
    document.body.style.overflow = '';
  }

  /* ---------------- roulette ---------------- */
  function pools() {
    var beings = state.items.filter(function (it) { return it.slots.indexOf('being') !== -1; });
    var objects = state.items.filter(function (it) { return it.slots.indexOf('object') !== -1; });
    var taboos = state.items.filter(function (it) { return !!(it.creative && it.creative.taboo); })
      .map(function (it) { return { item: it, text: it.creative.taboo }; });
    return { beings: beings, objects: objects, taboos: taboos };
  }

  function pick(pool, current) {
    if (!pool.length) return null;
    if (pool.length === 1) return pool[0];
    var out = current;
    var guard = 0;
    while (out === current && guard < 40) {
      out = pool[Math.floor(Math.random() * pool.length)];
      guard++;
    }
    return out;
  }

  function compose(being, object, taboo) {
    var tmpl = Math.floor(Math.random() * 3);
    var place = object.place || being.place || '이 땅';
    if (tmpl === 0) {
      return being.name + josa(being.name, '이/가') + ' ' + object.name + josa(object.name, '을/를') + ' 매개로 ' + place + '에 현현한다.\n' +
        '금기 — ' + taboo.text + '\n대가 — ' + being.creative.cost;
    }
    if (tmpl === 1) {
      return place + '에서 ' + object.name + josa(object.name, '이/가') + ' 발견되었다. 그것을 든 자에게 ' + being.name + josa(being.name, '이/가') + ' 이름을 묻는다.\n' +
        '금기 — ' + taboo.text + '\n대가 — ' + object.creative.cost;
    }
    return being.name + josa(being.name, '은/는') + ' ' + object.name + josa(object.name, '을/를') + ' 삼킨 채 ' + place + '에 남았다.\n' +
      '금기 — ' + taboo.text + '\n대가 — ' + being.creative.cost;
  }

  function renderSlots() {
    var r = state.roll;
    var map = {
      being: ['#slot-being', '#meta-being'],
      object: ['#slot-object', '#meta-object'],
      taboo: ['#slot-taboo', '#meta-taboo']
    };
    Object.keys(map).forEach(function (k) {
      var nameEl = $(map[k][0]), metaEl = $(map[k][1]);
      var val = r[k];
      if (!val) {
        nameEl.textContent = '—';
        metaEl.textContent = '';
        return;
      }
      if (k === 'taboo') {
        nameEl.textContent = val.text;
        metaEl.textContent = '출처 소재 · ' + val.item.name + ' (' + val.item.category + ')';
      } else {
        nameEl.textContent = val.name;
        metaEl.textContent = [val.category, val.region, val.era].filter(Boolean).join(' · ');
      }
    });
    $all('.lock-btn').forEach(function (b) {
      var k = b.getAttribute('data-lock');
      var on = !!state.locks[k];
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '🔒' : '🔓';
      b.closest('.slot').classList.toggle('is-locked', on);
    });
    var seedEl = $('#seed-text');
    seedEl.textContent = state.seed || '아직 조합하지 않았습니다. ‘조합하기’를 눌러 주세요.';
  }

  function roll() {
    var p = pools();
    if (!state.locks.being) state.roll.being = pick(p.beings, state.roll.being);
    if (!state.locks.object) state.roll.object = pick(p.objects, state.roll.object);
    if (!state.locks.taboo) state.roll.taboo = pick(p.taboos, state.roll.taboo);
    if (state.roll.being && state.roll.object && state.roll.taboo) {
      state.seed = compose(state.roll.being, state.roll.object, state.roll.taboo);
      pushHistory(state.seed);
    }
    renderSlots();
  }

  function pushHistory(sentence) {
    state.history = state.history || [];
    state.history.unshift(sentence);
    state.history = state.history.slice(0, 5);
    $('#roll-history').innerHTML = state.history.map(function (s) {
      var first = s.split('\n')[0];
      return '<li>' + esc(first) + '</li>';
    }).join('') || '<li class="dim">기록 없음</li>';
  }

  function copySeed() {
    if (!state.seed) { toast('먼저 조합해 주세요'); return; }
    var text = state.seed;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('시드 문장을 복사했습니다'); },
        function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('시드 문장을 복사했습니다'); }
    catch (e) { toast('복사에 실패했습니다'); }
    document.body.removeChild(ta);
  }

  function saveCombo() {
    if (!state.seed) { toast('먼저 조합해 주세요'); return; }
    state.combos.unshift({
      id: 'combo_' + Date.now(),
      created_at: today(),
      being: { id: state.roll.being.id, name: state.roll.being.name },
      object: { id: state.roll.object.id, name: state.roll.object.name },
      taboo: { item_id: state.roll.taboo.item.id, name: state.roll.taboo.item.name, text: state.roll.taboo.text },
      cost: state.roll.being.creative.cost,
      sentence: state.seed,
      memo: ''
    });
    state.combos = state.combos.slice(0, 100);
    saveCombos();
    refreshAll();
    toast('스크랩북에 조합을 저장했습니다');
  }

  /* ---------------- scrapbook ---------------- */
  function renderScrap() {
    var ids = Object.keys(state.scraps);
    var rows = ids.map(function (id) {
      var it = state.byId[id];
      if (!it) return '';
      var sc = state.scraps[id];
      if (state.folder && sc.folderId !== state.folder) return '';
      var opts = '<option value="">미분류</option>' + state.folders.map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (sc.folderId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>';
      }).join('');
      return '' +
        '<div class="scrap-item" data-id="' + esc(id) + '">' +
          '<div class="scrap-main">' +
            '<div class="scrap-title"><h3>' + esc(it.name) + '</h3><span class="badge cat">' + esc(it.category) + '</span>' +
              (it.region ? '<span class="badge">' + esc(it.region) + '</span>' : '') + '</div>' +
            '<p class="scrap-meta"><span>' + esc(folderName(sc.folderId)) + '</span><span>저장 ' + esc((sc.savedAt || '').slice(0, 10)) + '</span>' +
              '<a href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer">원문</a></p>' +
            '<textarea class="scrap-memo" data-memo="' + esc(id) + '" placeholder="변주 메모">' + esc(sc.memo || '') + '</textarea>' +
          '</div>' +
          '<div class="scrap-side">' +
            '<select data-folder="' + esc(id) + '" aria-label="폴더 지정">' + opts + '</select>' +
            '<button class="mini-btn" data-open="' + esc(id) + '" type="button">상세</button>' +
            '<button class="link-btn" data-unscrap="' + esc(id) + '" type="button">스크랩 해제</button>' +
          '</div>' +
        '</div>';
    }).filter(Boolean).join('');

    var comboHTML = state.combos.map(function (c) {
      return '' +
        '<div class="scrap-item" data-combo="' + esc(c.id) + '">' +
          '<div class="scrap-main">' +
            '<div class="scrap-title"><h3>룰렛 조합</h3><span class="badge">' + esc((c.created_at || '').slice(0, 10)) + '</span></div>' +
            '<p class="scrap-meta"><span>' + esc(c.being.name) + ' × ' + esc(c.object.name) + '</span></p>' +
            '<p style="font-size:.88rem;white-space:pre-line;margin-bottom:8px">' + esc(c.sentence) + '</p>' +
            '<textarea class="scrap-memo" data-combo-memo="' + esc(c.id) + '" placeholder="이 조합으로 어떤 장면을 쓸지">' + esc(c.memo || '') + '</textarea>' +
          '</div>' +
          '<div class="scrap-side">' +
            '<button class="link-btn" data-combo-del="' + esc(c.id) + '" type="button">삭제</button>' +
          '</div>' +
        '</div>';
    }).join('');

    $('#scrap-list').innerHTML = (comboHTML ? '<h3 style="font-size:.9rem;color:var(--muted);margin:4px 0 0">룰렛 조합 메모</h3>' + comboHTML : '') + rows;
    $('#empty-scrap').hidden = !!(rows || comboHTML);
    $('#count-scrap').textContent = scrapCount();
    $('#io-scrap-count').textContent = scrapCount();
    $('#io-folder-count').textContent = state.folders.length;
    $('#io-item-count').textContent = state.items.length;
  }

  /* ---------------- export / import ---------------- */
  function download(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function exportPayload(ids) {
    var folders = state.folders.slice();
    var scraps = ids.map(function (id) {
      var sc = state.scraps[id];
      var it = state.byId[id];
      var snapshot = it ? JSON.parse(JSON.stringify(it)) : null;
      if (snapshot) delete snapshot.search;
      return {
        item_id: id,
        name: it ? it.name : id,
        doc_type: it ? it.doc_type : 'folklore',
        category: it ? it.category : '',
        folder_id: sc.folderId || '',
        folder_name: folderName(sc.folderId),
        memo: sc.memo || '',
        saved_at: sc.savedAt || '',
        updated_at: sc.updatedAt || sc.savedAt || '',
        source: it ? { label: it.source.label, org: it.source.org, url: it.source.url } : null,
        creative: it ? it.creative : null,
        snapshot: snapshot
      };
    });
    return {
      schema: 'k-folk-culture-export-v1',
      app: { name: 'K-Folk Culture', version: APP_VERSION },
      exported_at: today(),
      counts: { items: scraps.length, folders: folders.length, combos: state.combos.length },
      folders: folders,
      combos: state.combos,
      items: scraps
    };
  }

  function doExportScrap() {
    var ids = Object.keys(state.scraps);
    if (!ids.length) { toast('스크랩한 소재가 없습니다'); return; }
    var payload = exportPayload(ids);
    download('k-folk-culture-export-v1.json', payload);
    $('#io-message').className = 'io-message ok';
    $('#io-message').textContent = '스크랩 ' + payload.items.length + '건을 내보냈습니다.';
  }

  function doExportAll() {
    var items = state.items.map(function (it) {
      var copy = JSON.parse(JSON.stringify(it));
      delete copy.search;
      return copy;
    });
    var payload = {
      schema: 'k-folk-culture-db-v1',
      app: { name: 'K-Folk Culture', version: APP_VERSION },
      exported_at: today(),
      counts: { items: items.length },
      folklore: { items: items.filter(function (i) { return i.doc_type === 'folklore'; }) },
      artifacts: { items: items.filter(function (i) { return i.doc_type === 'artifact'; }) }
    };
    download('k-folk-culture-db-v1.json', payload);
    $('#io-message').className = 'io-message ok';
    $('#io-message').textContent = 'DB ' + state.items.length + '건을 내보냈습니다.';
  }

  function importFile(file) {
    var msg = $('#io-message');
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); }
      catch (e) {
        msg.className = 'io-message err';
        msg.textContent = 'JSON을 읽을 수 없습니다.';
        return;
      }
      if (!data || (data.schema !== 'k-folk-culture-export-v1' && data.schema !== 'k-folk-culture-db-v1')) {
        msg.className = 'io-message err';
        msg.textContent = '지원하지 않는 스키마입니다: ' + (data && data.schema ? data.schema : '없음');
        return;
      }
      var addedScraps = 0, addedFolders = 0, addedCombos = 0;
      (data.folders || []).forEach(function (f) {
        if (!f || !f.name) return;
        var found = state.folders.filter(function (x) { return x.name === f.name; })[0];
        if (!found) {
          state.folders.push({ id: 'f_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name: String(f.name).slice(0, 24), created_at: f.created_at || today() });
          addedFolders++;
        }
      });
      (data.items || []).forEach(function (row) {
        var id = row.item_id || (row.id);
        if (!id) return;
        var prev = state.scraps[id];
        if (!prev || (!prev.memo && row.memo)) {
          state.scraps[id] = {
            id: id,
            folderId: '',
            memo: row.memo || '',
            savedAt: row.saved_at || today(),
            updatedAt: today()
          };
          var fid = row.folder_id;
          if (!fid && row.folder_name) {
            var f = state.folders.filter(function (x) { return x.name === row.folder_name; })[0];
            fid = f ? f.id : '';
          }
          state.scraps[id].folderId = fid || '';
          if (!prev) addedScraps++;
        }
      });
      (data.combos || []).forEach(function (c) {
        if (!c || !c.sentence) return;
        if (!state.combos.some(function (x) { return x.id === c.id; })) {
          state.combos.push(c);
          addedCombos++;
        }
      });
      saveScraps(); saveFolders(); saveCombos();
      buildFilters();
      refreshAll();
      msg.className = 'io-message ok';
      msg.textContent = '가져오기 완료 · 스크랩 ' + addedScraps + '건, 폴더 ' + addedFolders + '개, 조합 ' + addedCombos + '건 추가';
    };
    reader.onerror = function () {
      msg.className = 'io-message err';
      msg.textContent = '파일을 읽지 못했습니다.';
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- views & wiring ---------------- */
  function switchView(view) {
    $all('.tab').forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-view') === view); });
    $all('.view').forEach(function (v) { v.classList.toggle('is-active', v.id === 'view-' + view); });
    if (view === 'scrap') renderScrap();
    if (view === 'roulette' && !state.seed) renderSlots();
    var active = $('.tab.is-active');
    if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function refreshAll() {
    renderDB();
    buildFilters();
    renderScrap();
    renderSlots();
  }

  function wire() {
    $all('.tab').forEach(function (t) {
      t.addEventListener('click', function () { switchView(t.getAttribute('data-view')); });
    });

    $('#btn-theme').addEventListener('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('#btn-install').addEventListener('click', function () {
      toast('브라우저 메뉴에서 “앱 설치” 또는 “홈 화면에 추가”를 선택하세요.');
    });

    var searchTimer = null;
    $('#search').addEventListener('input', function (e) {
      var v = normalizeQuery(e.target.value);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { state.q = v; renderDB(); }, 120);
    });

    $('#filter-category').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      buildFilters(); renderDB();
    });
    $('#filter-mood').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mood]');
      if (!b) return;
      state.mood = b.getAttribute('data-mood');
      buildFilters(); renderDB();
    });
    $('#filter-region').addEventListener('change', function (e) { state.region = e.target.value; renderDB(); });
    $('#filter-doctype').addEventListener('change', function (e) { state.docType = e.target.value; renderDB(); });
    $('#filter-scrap').addEventListener('change', function (e) { state.scrapOnly = e.target.checked; renderDB(); });

    $('#btn-reset').addEventListener('click', function () {
      state.q = ''; state.cat = ''; state.mood = ''; state.region = ''; state.docType = ''; state.scrapOnly = false;
      $('#search').value = '';
      buildFilters(); renderDB();
    });

    $('#item-grid').addEventListener('click', function (e) {
      var open = e.target.closest('[data-open]');
      if (open) { openModal(open.getAttribute('data-open')); return; }
      var scrap = e.target.closest('[data-scrap]');
      if (scrap) { toggleScrap(scrap.getAttribute('data-scrap')); return; }
      var card = e.target.closest('.card');
      if (card && !e.target.closest('button')) openModal(card.getAttribute('data-id'));
    });

    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', function (e) {
      if (e.target.getAttribute('data-close')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
    });

    $all('.lock-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-lock');
        state.locks[k] = !state.locks[k];
        renderSlots();
      });
    });
    $('#btn-roll').addEventListener('click', roll);
    $('#btn-roll-copy').addEventListener('click', copySeed);
    $('#btn-roll-save').addEventListener('click', saveCombo);

    $('#btn-add-folder').addEventListener('click', function () {
      var name = $('#new-folder').value.trim();
      if (!name) { toast('폴더 이름을 입력해 주세요'); return; }
      if (state.folders.some(function (f) { return f.name === name; })) { toast('같은 이름의 폴더가 있습니다'); return; }
      state.folders.push({ id: 'f_' + Date.now(), name: name.slice(0, 24), created_at: today() });
      $('#new-folder').value = '';
      saveFolders();
      buildFilters(); renderScrap();
      toast('폴더를 추가했습니다 · ' + name);
    });

    $('#filter-folder').addEventListener('change', function (e) { state.folder = e.target.value; renderScrap(); });

    $('#scrap-list').addEventListener('input', function (e) {
      var memoId = e.target.getAttribute('data-memo');
      if (memoId && state.scraps[memoId]) {
        state.scraps[memoId].memo = e.target.value;
        state.scraps[memoId].updatedAt = today();
        clearTimeout(wire._memoT);
        wire._memoT = setTimeout(saveScraps, 400);
      }
      var comboId = e.target.getAttribute('data-combo-memo');
      if (comboId) {
        var c = state.combos.filter(function (x) { return x.id === comboId; })[0];
        if (c) {
          c.memo = e.target.value;
          clearTimeout(wire._comboT);
          wire._comboT = setTimeout(saveCombos, 400);
        }
      }
    });
    $('#scrap-list').addEventListener('change', function (e) {
      var fid = e.target.getAttribute('data-folder');
      if (fid && state.scraps[fid]) {
        state.scraps[fid].folderId = e.target.value;
        saveScraps();
        renderScrap();
        toast('폴더를 옮겼습니다 · ' + folderName(e.target.value));
      }
    });
    $('#scrap-list').addEventListener('click', function (e) {
      var open = e.target.closest('[data-open]');
      if (open) { openModal(open.getAttribute('data-open')); return; }
      var un = e.target.closest('[data-unscrap]');
      if (un) { toggleScrap(un.getAttribute('data-unscrap')); return; }
      var del = e.target.closest('[data-combo-del]');
      if (del) {
        var cid = del.getAttribute('data-combo-del');
        state.combos = state.combos.filter(function (x) { return x.id !== cid; });
        saveCombos(); renderScrap();
        toast('조합을 삭제했습니다');
      }
    });

    $('#btn-export-scrap').addEventListener('click', doExportScrap);
    $('#btn-export-all').addEventListener('click', doExportAll);
    $('#import-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importFile(f);
      e.target.value = '';
    });
  }

  // 입력값 정규화(제어문자 제거)
  function normalizeQuery(v) {
    return String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 120);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    var run = function () {
      navigator.serviceWorker.register('sw.js').catch(function (err) {
        debug.errors.push('sw: ' + err.message);
      });
    };
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run);
  }

  function boot() {
    loadStored();
    applyTheme(state.theme);
    loadData().then(function () {
      buildFilters();
      wire();
      refreshAll();
      renderSlots();
      debug.ready = true;
      debug.itemCount = state.items.length;
      var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
      $('#btn-install').hidden = !!standalone;
      registerSW();
    }).catch(function (err) {
      debug.errors.push('data: ' + err.message);
      $('#item-grid').innerHTML = '<p class="empty">데이터를 불러오지 못했습니다. <code>data/*.json</code> 경로를 확인하세요.<br />' + esc(err.message) + '</p>';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
