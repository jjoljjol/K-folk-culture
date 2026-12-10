-- kfolk-search 응답 캐시 (data.go.kr 개발계정 일일 호출 한도 보호)
-- Edge Function supabase/functions/kfolk-search 이 service_role 로만 읽고 쓴다.
-- RLS를 켜고 정책을 두지 않으므로 anon/authenticated 는 접근할 수 없다.

create table if not exists public.kfolk_search_cache (
  key         text primary key,
  payload     jsonb not null,
  fetched_at  timestamptz not null default now()
);

comment on table public.kfolk_search_cache is
  'K-Folk Culture 실시간 소장품 검색 프록시 응답 캐시 (kfolk-search Edge Function 전용)';

create index if not exists kfolk_search_cache_fetched_at_idx
  on public.kfolk_search_cache (fetched_at);

alter table public.kfolk_search_cache enable row level security;

revoke all on public.kfolk_search_cache from anon, authenticated;
grant select, insert, update, delete on public.kfolk_search_cache to service_role;
