-- Giáo trình 5 cấp độ, duyệt nội dung, phiên tập và quyền thành viên.
-- Chạy sau schema.sql. Chạy lại nhiều lần không mất dữ liệu. Kiểm tra: npm run test:academy
-- Nội dung KHÔNG nằm trong kho mã công khai này: quản trị viên nạp file ở Tài khoản > Duyệt giáo trình.
create schema if not exists private;

-- members_only bật thì người chưa là thành viên chỉ đọc được các mục trong free_ids và mẹo hôm nay.
-- free_levels là cách mở theo cấp độ của bản trước, không còn dùng, giữ cột để không đổi bảng đang có
create table if not exists private.academy_flags (
  one boolean primary key default true check (one),
  members_only boolean not null default false,
  free_levels text[] not null default '{newbie}'
);
-- 3 bài mẫu mỗi cấp và 1 bài tập mỗi nhóm kỹ năng, quản trị viên đổi được ở trang duyệt từng mục (admin_item_free)
alter table private.academy_flags add column if not exists free_ids text[] not null default '{B100-01,B100-02,B100-03,B90-01,B90-02,B90-03,B80-01,B80-02,B80-03,E01,E02,E03,DR-B100-01-01,DR-B100-02-01,DR-B100-03-01,DR-B100-08-01,DR-B100-09-01,DR-B100-10-01,DR-B100-11-01,DR-B80-05-01}';
insert into private.academy_flags default values on conflict do nothing;

create table if not exists private.academy_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  granted_by uuid,
  updated_at timestamptz not null default now()
);

-- Mỗi lần sửa là một bản mới, bản cũ giữ nguyên
create table if not exists private.content_revisions (
  id text not null check (id ~ '^[A-Z0-9-]{3,20}$'),
  version int not null,
  type text not null check (type in ('session', 'workshop', 'mechanism', 'expert', 'diagnostic', 'tip', 'case', 'drill')),
  levels text[] not null default '{}' check (levels <@ array['newbie', 'b100', 'b90', 'b80', 'expert']),
  skill text not null,
  clubs text[] not null default '{}',
  title text not null check (length(title) between 2 and 300),
  summary text not null default '',
  parent text,
  rel text[] not null default '{}',
  -- Phần Claude soạn thêm, không có trong giáo trình gốc
  suggested text[] not null default '{}',
  body jsonb not null,
  -- Hai cột cùng độ dài: chữ gốc để trích, chữ bỏ dấu để tìm
  words text not null default '',
  plain text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (id, version)
);
-- live: bản học viên đang thấy. null là chưa duyệt hoặc đã gỡ
create table if not exists private.content_items (
  id text primary key,
  ord int not null,
  head int not null,
  live int,
  foreign key (id, head) references private.content_revisions (id, version),
  foreign key (id, live) references private.content_revisions (id, version)
);
create table if not exists private.content_log (
  n bigint generated always as identity primary key,
  id text not null,
  version int not null,
  action text not null check (action in ('approve', 'withdraw')),
  by_id uuid,
  reason text not null default '',
  at timestamptz not null default now()
);

create table if not exists private.practice_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  drill text not null,
  version int not null,
  status text not null check (status in ('in_progress', 'completed', 'abandoned')),
  data jsonb not null check (pg_column_size(data) < 30000),
  result jsonb,
  rev int not null default 1,
  started_at timestamptz not null,
  updated_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (drill, version) references private.content_revisions (id, version)
);
create index if not exists practice_sessions_user on private.practice_sessions (user_id, started_at desc);

do $$
declare t text;
begin
  foreach t in array array['academy_flags', 'academy_members', 'content_revisions', 'content_items', 'content_log', 'practice_sessions'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated', t);
  end loop;
end $$;

create or replace function private.aca_fail(p_code text) returns void
language plpgsql set search_path = '' as $$ begin raise exception '%', p_code; end $$;

create or replace function private.aca_me() returns uuid
language plpgsql stable set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then perform private.aca_fail('SIGN_IN'); end if;
  return me;
end $$;
create or replace function private.aca_admin() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if not coalesce(public.is_admin(), false) then perform private.aca_fail('ADMIN'); end if;
  return (select auth.uid());
end $$;

/* Bỏ dấu để tìm "tap putt" ra "tập putt". Giữ đúng số ký tự để cắt được đoạn trích */
create or replace function private.plain(p text) returns text
language sql immutable set search_path = '' as $$
  select replace(lower(regexp_replace(normalize(replace(p, 'Đ', 'đ'), NFD), '[\u0300-\u036F]', '', 'g')), 'đ', 'd') $$;

create or replace function private.aca_member(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.academy_members where user_id = p_user and expires_at > now()) $$;
/* Xem được toàn bộ giáo trình: chưa bật giới hạn, thành viên còn hạn hoặc quản trị viên */
create or replace function private.aca_full(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select not f.members_only or private.aca_member(p_user) or coalesce(public.is_admin(), false) from private.academy_flags f $$;
/* Mẹo hôm nay: lần lượt từng tip cấp Newbie đã duyệt, đổi lúc 0 giờ Việt Nam */
create or replace function private.aca_daily() returns text
language sql stable set search_path = '' as $$
  select t.id from (select i.id, row_number() over (order by i.ord, i.id) - 1 as n, count(*) over () as c
    from private.content_items i join private.content_revisions r on r.id = i.id and r.version = i.live where r.type = 'tip' and 'newbie' = any(r.levels)) t
  where t.n = ((now() at time zone 'Asia/Ho_Chi_Minh')::date - date '2026-01-01') % t.c $$;
create or replace function private.aca_free() returns text[]
language sql stable set search_path = '' as $$
  select f.free_ids || coalesce(private.aca_daily(), '') from private.academy_flags f $$;
create or replace function private.aca_open(p_user uuid, p_id text) returns boolean
language sql stable set search_path = '' as $$
  select private.aca_full(p_user) or p_id = any(private.aca_free()) $$;

-- ---------------------------------------------------------------- Đọc nội dung

/* Danh mục: học viên chỉ thấy mục đã duyệt, quản trị viên thấy cả bản nháp mới nhất */
create or replace function public.academy_catalog(p_review boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); admin boolean := coalesce(public.is_admin(), false); full_ boolean := private.aca_full(me); free text[] := private.aca_free();
begin
  if p_review then perform private.aca_admin(); end if;
  return jsonb_build_object(
    'admin', admin,
    'membersOnly', (select members_only from private.academy_flags),
    'until', (select expires_at from private.academy_members where user_id = me),
    'daily', private.aca_daily(),
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'v', r.version, 'type', r.type, 'levels', r.levels, 'skill', r.skill, 'clubs', r.clubs, 'title', r.title, 'summary', r.summary,
        'parent', r.parent, 'rel', r.rel, 'locked', not (full_ or r.id = any(free)),
        'pages', coalesce(jsonb_array_length(r.body -> 'pages'), 0), 'protocol', r.body -> 'protocol', 'thumb', r.body -> 'guide' -> 'thumb')
        || case when p_review then jsonb_build_object('live', i.live, 'suggested', r.suggested, 'free', r.id = any((select f.free_ids from private.academy_flags f)::text[])) else '{}' end order by i.ord), '[]')
      from private.content_items i join private.content_revisions r on r.id = i.id and r.version = case when p_review then i.head else i.live end));
end $$;

create or replace function public.academy_item(p_id text, p_review boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); r private.content_revisions; i private.content_items;
begin
  if p_review then perform private.aca_admin(); end if;
  select * into i from private.content_items where id = p_id;
  select * into r from private.content_revisions where id = p_id and version = case when p_review then i.head else i.live end;
  if r.id is null then perform private.aca_fail('NOT_FOUND'); end if;
  if not private.aca_open(me, r.id) then perform private.aca_fail('MEMBERS'); end if;
  return jsonb_build_object('id', r.id, 'v', r.version, 'type', r.type, 'levels', r.levels, 'skill', r.skill, 'title', r.title, 'summary', r.summary, 'parent', r.parent, 'rel', r.rel, 'body', r.body)
    || case when p_review then jsonb_build_object('live', i.live, 'suggested', r.suggested, 'free', p_id = any((select f.free_ids from private.academy_flags f)::text[]),
      'log', (select coalesce(jsonb_agg(jsonb_build_object('v', l.version, 'action', l.action, 'reason', l.reason, 'at', l.at) order by l.n desc), '[]') from private.content_log l where l.id = p_id)) else '{}' end;
end $$;

/* Tìm trong toàn văn, không phân biệt dấu. Mục đang khóa vẫn ra tên nhưng không có đoạn trích */
create or replace function public.academy_search(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); full_ boolean := private.aca_full(me); free text[] := private.aca_free(); terms text[] := (regexp_split_to_array(btrim(private.plain(left(coalesce(p_query, ''), 80))), '\s+'))[1:6];
begin
  if length(array_to_string(terms, '')) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'text', x.snip) order by x.ord), '[]') from (
    select r.id, i.ord, case when full_ or r.id = any(free) then
      -- Từ đầu có trong thân bài thì cắt đoạn quanh nó, bắt đầu ở đầu một từ
      (select regexp_replace(substr(b.body, greatest(1, b.at - 50), 130), case when b.at > 50 then '^\S*\s' else '^' end, '') from (select split_part(r.words, chr(10), 2) as body, strpos(split_part(r.plain, chr(10), 2), terms[1]) as at) b where b.at > 0) end as snip
    from private.content_items i join private.content_revisions r on r.id = i.id and r.version = i.live
    where not exists (select 1 from unnest(terms) w where strpos(split_part(r.plain, chr(10), 1), w) = 0 and strpos(split_part(r.plain, chr(10), 2), w) = 0)
    order by i.ord limit 100) x);
end $$;

-- ---------------------------------------------------------------- Quản trị nội dung

create or replace function private.aca_text(p_body jsonb) returns text
language sql immutable set search_path = '' as $$
  select coalesce(string_agg(x #>> '{}', ' '), '') from (
    select jsonb_path_query(p_body, 'lax $.pages[*].blocks[*].text', silent => true) x
    union all select jsonb_path_query(p_body, 'lax $.pages[*].title', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.case.q', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.case.options[*].text', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.protocol.how[*]', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.guide.see', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.guide.plain', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.pages[*].guide.see', silent => true)
    union all select jsonb_path_query(p_body, 'lax $.pages[*].guide.plain', silent => true)) t $$;

/* Ghi bản mới nếu khác bản mới nhất. Không bao giờ tự duyệt */
create or replace function private.aca_put(p_by uuid, x jsonb, p_ord int) returns boolean
language plpgsql set search_path = '' as $$
declare old private.content_revisions; r private.content_revisions; arr text[];
begin
  select c.* into old from private.content_items i join private.content_revisions c on c.id = i.id and c.version = i.head where i.id = x ->> 'id' for update of i;
  r.id := x ->> 'id'; r.type := x ->> 'type'; r.skill := x ->> 'skill'; r.title := btrim(x ->> 'title'); r.summary := coalesce(x ->> 'summary', ''); r.parent := x ->> 'parent'; r.body := x -> 'body';
  r.levels := array(select jsonb_array_elements_text(coalesce(x -> 'levels', '[]'))); r.clubs := array(select jsonb_array_elements_text(coalesce(x -> 'clubs', '[]')));
  r.rel := array(select jsonb_array_elements_text(coalesce(x -> 'rel', '[]'))); r.suggested := array(select jsonb_array_elements_text(coalesce(x -> 'suggested', '[]')));
  if jsonb_typeof(r.body) is distinct from 'object' then perform private.aca_fail('BAD_INPUT'); end if;
  if old.id is not null and (old.type, old.skill, old.title, old.summary, old.parent, old.body, old.levels, old.clubs, old.rel, old.suggested) is not distinct from (r.type, r.skill, r.title, r.summary, r.parent, r.body, r.levels, r.clubs, r.rel, r.suggested) then return false; end if;
  r.version := coalesce(old.version, 0) + 1; r.created_by := p_by; r.created_at := now();
  -- Dòng 1 là mã, tên và tóm tắt; dòng 2 là toàn văn
  r.words := regexp_replace(normalize(r.id || ' ' || r.title || ' ' || r.summary, NFC), '\s+', ' ', 'g') || chr(10) || regexp_replace(normalize(private.aca_text(r.body), NFC), '\s+', ' ', 'g');
  r.plain := private.plain(r.words);
  insert into private.content_revisions select r.*;
  insert into private.content_items (id, ord, head) values (r.id, coalesce(p_ord, 100000), r.version)
    on conflict (id) do update set head = excluded.head, ord = coalesce(p_ord, private.content_items.ord);
  return true;
end $$;

create or replace function public.admin_content_import(p_items jsonb, p_from int) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); e record; n int := 0;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then perform private.aca_fail('BAD_INPUT'); end if;
  for e in select value, ordinality from jsonb_array_elements(p_items) with ordinality loop
    if private.aca_put(me, e.value, (p_from + e.ordinality)::int) then n := n + 1; end if;
  end loop;
  return n;
end $$;

/* Sửa chữ của một mục. p_version là bản đang xem: có người sửa trước thì báo STALE */
create or replace function public.admin_content_save(p_id text, p_version int, p_title text, p_summary text, p_body jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); r private.content_revisions;
begin
  select c.* into r from private.content_items i join private.content_revisions c on c.id = i.id and c.version = i.head where i.id = p_id;
  if r.id is null then perform private.aca_fail('NOT_FOUND'); end if;
  if r.version <> p_version then perform private.aca_fail('STALE'); end if;
  perform private.aca_put(me, to_jsonb(r) || jsonb_build_object('title', p_title, 'summary', p_summary, 'body', p_body), null);
  return (select head from private.content_items where id = p_id);
end $$;

/* p_items: [{id, v}]. Chỉ duyệt đúng bản người duyệt đã thấy; mục đã có bản mới hơn thì bỏ qua và trả về */
create or replace function public.admin_content_approve(p_items jsonb, p_reason text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); e record; skipped text[] := '{}';
begin
  for e in select x ->> 'id' as id, (x ->> 'v')::int as v from jsonb_array_elements(p_items) x loop
    update private.content_items set live = head where id = e.id and head = e.v and live is distinct from head;
    if found then insert into private.content_log (id, version, action, by_id, reason) values (e.id, e.v, 'approve', me, left(coalesce(p_reason, ''), 300));
    elsif not exists (select 1 from private.content_items where id = e.id and live = e.v and head = e.v) then skipped := skipped || e.id; end if;
  end loop;
  return to_jsonb(skipped);
end $$;
create or replace function public.admin_content_withdraw(p_id text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); v int;
begin
  select live into v from private.content_items where id = p_id for update;
  if v is null then perform private.aca_fail('NOT_FOUND'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then perform private.aca_fail('BAD_INPUT'); end if;
  update private.content_items set live = null where id = p_id;
  insert into private.content_log (id, version, action, by_id, reason) values (p_id, v, 'withdraw', me, left(p_reason, 300));
end $$;

create or replace function public.admin_academy_members() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  return jsonb_build_object('membersOnly', (select members_only from private.academy_flags), 'members', (select coalesce(jsonb_object_agg(user_id, expires_at), '{}') from private.academy_members));
end $$;
create or replace function public.admin_members_only(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  update private.academy_flags set members_only = p_on where one;
end $$;
/* Mở miễn phí hoặc khóa lại một mục */
create or replace function public.admin_item_free(p_id text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  if p_on is null or not exists (select 1 from private.content_items where id = p_id) then perform private.aca_fail('NOT_FOUND'); end if;
  update private.academy_flags set free_ids = array_remove(free_ids, p_id) || case when p_on then array[p_id] else '{}'::text[] end where one;
end $$;
/* p_until null: gỡ quyền thành viên */
create or replace function public.admin_member_set(p_user uuid, p_until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin();
begin
  if p_until is null then delete from private.academy_members where user_id = p_user; return; end if;
  if not exists (select 1 from auth.users where id = p_user) then perform private.aca_fail('NOT_FOUND'); end if;
  insert into private.academy_members (user_id, expires_at, granted_by) values (p_user, p_until, me)
    on conflict (user_id) do update set expires_at = excluded.expires_at, granted_by = excluded.granted_by, updated_at = now();
end $$;

-- ---------------------------------------------------------------- Phiên tập

create or replace function private.median(p numeric[]) returns numeric
language sql immutable set search_path = '' as $$ select percentile_cont(0.5) within group (order by x)::numeric from unnest(p) x $$;

/* Chấm kết quả từ dữ liệu thô. src/lib/practiceRules.ts có bản giống hệt để hiện ngay trên máy, test so hai bản.
   verdict: pass, fail, insufficient (thiếu số cú), estimated (có số ước lượng nên không tính KPI), recorded (bài không có mức đạt) */
create or replace function private.practice_result(p jsonb, d jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare mode text := p ->> 'mode'; s jsonb; k int := 0; marks jsonb; vals numeric[]; sides numeric[]; f numeric; goal numeric;
  hit int; tried int; hits int := 0; total int := 0; full_ boolean := true; est boolean := false; each_ok boolean := true; sets jsonb := '[]'; verdict text; tol numeric := (p ->> 'tol')::numeric;
begin
  if mode = 'log' then
    return jsonb_build_object('verdict', case when length(btrim(coalesce(d ->> 'notes', ''))) >= 10 then 'recorded' else 'insufficient' end);
  end if;
  -- Quy về đơn vị của bài: 1 yard = 0,9144 m
  f := case when coalesce(d ->> 'unit', p ->> 'unit') = p ->> 'unit' then 1 when p ->> 'unit' = 'yd' then 1 / 0.9144 else 0.9144 end;
  for s in select value from jsonb_array_elements(p -> 'sets') loop
    if mode in ('count', 'decide') then
      marks := coalesce(d -> 'marks' -> k, '[]');
      select count(*), count(*) filter (where x = '1') into tried, hit from (select value x from jsonb_array_elements(marks) limit (s ->> 'of')::int) t;
      sets := sets || jsonb_build_object('hit', hit, 'n', tried);
    elsif mode = 'measure' then
      select array_agg((x #>> '{}')::numeric * f) into vals from (select value x from jsonb_array_elements(coalesce(d -> 'values' -> k, '[]')) limit (s ->> 'of')::int) t where jsonb_typeof(x) = 'number';
      tried := coalesce(array_length(vals, 1), 0); hit := 0;
      sets := sets || jsonb_build_object('n', tried, 'mid', round(private.median(vals), 1), 'min', round((select min(x) from unnest(vals) x), 1), 'max', round((select max(x) from unnest(vals) x), 1));
    else
      goal := (s ->> 'target')::numeric;
      select array_agg(c), array_agg(a) filter (where a is not null), count(*) filter (where abs(c - goal) <= goal * tol + 0.000001), coalesce(bool_or(e), false) or est
        into vals, sides, hit, est from (
          select (x ->> 'carry')::numeric * f c, (x ->> 'side')::numeric * f a, x ->> 'source' = 'estimated' e
          from jsonb_array_elements(coalesce(d -> 'shots', '[]')) x
          where (x ->> 'set')::int = k and x -> 'valid' is distinct from 'false' and jsonb_typeof(x -> 'carry') = 'number' limit (s ->> 'of')::int) t;
      tried := coalesce(array_length(vals, 1), 0);
      sets := sets || jsonb_build_object('hit', hit, 'n', tried, 'mid', round(private.median(vals), 1), 'side', round(private.median(sides), 1));
    end if;
    hits := hits + hit; total := total + tried;
    full_ := full_ and tried >= (s ->> 'of')::int;
    each_ok := each_ok and (p -> 'each' is null or hit >= (p ->> 'each')::int);
    k := k + 1;
  end loop;
  verdict := case when not full_ then 'insufficient' when est then 'estimated' when p -> 'need' is null and p -> 'each' is null then 'recorded'
    when each_ok and hits >= coalesce((p ->> 'need')::int, 0) then 'pass' else 'fail' end;
  return jsonb_build_object('verdict', verdict, 'n', total, 'sets', sets) || case when mode = 'measure' then '{}' else jsonb_build_object('hit', hits) end;
end $$;

create or replace function private.practice_view(x private.practice_sessions) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', x.id, 'drill', x.drill, 'v', x.version, 'title', r.title, 'skill', r.skill, 'protocol', r.body -> 'protocol', 'status', x.status, 'data', x.data, 'result', x.result, 'rev', x.rev, 'started', x.started_at, 'updated', x.updated_at, 'finished', x.finished_at)
  from private.content_revisions r where r.id = x.drill and r.version = x.version $$;

/* Lưu nháp hoặc kết thúc. Mã phiên do máy tạo nên gửi lại nhiều lần vẫn là một phiên.
   p_rev là bản máy đang có (0 khi mới tạo): máy khác đã ghi trước thì báo CONFLICT */
create or replace function public.practice_save(p_id uuid, p_drill text, p_version int, p_rev int, p_status text, p_data jsonb, p_started timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me(); x private.practice_sessions; r private.content_revisions; fin boolean := p_status <> 'in_progress';
begin
  if p_status not in ('in_progress', 'completed', 'abandoned') or jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data) > 28000 then perform private.aca_fail('BAD_INPUT'); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 7));
  select * into x from private.practice_sessions where id = p_id;
  if x.id is not null and x.user_id <> me then perform private.aca_fail('NOT_FOUND'); end if;
  -- Lần gửi trước đã tới nơi nhưng máy chưa nhận được trả lời
  if x.id is not null and x.status = p_status and x.data = p_data then return private.practice_view(x); end if;
  if x.id is not null and (x.status <> 'in_progress' or x.rev <> p_rev) then perform private.aca_fail('CONFLICT'); end if;
  if x.id is null then
    select c.* into r from private.content_revisions c where c.id = p_drill and c.version = p_version and c.type = 'drill'
      and (exists (select 1 from private.content_log l where l.id = c.id and l.version = c.version and l.action = 'approve') or coalesce(public.is_admin(), false));
    if r.id is null then perform private.aca_fail('NOT_FOUND'); end if;
    if not private.aca_open(me, r.id) then perform private.aca_fail('MEMBERS'); end if;
    if (select count(*) from private.practice_sessions where user_id = me and updated_at > now() - interval '1 day') >= 100 then perform private.aca_fail('TOO_MANY'); end if;
  else
    select * into r from private.content_revisions where id = x.drill and version = x.version;
  end if;
  begin
    insert into private.practice_sessions as t (id, user_id, drill, version, status, data, result, started_at, finished_at)
      values (p_id, me, r.id, r.version, p_status, p_data, case when p_status = 'completed' then private.practice_result(r.body -> 'protocol', p_data) end,
        least(greatest(coalesce(p_started, now()), now() - interval '60 days'), now()), case when fin then now() end)
      on conflict (id) do update set status = excluded.status, data = excluded.data, result = excluded.result, rev = t.rev + 1, updated_at = now(), finished_at = excluded.finished_at
      returning * into x;
  exception when data_exception or check_violation then perform private.aca_fail('BAD_INPUT');
  end;
  return private.practice_view(x);
end $$;

create or replace function public.practice_list(p_before timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me();
begin
  return (select coalesce(jsonb_agg(private.practice_view(s) order by s.started_at desc), '[]') from (
    select * from private.practice_sessions where user_id = me and status <> 'abandoned' and (p_before is null or started_at < p_before) order by started_at desc limit 100) s);
end $$;
/* p_id null: xóa hết, dùng khi học viên xóa tiến độ */
create or replace function public.practice_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.practice_sessions where user_id = private.aca_me() and (p_id is null or id = p_id);
end $$;

-- Chỉ tài khoản đã đăng nhập gọi được các hàm public; hàm private thì không ai gọi thẳng
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname as ns from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and (p.proname like 'academy\_%' or p.proname like 'practice\_%' or p.proname in ('admin_content_import', 'admin_content_save', 'admin_content_approve', 'admin_content_withdraw', 'admin_academy_members', 'admin_members_only', 'admin_item_free', 'admin_member_set')))
       or (n.nspname = 'private' and (p.proname like 'aca\_%' or p.proname in ('plain', 'median', 'practice_result', 'practice_view'))) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.ns = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
