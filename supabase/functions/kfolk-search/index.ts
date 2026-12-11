/**
 * kfolk-search — K-Folk Culture 실시간 소장품 검색 프록시
 *
 * 목적
 *   정적 사이트(GitHub Pages)에서 국립중앙박물관 e뮤지엄 오픈API(약 297만 건)를
 *   직접 호출하면 인증키가 브라우저에 노출되고 CORS도 막힌다. 이 함수가 키를
 *   서버 쪽에만 두고, XML 응답을 앱이 쓰는 JSON으로 정규화해 돌려준다.
 *
 * 보안
 *   · 인증키는 Edge Function 시크릿 DATA_GO_KR_API_KEY 에만 있다. 코드·응답에 절대 싣지 않는다.
 *   · 허용 오리진(공개 사이트·로컬 테스트)만 응답한다.
 *   · 입력 길이·페이지 상한을 두고, 응답은 Supabase 테이블에 TTL로 캐시해
 *     data.go.kr 개발계정 하루 호출 한도(1,000회)를 지킨다.
 *
 * 호출
 *   GET /functions/v1/kfolk-search?q=동검&scope=name&page=1&rows=20
 *   GET /functions/v1/kfolk-search?mode=detail&id=PS0100100100100638500000
 *   GET /functions/v1/kfolk-search?mode=code&parent=PS04
 *   scope: name(명칭, 기본) | cn(한자명) | index(색인어)
 *
 * 이미지
 *   한 행에 imgThumUriS(75×57)·imgThumUriM(200×153)·imgThumUriL(669×515)·imgUri(원본)가 온다.
 *   카드용으로는 L(수십 KB)을 쓰고 원본은 imgUri를 쓴다. S는 너무 작아 카드에서 뭉개진다.
 */

const UPSTREAM = "https://apis.data.go.kr/1371027/openapi";

const ALLOWED_ORIGINS = new Set([
  "https://jjoljjol.github.io",
  "http://localhost:8765",
  "http://127.0.0.1:8765",
  "null", // file:// 로 연 단일 파일 빌드
]);

const TTL_MS: Record<string, number> = {
  list: 6 * 60 * 60 * 1000,
  detail: 24 * 60 * 60 * 1000,
  code: 7 * 24 * 60 * 60 * 1000,
};

const MAX_Q = 40;
const DEFAULT_ROWS = 20;
const MAX_ROWS = 50;
const MAX_PAGE = 100;
const ID_RE = /^[A-Za-z0-9]{8,40}$/;
/* 응답 필드를 바꿀 때 올린다(캐시 키 앞에 붙어 이전 캐시를 비켜 간다) */
const CACHE_VERSION = 2;

/* 동일 아이솔레이트 안에서의 단기 캐시(콜드 스타트 전까지 유효) */
const mem = new Map<string, { at: number; body: unknown }>();
const MEM_MAX = 120;

type Row = Record<string, string>;
type Json = Record<string, unknown>;

/* ------------------------------------------------------------------ helpers */

function cors(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://jjoljjol.github.io";
  return {
    "access-control-allow-origin": allow,
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function send(status: number, body: Json, origin: string | null, maxAge = 300): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors(origin),
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${maxAge}`,
    },
  });
}

function fail(status: number, code: string, message: string, origin: string | null): Response {
  return send(status, { ok: false, code, message }, origin, 60);
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** data.go.kr XML → <data> 블록마다 {key: value} */
function xmlRows(xml: string): Row[] {
  const rows: Row[] = [];
  const blocks = xml.match(/<data>[\s\S]*?<\/data>/g) || [];
  for (const block of blocks) {
    const row: Row = {};
    const itemRe = /<item\s+key="([^"]*)"\s+value="([^"]*)"\s*\/?>/g;
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(block)) !== null) {
      row[decodeEntities(m[1])] = decodeEntities(m[2]);
    }
    if (Object.keys(row).length) rows.push(row);
  }
  return rows;
}

function resultCode(xml: string): { code: string; message: string } {
  const code = /<resultCode>([^<]*)<\/resultCode>/.exec(xml);
  const msg = /<resultMsg>([^<]*)<\/resultMsg>/.exec(xml);
  return { code: code ? code[1].trim() : "", message: msg ? decodeEntities(msg[1].trim()) : "" };
}

function totalCount(xml: string): number {
  const m = /<totalCount>(\d+)<\/totalCount>/.exec(xml);
  return m ? Number(m[1]) : 0;
}

function https(url: string | undefined): string {
  if (!url) return "";
  return url.startsWith("http://") ? "https://" + url.slice(7) : url;
}

function detailUrl(id: string): string {
  return `https://www.emuseum.go.kr/detail?relicId=${encodeURIComponent(id)}`;
}

function clean(s: string | undefined, max = 120): string {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

/* --------------------------------------------------------------- upstream */

async function upstream(op: string, params: Record<string, string>): Promise<string> {
  const key = Deno.env.get("DATA_GO_KR_API_KEY");
  if (!key) throw new Error("DATA_GO_KR_API_KEY is not configured");
  const qs = new URLSearchParams({ serviceKey: key, ...params });
  const res = await fetch(`${UPSTREAM}/${op}?${qs}`, {
    headers: { "user-agent": "k-folk-culture-edge/1.0 (+https://jjoljjol.github.io/K-folk-culture/)" },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`upstream HTTP ${res.status}`);
  const rc = resultCode(text);
  if (rc.code && rc.code !== "0000") {
    throw new Error(`upstream ${rc.code}: ${rc.message || "unknown"}`);
  }
  return text;
}

/* ------------------------------------------------------------------- cache */

function cacheKey(parts: (string | number)[]): string {
  return ["v" + CACHE_VERSION, ...parts].map((p) => String(p)).join("|").toLowerCase();
}

async function cacheGet(key: string, ttl: number): Promise<unknown | null> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.body;

  const url = Deno.env.get("SUPABASE_URL");
  const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !svc) return null;
  try {
    const res = await fetch(
      `${url}/rest/v1/kfolk_search_cache?key=eq.${encodeURIComponent(key)}&select=payload,fetched_at`,
      { headers: { apikey: svc, authorization: `Bearer ${svc}` }, signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { payload: unknown; fetched_at: string }[];
    if (!rows.length) return null;
    const at = Date.parse(rows[0].fetched_at);
    if (!Number.isFinite(at) || Date.now() - at > ttl) return null;
    mem.set(key, { at, body: rows[0].payload });
    return rows[0].payload;
  } catch {
    return null;
  }
}

async function cachePut(key: string, body: unknown): Promise<void> {
  mem.set(key, { at: Date.now(), body });
  if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value as string);

  const url = Deno.env.get("SUPABASE_URL");
  const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !svc) return;
  try {
    await fetch(`${url}/rest/v1/kfolk_search_cache`, {
      method: "POST",
      headers: {
        apikey: svc,
        authorization: `Bearer ${svc}`,
        "content-type": "application/json",
        prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({ key, payload: body, fetched_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    /* 캐시 실패는 응답을 막지 않는다 */
  }
}

/* --------------------------------------------------------------- mapping */

function toListItem(row: Row): Json {
  const id = row["id"] || "";
  const nameKo = row["nameKr"] || row["name"] || "";
  const hanja = row["nameCn"] || (row["name"] && row["name"] !== nameKo ? row["name"] : "");
  return {
    id,
    name: nameKo,
    hanja,
    indexWord: row["indexWord"] || "",
    museum: row["museumName2"] || "",
    branch: row["museumName3"] || "",
    relicNo: row["relicNo"] || "",
    thumb: https(row["imgThumUriL"] || row["imgThumUriM"] || row["imgUri"]),
    image: https(row["imgUri"] || row["imgThumUriL"]),
    url: id ? detailUrl(id) : "",
  };
}

function toDetail(rows: Row[]): Json {
  const meta = rows.find((r) => r["id"] && !r["imgId"]) || rows[0] || {};
  const galleries = rows.filter((r) => r["imgId"]);
  const id = meta["id"] || "";
  const nameKo = meta["nameKr"] || meta["name"] || "";
  const images: string[] = [];
  for (const g of galleries) {
    const u = https(g["imgUri"] || g["imgThumUriL"] || g["imgThumUriM"]);
    if (u && !images.includes(u)) images.push(u);
  }
  const main = https(meta["imgUri"] || meta["imgThumUriL"] || meta["imgThumUriM"]);
  if (main && !images.includes(main)) images.unshift(main);
  return {
    id,
    name: nameKo,
    hanja: meta["nameCn"] || (meta["name"] && meta["name"] !== nameKo ? meta["name"] : ""),
    indexWord: meta["indexWord"] || "",
    museum: meta["museumName2"] || "",
    branch: meta["museumName3"] || "",
    relicNo: meta["relicNo"] || "",
    material: [meta["materialName1"], meta["materialName2"]].filter(Boolean).join(" · "),
    purpose: [meta["purposeName2"], meta["purposeName4"]].filter(Boolean).join(" · "),
    nationality: meta["nationalityName1"] || "",
    period: meta["nationalityName2"] || "",
    size: meta["sizeInfo"] || "",
    sizeRange: meta["sizeRangeName"] || "",
    images,
    thumb: https(meta["imgThumUriS"] || meta["imgThumUriM"]),
    url: id ? detailUrl(id) : "",
  };
}

/* ------------------------------------------------------------------ routes */

async function listRoute(url: URL, origin: string | null): Promise<Response> {
  const q = clean(url.searchParams.get("q") || "", MAX_Q);
  const scope = url.searchParams.get("scope") || "name";
  const page = Math.min(Math.max(Number(url.searchParams.get("page") || "1") || 1, 1), MAX_PAGE);
  const rows = Math.min(Math.max(Number(url.searchParams.get("rows") || DEFAULT_ROWS) || DEFAULT_ROWS, 1), MAX_ROWS);

  if (q.length < 1) return fail(400, "missing_q", "q(검색어)가 필요합니다.", origin);
  const param = scope === "cn" ? "nameCn" : scope === "index" ? "indexWord" : "nameKr";

  const key = cacheKey(["list", param, q, page, rows]);
  const cached = await cacheGet(key, TTL_MS.list);
  if (cached) return send(200, { ...(cached as Json), cached: true }, origin);

  const xml = await upstream("list", { numOfRows: String(rows), pageNo: String(page), [param]: q });
  const body = {
    ok: true,
    mode: "list",
    q,
    scope: scope === "cn" || scope === "index" ? scope : "name",
    page,
    rows,
    total: totalCount(xml),
    maxPage: MAX_PAGE,
    items: xmlRows(xml).map(toListItem).filter((it) => it.id),
    source: "국립중앙박물관 e뮤지엄 소장품 정보 OpenAPI",
    cached: false,
  };
  await cachePut(key, body);
  return send(200, body, origin);
}

async function detailRoute(url: URL, origin: string | null): Promise<Response> {
  const id = clean(url.searchParams.get("id") || "", 40);
  if (!ID_RE.test(id)) return fail(400, "bad_id", "id 형식이 올바르지 않습니다.", origin);

  const key = cacheKey(["detail", id]);
  const cached = await cacheGet(key, TTL_MS.detail);
  if (cached) return send(200, { ...(cached as Json), cached: true }, origin);

  const xml = await upstream("detail", { id });
  const body = {
    ok: true,
    mode: "detail",
    item: toDetail(xmlRows(xml)),
    source: "국립중앙박물관 e뮤지엄 소장품 상세 정보 OpenAPI",
    cached: false,
  };
  await cachePut(key, body);
  return send(200, body, origin);
}

async function codeRoute(url: URL, origin: string | null): Promise<Response> {
  const parent = clean(url.searchParams.get("parent") || "", 8) || "PS";
  const key = cacheKey(["code", parent]);
  const cached = await cacheGet(key, TTL_MS.code);
  if (cached) return send(200, { ...(cached as Json), cached: true }, origin, 3600);

  const xml = await upstream("code", { numOfRows: "50", pageNo: "1", parentCode: parent });
  const body = {
    ok: true,
    mode: "code",
    parent,
    total: totalCount(xml),
    codes: xmlRows(xml).map((r) => ({
      code: r["code"] || "",
      parentCode: r["parentCode"] || "",
      level: r["level"] || "",
      name: r["nameKr"] || r["name"] || "",
    })),
    cached: false,
  };
  await cachePut(key, body);
  return send(200, body, origin, 3600);
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "GET") return fail(405, "method", "GET만 지원합니다.", origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return fail(403, "origin", "허용되지 않은 오리진입니다.", origin);
  }

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") || "list";
  try {
    if (mode === "detail") return await detailRoute(url, origin);
    if (mode === "code") return await codeRoute(url, origin);
    return await listRoute(url, origin);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("kfolk-search", message);
    const quota = /LIMITED_NUMBER_OF_SERVICE_REQUESTS|quota|일일/i.test(message);
    return fail(502, quota ? "upstream_quota" : "upstream_error", message.slice(0, 200), origin);
  }
});
