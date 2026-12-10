/* K-Folk Culture — 한국 민속·판타지 소재 DB
   정적 단일 페이지 앱. 서버 없이 동작하며 스크랩·메모는 localStorage에만 저장합니다. */
(function () {
  'use strict';

  var APP_VERSION = '1.1.0';
  var LS = {
    theme: 'kfc.theme',
    lang: 'kfc.lang',
    scraps: 'kfc.scraps.v1',
    folders: 'kfc.folders.v1',
    combos: 'kfc.combos.v1'
  };
  var CATEGORY_ORDER = ['신앙', '의례', '요괴·전승', '유물·매개체', '금기·세시'];
  var MOODS = ['어두움', '신성', '기괴', '주술', '생멸'];
  var REGION_ORDER = ['전국', '서울', '경기', '강원', '충청', '전라', '경상', '제주'];

  /* 실시간 소장품 검색 — Supabase Edge Function 프록시(supabase/functions/kfolk-search).
     data.go.kr 인증키는 이 함수의 시크릿에만 있고 브라우저로 내려오지 않는다.
     테스트/대체 배포용으로 ?live=<url> 또는 localStorage(kfc.live.endpoint)로 바꿀 수 있다. */
  var LIVE = {
    endpoint: 'https://gikurqhcebsmsfzponlp.supabase.co/functions/v1/kfolk-search',
    q: '',
    scope: 'name',
    page: 0,
    pages: 0,
    total: 0,
    rows: 20,
    items: [],
    loading: false
  };
  (function () {
    var m = /[?&]live=([^&]+)/.exec(location.search);
    if (m) {
      try { LIVE.endpoint = decodeURIComponent(m[1]); } catch (e) { /* noop */ }
    } else {
      var saved = store('kfc.live.endpoint');
      if (saved) LIVE.endpoint = saved;
    }
  })();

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
    lang: 'ko',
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

  /* i18n helpers (assets/js/i18n.js 가 먼저 로드된다) */
  function t(key, vars) { return window.I18N.t(key, vars); }
  function g(kind, ko) { return window.I18N.gloss(kind, ko); }
  /* 소재 표시명: EN 모드에서는 한국어 이름 + 로마자 표기, KO 모드에서는 이름만.
     이름은 절대 번역하지 않는다 (산신 (Sanshin) 규칙). */
  function dispName(it) {
    if (!it) return '';
    var r = window.I18N.roman(it.id);
    return (state.lang === 'en' && r) ? it.name + ' (' + r + ')' : it.name;
  }
  /* 폴더 표시명: '미분류'만 언어에 따라 표시를 바꾸고, 실제 폴더명은 그대로 둔다.
     내보내기/가져오기(데이터)는 folderName()의 한국어 값을 쓴다. */
  function dispFolderName(fid) {
    var n = folderName(fid);
    return (state.lang === 'en' && n === '미분류') ? t('folder.uncategorized') : n;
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
      it.roman = window.I18N.roman(it.id) || '';
      it.search = [
        it.name, it.roman, it.hanja, it.aliases.join(' '), it.summary, it.place, it.region,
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
    state.lang = store(LS.lang) || 'ko';
    if (state.lang !== 'ko' && state.lang !== 'en') state.lang = 'ko';
    state.scraps = store(LS.scraps) || Object.create(null);
    state.folders = store(LS.folders) || [];
    state.combos = store(LS.combos) || [];
  }
  function saveScraps() { store(LS.scraps, state.scraps); }
  function saveFolders() { store(LS.folders, state.folders); }
  function saveCombos() { store(LS.combos, state.combos); }

  function scrapOf(id) { return state.scraps[id] || null; }
  function scrapCount() { return Object.keys(state.scraps).length; }

  /* id로 소재를 찾는다. 실시간 소장품처럼 데이터 파일에 없는 항목은
     스크랩에 함께 저장한 snapshot으로 복원한다. */
  function itemOf(id) {
    if (state.byId[id]) return state.byId[id];
    var sc = state.scraps[id];
    return (sc && sc.snapshot) ? sc.snapshot : null;
  }

  function snapshotItem(it) {
    var copy = JSON.parse(JSON.stringify(it));
    delete copy.search;
    return copy;
  }

  function toggleScrap(id) {
    var item = itemOf(id);
    if (!item) return;
    if (state.scraps[id]) {
      delete state.scraps[id];
      toast(t('toast.scrapRemoved', { name: dispName(item) }));
    } else {
      state.scraps[id] = {
        id: id, folderId: '', memo: '', savedAt: today(),
        snapshot: item.live ? snapshotItem(item) : null
      };
      toast(t('toast.scrapAdded', { name: dispName(item) }));
    }
    saveScraps();
    refreshAll();
  }

  function folderName(fid) {
    if (!fid) return '미분류';
    var f = state.folders.filter(function (x) { return x.id === fid; })[0];
    return f ? f.name : '미분류';
  }

  /* ---------------- theme & language ---------------- */
  function applyTheme(t) {
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    var btn = $('#btn-theme');
    if (btn) btn.setAttribute('aria-label', t === 'dark' ? window.I18N.t('theme.toLight') : window.I18N.t('theme.toDark'));
    store(LS.theme, t);
  }

  /* 언어 전환: 정적 DOM 교체 + 동적 뷰 다시 렌더. KO 기본, 선택은 kfc.lang에 저장. */
  function applyLang(lang, render) {
    state.lang = (lang === 'en') ? 'en' : 'ko';
    window.I18N.lang = state.lang;
    store(LS.lang, state.lang);
    window.I18N.applyStatic(state.lang);
    var btn = $('#btn-lang');
    if (btn) btn.setAttribute('aria-label', state.lang === 'ko' ? window.I18N.t('lang.toEn') : window.I18N.t('lang.toKo'));
    var themeBtn = $('#btn-theme');
    if (themeBtn) themeBtn.setAttribute('aria-label', state.theme === 'dark' ? window.I18N.t('theme.toLight') : window.I18N.t('theme.toDark'));
    if (render !== false) refreshAll();
  }

  /* ---------------- filters / render DB ---------------- */
  function buildFilters() {
    var catBox = $('#filter-category');
    catBox.innerHTML = [{ v: '', label: t('filter.all') }].concat(CATEGORY_ORDER.map(function (c) { return { v: c, label: c }; }))
      .map(function (o) {
        return '<button class="chip' + (state.cat === o.v ? ' is-active' : '') + '" data-cat="' + esc(o.v) + '" type="button">' + esc(g('category', o.label)) + '</button>';
      }).join('');

    var moodBox = $('#filter-mood');
    moodBox.innerHTML = [{ v: '', label: t('filter.all') }].concat(MOODS.map(function (m) { return { v: m, label: m }; }))
      .map(function (o) {
        return '<button class="chip' + (state.mood === o.v ? ' is-active' : '') + '" data-mood="' + esc(o.v) + '" type="button">' + esc(g('mood', o.label)) + '</button>';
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
    sel.innerHTML = '<option value="">' + esc(t('filter.allRegions')) + '</option>' + regions.map(function (r) {
      return '<option value="' + esc(r) + '"' + (state.region === r ? ' selected' : '') + '>' + esc(g('region', r)) + '</option>';
    }).join('');

    $('#filter-doctype').value = state.docType;
    $('#filter-scrap').checked = state.scrapOnly;

    var folderSel = $('#filter-folder');
    folderSel.innerHTML = '<option value="">' + esc(t('scrap.allFolders')) + '</option>' + state.folders.map(function (f) {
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
            '<span class="badge cat">' + esc(g('category', it.category)) + '</span>' +
            '<span class="badge doc">' + esc(t(it.doc_type === 'artifact' ? 'doctype.artifact' : 'doctype.folklore')) + '</span>' +
            (it.region ? '<span class="badge">' + esc(g('region', it.region)) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<h3 class="card-name">' + esc(dispName(it)) + (it.hanja && it.hanja !== '—' ? '<small>' + esc(it.hanja) + '</small>' : '') + '</h3>' +
        (it.aliases.length ? '<p class="card-aliases">' + esc(it.aliases.slice(0, 3).join(' · ')) + '</p>' : '') +
        '<p class="card-summary">' + esc(it.summary) + '</p>' +
        (hook ? '<div class="card-hook"><b>' + esc(t('card.hookLabel')) + '</b>' + esc(hook) + '</div>' : '') +
        '<div class="card-foot">' +
          '<div class="card-actions">' +
            '<button class="mini-btn" data-open="' + esc(it.id) + '" type="button">' + esc(t('card.details')) + '</button>' +
            '<button class="mini-btn' + (saved ? ' on' : '') + '" data-scrap="' + esc(it.id) + '" type="button" aria-pressed="' + saved + '">' + esc(saved ? t('card.scrapped') : t('card.scrap')) + '</button>' +
          '</div>' +
          '<span class="dim" style="font-size:.72rem">' + esc(it.source && it.source.org ? it.source.org : '') + '</span>' +
        '</div>' +
      '</article>';
  }

  function renderDB() {
    var list = currentList();
    $('#item-grid').innerHTML = list.map(cardHTML).join('');
    $('#result-count').textContent = list.length;
    $('#result-filtered').textContent = list.length === state.items.length ? '' : t('db.filtered', { n: state.items.length });
    $('#empty-db').hidden = list.length !== 0;
    $('#count-db').textContent = state.items.length;
  }

  /* ---------------- modal ---------------- */
  function openModal(id) {
    var it = itemOf(id);
    if (!it) return;
    var sc = scrapOf(id);
    var folders = state.folders.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (sc && sc.folderId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');

    $('#modal-kicker').textContent = [g('category', it.category), it.sub, g('region', it.region), it.era].filter(Boolean).join(' · ');
    $('#modal-title').textContent = dispName(it) + (it.hanja && it.hanja !== '—' ? ' (' + it.hanja + ')' : '');
    $('#modal-body').innerHTML = '' +
      '<div class="block block-fact">' +
        '<div class="block-head"><h3>' + esc(t('modal.factTitle')) + '</h3><span class="legend-fact">' + esc(t('modal.factBadge')) + '</span></div>' +
        (it.live && it.images && it.images.length ? '<div class="live-images">' + it.images.slice(0, 4).map(function (src) {
          return '<a href="' + esc(src) + '" target="_blank" rel="noopener noreferrer"><img src="' + esc(src) + '" alt="' + esc(t('live.imageAlt', { name: dispName(it) })) + '" loading="lazy" /></a>';
        }).join('') + '</div>' : '') +
        '<p style="font-size:.95rem">' + esc(it.summary) + '</p>' +
        (it.facts.length ? '<ul class="fact-list">' + it.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '') +
        '<p class="src-line">' + esc(t('modal.source')) + ' ' + esc(it.source.label) + ' / ' + esc(it.source.entry) + '<br />' +
          '<a href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.source.url) + '</a>' +
          (it.source.verified ? '<br />' + esc(t('modal.verified')) + ' ' + esc(it.source.verified) : '') + '</p>' +
      '</div>' +
      '<div class="block block-creative">' +
        '<div class="block-head"><h3>' + esc(t('modal.creativeTitle')) + '</h3><span class="legend-creative">' + esc(t('modal.creativeBadge')) + '</span></div>' +
        '<ul class="hook-list">' + it.creative.hooks.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' +
        '<dl class="kv">' +
          '<dt>' + esc(t('modal.taboo')) + '</dt><dd>' + esc(it.creative.taboo) + '</dd>' +
          '<dt>' + esc(t('modal.cost')) + '</dt><dd>' + esc(it.creative.cost) + '</dd>' +
          '<dt>' + esc(t('modal.keywords')) + '</dt><dd>' + esc(it.creative.keywords.join(' · ')) + '</dd>' +
        '</dl>' +
        (it.tags.length ? '<div class="tag-row" style="margin-top:10px">' + it.tags.map(function (t2) { return '<span class="badge">#' + esc(t2) + '</span>'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div>' +
        '<div class="block-head"><h3>' + esc(t('modal.memoTitle')) + '</h3><span class="dim" style="font-size:.78rem">' + esc(t('modal.memoNote')) + '</span></div>' +
        '<textarea class="modal-memo" id="modal-memo" placeholder="' + esc(t('modal.memoPh')) + '">' + esc(sc ? sc.memo : '') + '</textarea>' +
        '<div class="modal-actions" style="margin-top:10px">' +
          '<select id="modal-folder" aria-label="' + esc(t('modal.folderAria')) + '"' + (state.folders.length ? '' : ' disabled') + '>' +
            '<option value="">' + esc(t('folder.uncategorized')) + '</option>' + folders +
          '</select>' +
          '<button class="primary-btn" id="modal-save" type="button">' + esc(t('modal.save')) + '</button>' +
          '<button class="ghost-btn" id="modal-unsave" type="button"' + (sc ? '' : ' hidden') + '>' + esc(t('modal.unsave')) + '</button>' +
          '<a class="ghost-btn" href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none">' + esc(t('modal.openSource')) + '</a>' +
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
      if (it.live) rec.snapshot = snapshotItem(it);
      state.scraps[id] = rec;
      saveScraps();
      refreshAll();
      toast(t('toast.saved', { name: dispName(it) }));
      closeModal();
    });
    var un = $('#modal-unsave');
    if (un) un.addEventListener('click', function () {
      delete state.scraps[id];
      saveScraps();
      refreshAll();
      closeModal();
      toast(t('toast.unsaved'));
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
    if (state.lang === 'en') {
      return window.I18N.seedEn(tmpl, {
        being: dispName(being),
        object: dispName(object),
        place: place === '이 땅' ? 'this land' : place,
        taboo: taboo.text,
        cost: tmpl === 1 ? object.creative.cost : being.creative.cost
      });
    }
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
        metaEl.textContent = t('roulette.tabooMeta') + ' ' + dispName(val.item) + ' (' + g('category', val.item.category) + ')';
      } else {
        nameEl.textContent = dispName(val);
        metaEl.textContent = [g('category', val.category), g('region', val.region), val.era].filter(Boolean).join(' · ');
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
    seedEl.textContent = state.seed || t('roulette.seedPlaceholder');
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
    }).join('') || '<li class="dim">' + esc(t('roulette.historyEmpty')) + '</li>';
  }

  function copySeed() {
    if (!state.seed) { toast(t('toast.rollFirst')); return; }
    var text = state.seed;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(t('toast.copyOk')); },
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
    try { document.execCommand('copy'); toast(t('toast.copyOk')); }
    catch (e) { toast(t('toast.copyFail')); }
    document.body.removeChild(ta);
  }

  function saveCombo() {
    if (!state.seed) { toast(t('toast.rollFirst')); return; }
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
    toast(t('toast.comboSaved'));
  }

  /* ---------------- scrapbook ---------------- */
  function renderScrap() {
    var ids = Object.keys(state.scraps);
    var rows = ids.map(function (id) {
      var it = itemOf(id);
      if (!it) return '';
      var sc = state.scraps[id];
      if (state.folder && sc.folderId !== state.folder) return '';
      var opts = '<option value="">' + esc(t('folder.uncategorized')) + '</option>' + state.folders.map(function (f) {
        return '<option value="' + esc(f.id) + '"' + (sc.folderId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>';
      }).join('');
      return '' +
        '<div class="scrap-item" data-id="' + esc(id) + '">' +
          '<div class="scrap-main">' +
            '<div class="scrap-title"><h3>' + esc(dispName(it)) + '</h3><span class="badge cat">' + esc(g('category', it.category)) + '</span>' +
              (it.region ? '<span class="badge">' + esc(g('region', it.region)) + '</span>' : '') + '</div>' +
            '<p class="scrap-meta"><span>' + esc(dispFolderName(sc.folderId)) + '</span><span>' + esc(t('scrap.saved', { date: (sc.savedAt || '').slice(0, 10) })) + '</span>' +
              '<a href="' + esc(it.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('scrap.sourceLink')) + '</a></p>' +
            '<textarea class="scrap-memo" data-memo="' + esc(id) + '" placeholder="' + esc(t('scrap.memoPh')) + '">' + esc(sc.memo || '') + '</textarea>' +
          '</div>' +
          '<div class="scrap-side">' +
            '<select data-folder="' + esc(id) + '" aria-label="' + esc(t('scrap.folderAssignAria')) + '">' + opts + '</select>' +
            '<button class="mini-btn" data-open="' + esc(id) + '" type="button">' + esc(t('scrap.details')) + '</button>' +
            '<button class="link-btn" data-unscrap="' + esc(id) + '" type="button">' + esc(t('scrap.unsave')) + '</button>' +
          '</div>' +
        '</div>';
    }).filter(Boolean).join('');

    var comboHTML = state.combos.map(function (c) {
      return '' +
        '<div class="scrap-item" data-combo="' + esc(c.id) + '">' +
          '<div class="scrap-main">' +
            '<div class="scrap-title"><h3>' + esc(t('scrap.comboTitle')) + '</h3><span class="badge">' + esc((c.created_at || '').slice(0, 10)) + '</span></div>' +
            '<p class="scrap-meta"><span>' + esc(dispName(c.being)) + ' × ' + esc(dispName(c.object)) + '</span></p>' +
            '<p style="font-size:.88rem;white-space:pre-line;margin-bottom:8px">' + esc(c.sentence) + '</p>' +
            '<textarea class="scrap-memo" data-combo-memo="' + esc(c.id) + '" placeholder="' + esc(t('scrap.comboMemoPh')) + '">' + esc(c.memo || '') + '</textarea>' +
          '</div>' +
          '<div class="scrap-side">' +
            '<button class="link-btn" data-combo-del="' + esc(c.id) + '" type="button">' + esc(t('scrap.delete')) + '</button>' +
          '</div>' +
        '</div>';
    }).join('');

    $('#scrap-list').innerHTML = (comboHTML ? '<h3 style="font-size:.9rem;color:var(--muted);margin:4px 0 0">' + esc(t('scrap.comboHeading')) + '</h3>' + comboHTML : '') + rows;
    $('#empty-scrap').hidden = !!(rows || comboHTML);
    $('#count-scrap').textContent = scrapCount();
    $('#io-scrap-count').textContent = scrapCount();
    $('#io-folder-count').textContent = state.folders.length;
    $('#io-item-count').textContent = state.items.length;
  }

  /* ---------------- live museum search (Supabase Edge Function) ---------------- */
  function liveStatus(msg) {
    var el = $('#live-status');
    if (el) el.textContent = msg || '';
  }

  /* API 응답(평평한 key/value)을 앱 소재 스키마로 변환한다.
     사실(facts)은 상세 조회에서 채우고, 창작 변주는 비워 둔다(직접 채울 자리). */
  function liveItem(row) {
    var museum = [row.museum, row.branch].filter(Boolean).join(' · ');
    return {
      id: 'emu-' + row.id,
      relicId: row.id,
      doc_type: 'artifact',
      name: row.name || t('live.untitled'),
      hanja: row.hanja || '—',
      aliases: [],
      category: '유물·매개체',
      sub: museum || t('live.museumFallback'),
      region: '전국',
      place: '',
      era: '',
      slots: ['object'],
      moods: ['신성'],
      summary: [museum, row.indexWord].filter(Boolean).join(' · '),
      facts: [],
      source: {
        label: t('live.sourceLabel'),
        org: '국립중앙박물관',
        entry: row.name || '',
        url: row.url || '',
        verified: today().slice(0, 10)
      },
      creative: { hooks: [t('live.hookPlaceholder')], taboo: '', cost: '', keywords: [] },
      tags: ['실시간'],
      imported: true,
      live: true,
      thumb: row.thumb || '',
      images: row.image ? [row.image] : []
    };
  }

  function liveCardHTML(it) {
    var saved = !!state.scraps[it.id];
    return '' +
      '<article class="card live-card' + (saved ? ' is-scrapped' : '') + '" data-id="' + esc(it.id) + '">' +
        (it.thumb ? '<button class="live-thumb" data-live-open="' + esc(it.id) + '" type="button" aria-label="' + esc(it.name) + '"><img src="' + esc(it.thumb) + '" alt="" loading="lazy" /></button>' : '') +
        '<div class="card-top"><div class="card-badges">' +
          '<span class="badge cat">' + esc(g('category', it.category)) + '</span>' +
          (it.sub ? '<span class="badge">' + esc(it.sub) + '</span>' : '') +
        '</div></div>' +
        '<h3 class="card-name">' + esc(dispName(it)) + (it.hanja && it.hanja !== '—' ? '<small>' + esc(it.hanja) + '</small>' : '') + '</h3>' +
        '<p class="card-summary">' + esc(it.summary) + '</p>' +
        '<div class="card-foot">' +
          '<div class="card-actions">' +
            '<button class="mini-btn" data-live-open="' + esc(it.id) + '" type="button">' + esc(t('card.details')) + '</button>' +
            '<button class="mini-btn' + (saved ? ' on' : '') + '" data-live-scrap="' + esc(it.id) + '" type="button" aria-pressed="' + saved + '">' + esc(saved ? t('card.scrapped') : t('card.scrap')) + '</button>' +
          '</div>' +
          (it.relicId ? '<span class="dim" style="font-size:.72rem">' + esc(it.relicId) + '</span>' : '') +
        '</div>' +
      '</article>';
  }

  function renderLive() {
    $('#live-grid').innerHTML = LIVE.items.map(liveCardHTML).join('');
    $('#live-count').textContent = LIVE.total ? String(LIVE.total) : String(LIVE.items.length);
    $('#live-empty').hidden = LIVE.items.length !== 0;
    var maxPage = Math.min(LIVE.pages || 1, 100);
    $('#live-more').hidden = !LIVE.items.length || LIVE.page >= maxPage;
    liveStatus(LIVE.total ? t('live.pageInfo', { page: LIVE.page, pages: maxPage }) : '');
  }

  function liveSearch(reset) {
    if (!LIVE.endpoint) { liveStatus(t('live.noEndpoint')); return; }
    var q = normalizeQuery($('#live-search').value).trim();
    LIVE.scope = $('#live-scope').value;
    if (reset) {
      LIVE.q = q;
      LIVE.page = 0;
      LIVE.items = [];
      LIVE.total = 0;
      LIVE.pages = 0;
      $('#live-grid').innerHTML = '';
    }
    if (!LIVE.q) {
      LIVE.items = [];
      renderLive();
      liveStatus('');
      return;
    }
    if (LIVE.loading) return;
    LIVE.loading = true;
    $('#live-go').disabled = true;
    liveStatus(t('live.loading'));
    var page = LIVE.page + 1;
    var url = LIVE.endpoint +
      '?q=' + encodeURIComponent(LIVE.q) +
      '&scope=' + encodeURIComponent(LIVE.scope) +
      '&page=' + page + '&rows=' + LIVE.rows;
    fetch(url, { cache: 'no-store' })
      .then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
      .then(function (r) {
        if (!r.body || r.body.ok !== true) {
          throw new Error((r.body && r.body.message) || ('HTTP ' + (r.ok ? '200' : 'error')));
        }
        LIVE.page = page;
        LIVE.total = r.body.total || 0;
        LIVE.pages = Math.max(1, Math.ceil(LIVE.total / LIVE.rows));
        var rows = (r.body.items || []).map(function (row) {
          var it = liveItem(row);
          state.byId[it.id] = it;
          return it;
        });
        LIVE.items = (page === 1 ? [] : LIVE.items).concat(rows);
        renderLive();
      })
      .catch(function (err) {
        debug.errors.push('live: ' + err.message);
        liveStatus(t('live.fail', { msg: String(err.message).slice(0, 120) }));
      })
      .then(function () {
        LIVE.loading = false;
        $('#live-go').disabled = false;
      });
  }

  /* 상세는 /detail 로 한 번 더 받아 재질·용도·시대·크기와 이미지 목록을 채운다. */
  function openLive(id) {
    var it = itemOf(id);
    if (!it) return;
    if (it.live && it.relicId && !it.detailLoaded) {
      liveStatus(t('live.loadingDetail'));
      fetch(LIVE.endpoint + '?mode=detail&id=' + encodeURIComponent(it.relicId), { cache: 'no-store' })
        .then(function (res) { return res.json(); })
        .then(function (body) {
          if (body && body.ok === true && body.item) {
            var d = body.item;
            it.facts = [
              d.material ? t('live.fieldMaterial') + ' · ' + d.material : '',
              d.purpose ? t('live.fieldPurpose') + ' · ' + d.purpose : '',
              d.nationality ? t('live.fieldNationality') + ' · ' + d.nationality : '',
              d.period ? t('live.fieldPeriod') + ' · ' + d.period : '',
              (d.size || d.sizeRange) ? t('live.fieldSize') + ' · ' + (d.size || d.sizeRange) : ''
            ].filter(Boolean);
            if (d.images && d.images.length) it.images = d.images;
            it.era = d.period || '';
            it.detailLoaded = true;
            if (state.scraps[id]) { state.scraps[id].snapshot = snapshotItem(it); saveScraps(); }
          }
        })
        .catch(function (err) { debug.errors.push('live-detail: ' + err.message); })
        .then(function () { liveStatus(''); openModal(id); });
      return;
    }
    openModal(id);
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
      var it = itemOf(id);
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
    if (!ids.length) { toast(t('toast.noScraps')); return; }
    var payload = exportPayload(ids);
    download('k-folk-culture-export-v1.json', payload);
    $('#io-message').className = 'io-message ok';
    $('#io-message').textContent = t('io.exportScrapOk', { n: payload.items.length });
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
    $('#io-message').textContent = t('io.exportDbOk', { n: state.items.length });
  }

  function importFile(file) {
    var msg = $('#io-message');
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); }
      catch (e) {
        msg.className = 'io-message err';
        msg.textContent = t('io.jsonParseFail');
        return;
      }
      if (!data || (data.schema !== 'k-folk-culture-export-v1' && data.schema !== 'k-folk-culture-db-v1')) {
        msg.className = 'io-message err';
        msg.textContent = t('io.unsupportedSchema', { schema: (data && data.schema) ? data.schema : t('io.none') });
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
      msg.textContent = t('io.importDone', { scraps: addedScraps, folders: addedFolders, combos: addedCombos });
    };
    reader.onerror = function () {
      msg.className = 'io-message err';
      msg.textContent = t('io.fileReadFail');
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------------- views & wiring ---------------- */
  function switchView(view) {
    $all('.tab').forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-view') === view); });
    $all('.view').forEach(function (v) { v.classList.toggle('is-active', v.id === 'view-' + view); });
    if (view === 'scrap') renderScrap();
    if (view === 'live' && !LIVE.items.length) $('#live-search').focus();
    if (view === 'roulette' && !state.seed) renderSlots();
    var active = $('.tab.is-active');
    if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function refreshAll() {
    renderDB();
    buildFilters();
    renderScrap();
    renderSlots();
    if (LIVE.items.length) renderLive();
  }

  function wire() {
    $all('.tab').forEach(function (t) {
      t.addEventListener('click', function () { switchView(t.getAttribute('data-view')); });
    });

    $('#btn-theme').addEventListener('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('#btn-lang').addEventListener('click', function () {
      applyLang(state.lang === 'ko' ? 'en' : 'ko');
    });

    $('#btn-install').addEventListener('click', function () {
      toast(t('toast.installHint'));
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
      if (!name) { toast(t('toast.folderEmpty')); return; }
      if (state.folders.some(function (f) { return f.name === name; })) { toast(t('toast.folderDup')); return; }
      state.folders.push({ id: 'f_' + Date.now(), name: name.slice(0, 24), created_at: today() });
      $('#new-folder').value = '';
      saveFolders();
      buildFilters(); renderScrap();
      toast(t('toast.folderAdded', { name: name }));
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
        toast(t('toast.folderMoved', { name: dispFolderName(e.target.value) }));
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
        toast(t('toast.comboDeleted'));
      }
    });

    $('#btn-export-scrap').addEventListener('click', doExportScrap);
    $('#btn-export-all').addEventListener('click', doExportAll);

    /* 실시간 소장품 검색 */
    $('#live-go').addEventListener('click', function () { liveSearch(true); });
    $('#live-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); liveSearch(true); }
    });
    $('#live-scope').addEventListener('change', function () {
      if (LIVE.q) liveSearch(true);
    });
    $('#live-more').addEventListener('click', function () { liveSearch(false); });
    $('#live-grid').addEventListener('click', function (e) {
      var open = e.target.closest('[data-live-open]');
      if (open) { openLive(open.getAttribute('data-live-open')); return; }
      var scrap = e.target.closest('[data-live-scrap]');
      if (scrap) { toggleScrap(scrap.getAttribute('data-live-scrap')); return; }
      var card = e.target.closest('.live-card');
      if (card && !e.target.closest('button')) openLive(card.getAttribute('data-id'));
    });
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
    applyLang(state.lang, false);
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
      $('#item-grid').innerHTML = '<p class="empty">' + t('error.dataLoad') + '<br />' + esc(err.message) + '</p>';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
