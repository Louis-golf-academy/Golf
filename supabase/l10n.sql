-- Đa ngôn ngữ: bản dịch giáo trình, lựa chọn quốc gia và ngôn ngữ theo tài khoản, công tắc bật tắt, đo lường.
-- Chạy sau academy.sql. Chạy lại nhiều lần không mất dữ liệu. Kiểm tra: npm run test:l10n
-- Không sửa hàm cũ nào: bản app cũ và bản tiếng Việt chạy y như trước.
create schema if not exists private;

-- Tắt enabled là mọi máy quay về tiếng Việt ở lần mở kế tiếp, lựa chọn của người dùng vẫn được giữ
create table if not exists private.l10n_locales (
  locale text primary key check (locale in ('vi', 'en')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into private.l10n_locales (locale) values ('vi'), ('en') on conflict do nothing;

create table if not exists private.user_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  country text not null check (country in ('VN', 'US')),
  lang text not null check (lang in ('vi', 'en')),
  captions boolean not null default true,
  rev int not null default 1,
  updated_at timestamptz not null default now()
);

-- texts: câu dịch theo đường dẫn ("title", "pages.0.blocks.3.text"). Mã, số liệu, link, hình luôn lấy từ bản gốc.
-- source_version: bản gốc mà bản dịch này dịch theo
create table if not exists private.l10n_texts (
  id text not null,
  locale text not null references private.l10n_locales (locale),
  version int not null,
  source_version int not null,
  texts jsonb not null,
  -- Người duyệt đã sửa trong app: nạp lại file không ghi đè
  edited boolean not null default false,
  words text not null default '',
  plain text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (id, locale, version),
  foreign key (id, source_version) references private.content_revisions (id, version)
);
create table if not exists private.l10n_items (
  id text not null references private.content_items (id),
  locale text not null,
  head int not null,
  live int,
  primary key (id, locale),
  foreign key (id, locale, head) references private.l10n_texts (id, locale, version),
  foreign key (id, locale, live) references private.l10n_texts (id, locale, version)
);
create table if not exists private.l10n_log (
  n bigint generated always as identity primary key,
  id text not null,
  locale text not null,
  version int,
  action text not null check (action in ('approve', 'withdraw', 'on', 'off')),
  by_id uuid,
  reason text not null default '',
  at timestamptz not null default now()
);

create table if not exists private.app_events (
  n bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete cascade,
  name text not null,
  props jsonb not null default '{}',
  at timestamptz not null default now()
);
create index if not exists app_events_user on private.app_events (user_id, at desc);
create index if not exists app_events_name on private.app_events (name, at desc);

do $$
declare t text;
begin
  foreach t in array array['l10n_locales', 'user_prefs', 'l10n_texts', 'l10n_items', 'l10n_log', 'app_events'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Lựa chọn của người dùng

/* Gọi được cả khi chưa đăng nhập: chỉ trả về ngôn ngữ đang mở */
create or replace function public.l10n_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('locales', (select jsonb_agg(locale order by locale desc) from private.l10n_locales where enabled or locale = 'vi')) $$;

create or replace function public.prefs_get() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me();
begin
  return (select jsonb_build_object('country', country, 'lang', lang, 'captions', captions, 'rev', rev) from private.user_prefs where user_id = me);
end $$;
/* Lần bấm Áp dụng gần nhất thắng. Luôn ghi cho chính người gọi */
create or replace function public.prefs_set(p_country text, p_lang text, p_captions boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me();
begin
  insert into private.user_prefs as u (user_id, country, lang, captions) values (me, p_country, p_lang, coalesce(p_captions, true))
    on conflict (user_id) do update set country = excluded.country, lang = excluded.lang, captions = excluded.captions, rev = u.rev + 1, updated_at = now();
  return public.prefs_get();
exception when check_violation or not_null_violation then perform private.aca_fail('BAD_INPUT'); return null;
end $$;

-- ---------------------------------------------------------------- Đọc bản dịch

create or replace function private.l10n_on(p_locale text) returns boolean
language sql stable set search_path = '' as $$ select exists (select 1 from private.l10n_locales where locale = p_locale and enabled) $$;

/* Chữ của danh mục: tên, tóm tắt và cách ghi bài tập. Chỉ trả bản đã duyệt và còn khớp bản gốc đang dùng */
create or replace function public.l10n_catalog(p_locale text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.aca_me();
  if not private.l10n_on(p_locale) then return '{}'; end if;
  return (select coalesce(jsonb_object_agg(t.id, jsonb_build_object('sv', t.source_version, 'texts',
      (select jsonb_object_agg(k, v) from jsonb_each(t.texts) e(k, v) where k in ('title', 'summary') or k like 'protocol.%'))), '{}')
    from private.l10n_items l join private.l10n_texts t on t.id = l.id and t.locale = l.locale and t.version = l.live
    join private.content_items i on i.id = l.id and i.live = t.source_version where l.locale = p_locale);
end $$;

/* Toàn bộ chữ của một mục, cùng quyền xem với academy_item. null: chưa có bản dịch dùng được */
create or replace function public.l10n_item(p_id text, p_locale text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me();
begin
  if not private.l10n_on(p_locale) then return null; end if;
  return (select jsonb_build_object('v', t.version, 'sv', t.source_version, 'texts', t.texts)
    from private.l10n_items l join private.l10n_texts t on t.id = l.id and t.locale = l.locale and t.version = l.live
    join private.content_items i on i.id = l.id and i.live = t.source_version
    join private.content_revisions r on r.id = i.id and r.version = i.live
    where l.id = p_id and l.locale = p_locale and private.aca_open(me, r.id));
end $$;

/* Tìm trong bản dịch; mục chưa dịch thì tìm trong bản gốc. Gõ thuật ngữ tiếng Việt vẫn ra */
create or replace function public.l10n_search(p_query text, p_locale text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); full_ boolean := private.aca_full(me); free text[] := private.aca_free(); terms text[] := (regexp_split_to_array(btrim(private.plain(left(coalesce(p_query, ''), 80))), '\s+'))[1:6];
begin
  if length(array_to_string(terms, '')) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'text', x.snip) order by x.ord), '[]') from (
    select d.id, d.ord, case when full_ or d.id = any(free) then
      (select regexp_replace(substr(b.body, greatest(1, b.at - 50), 130), case when b.at > 50 then '^\S*\s' else '^' end, '') from (select split_part(d.words, chr(10), 2) as body, strpos(split_part(d.plain, chr(10), 2), terms[1]) as at) b where b.at > 0) end as snip
    from (select r.id, i.ord, coalesce(t.words, r.words) as words, coalesce(t.plain, r.plain) as plain, r.plain as source
      from private.content_items i join private.content_revisions r on r.id = i.id and r.version = i.live
      left join private.l10n_items l on l.id = i.id and l.locale = p_locale and private.l10n_on(p_locale)
      left join private.l10n_texts t on t.id = l.id and t.locale = l.locale and t.version = l.live and t.source_version = i.live) d
    where not exists (select 1 from unnest(terms) w where strpos(d.plain, w) = 0) or not exists (select 1 from unnest(terms) w where strpos(d.source, w) = 0)
    order by d.ord limit 100) x);
end $$;

-- ---------------------------------------------------------------- Quản trị bản dịch

/* Dấu vân tay của các câu gốc được dịch, để biết bản dịch làm theo bản gốc nào */
create or replace function private.l10n_print(p_title text, p_summary text, p_body jsonb, p_paths text[]) returns text
language sql immutable set search_path = '' as $$
  select md5(string_agg(coalesce(case k when 'title' then p_title when 'summary' then p_summary else p_body #>> string_to_array(k, '.') end, '?'), chr(10) order by k collate "C")) from unnest(p_paths) k $$;

create or replace function private.l10n_put(p_by uuid, p_id text, p_locale text, p_sv int, p_texts jsonb, p_edited boolean) returns void
language plpgsql set search_path = '' as $$
declare ver int; w text;
begin
  select coalesce(max(version), 0) + 1 into ver from private.l10n_texts where id = p_id and locale = p_locale;
  w := regexp_replace(normalize(p_id || ' ' || coalesce(p_texts ->> 'title', '') || ' ' || coalesce(p_texts ->> 'summary', ''), NFC), '\s+', ' ', 'g') || chr(10)
    || regexp_replace(normalize((select coalesce(string_agg(v, ' ' order by k), '') from jsonb_each_text(p_texts) e(k, v) where k not in ('title', 'summary') and k not like '%.videos.%'), NFC), '\s+', ' ', 'g');
  insert into private.l10n_texts (id, locale, version, source_version, texts, edited, words, plain, created_by) values (p_id, p_locale, ver, p_sv, p_texts, p_edited, w, private.plain(w), p_by);
  insert into private.l10n_items (id, locale, head) values (p_id, p_locale, ver) on conflict (id, locale) do update set head = excluded.head;
end $$;

/* Nạp file dịch: [{id, h, texts}], h là dấu vân tay bản gốc. Nạp lại không tạo bản trùng và không đè bản đã sửa tay. Không bao giờ tự duyệt.
   Trả về {added, same, kept, changed: [mã có bản gốc đã khác], unknown: [mã không có]} */
create or replace function public.admin_l10n_import(p_locale text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); x jsonb; paths text[]; sv int; old private.l10n_texts; added int := 0; same int := 0; kept int := 0; changed text[] := '{}'; unknown text[] := '{}';
begin
  if p_locale = 'vi' or not exists (select 1 from private.l10n_locales where locale = p_locale) or jsonb_typeof(p_items) is distinct from 'array' then perform private.aca_fail('BAD_INPUT'); end if;
  for x in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(x -> 'texts') is distinct from 'object' or exists (select 1 from jsonb_each(x -> 'texts') e where jsonb_typeof(e.value) <> 'string' or btrim(e.value #>> '{}') = '') then perform private.aca_fail('BAD_INPUT'); end if;
    if not exists (select 1 from private.content_items where id = x ->> 'id') then unknown := unknown || (x ->> 'id'); continue; end if;
    paths := array(select jsonb_object_keys(x -> 'texts'));
    select max(version) into sv from private.content_revisions r where r.id = x ->> 'id' and private.l10n_print(r.title, r.summary, r.body, paths) = x ->> 'h';
    if sv is null then changed := changed || (x ->> 'id'); continue; end if;
    select t.* into old from private.l10n_items l join private.l10n_texts t on t.id = l.id and t.locale = l.locale and t.version = l.head where l.id = x ->> 'id' and l.locale = p_locale;
    if old.id is not null and old.source_version = sv and old.texts = x -> 'texts' then same := same + 1; continue; end if;
    if old.id is not null and old.source_version >= sv and old.edited then kept := kept + 1; continue; end if;
    perform private.l10n_put(me, x ->> 'id', p_locale, sv, x -> 'texts', false);
    added := added + 1;
  end loop;
  return jsonb_build_object('added', added, 'same', same, 'kept', kept, 'changed', changed, 'unknown', unknown);
end $$;

/* Trạng thái từng mục cho trang duyệt. sv khác src là bản gốc đã đổi sau khi dịch */
create or replace function public.admin_l10n_list(p_locale text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  return jsonb_build_object('enabled', private.l10n_on(p_locale), 'items', (select coalesce(jsonb_object_agg(i.id, jsonb_build_object('src', i.head, 'srcLive', i.live, 'v', l.head, 'live', l.live, 'sv', h.source_version, 'liveSv', p.source_version, 'edited', h.edited,
      'issues', (select count(*) from private.app_events e where e.name = 'translation_issue_reported' and e.props ->> 'entity_id' = i.id and e.at > h.created_at))), '{}')
    from private.content_items i left join private.l10n_items l on l.id = i.id and l.locale = p_locale
    left join private.l10n_texts h on h.id = l.id and h.locale = l.locale and h.version = l.head
    left join private.l10n_texts p on p.id = l.id and p.locale = l.locale and p.version = l.live));
end $$;
create or replace function public.admin_l10n_item(p_id text, p_locale text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  return (select jsonb_build_object('v', t.version, 'live', l.live, 'sv', t.source_version, 'edited', t.edited, 'texts', t.texts,
      'log', (select coalesce(jsonb_agg(jsonb_build_object('v', g.version, 'action', g.action, 'reason', g.reason, 'at', g.at) order by g.n desc), '[]') from private.l10n_log g where g.id = p_id and g.locale = p_locale))
    from private.l10n_items l join private.l10n_texts t on t.id = l.id and t.locale = l.locale and t.version = l.head where l.id = p_id and l.locale = p_locale);
end $$;

/* Sửa tay. p_version: bản đang xem (0 khi chưa có), p_sv: bản gốc đang dịch theo */
create or replace function public.admin_l10n_save(p_id text, p_locale text, p_version int, p_sv int, p_texts jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); now_ int;
begin
  if p_locale = 'vi' or jsonb_typeof(p_texts) is distinct from 'object' or not exists (select 1 from private.content_revisions where id = p_id and version = p_sv) then perform private.aca_fail('BAD_INPUT'); end if;
  select head into now_ from private.l10n_items where id = p_id and locale = p_locale for update;
  if coalesce(now_, 0) <> p_version then perform private.aca_fail('STALE'); end if;
  perform private.l10n_put(me, p_id, p_locale, p_sv, p_texts, true);
  return (select head from private.l10n_items where id = p_id and locale = p_locale);
end $$;

/* p_items: [{id, v}]. Bỏ qua mục đã có bản mới hơn hoặc dịch theo bản gốc cũ, và trả về các mã đó */
create or replace function public.admin_l10n_approve(p_locale text, p_items jsonb, p_reason text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); e record; skipped text[] := '{}';
begin
  for e in select x ->> 'id' as id, (x ->> 'v')::int as v from jsonb_array_elements(p_items) x loop
    update private.l10n_items l set live = head where l.id = e.id and l.locale = p_locale and l.head = e.v and l.live is distinct from l.head
      and exists (select 1 from private.l10n_texts t join private.content_items i on i.id = t.id where t.id = l.id and t.locale = l.locale and t.version = l.head and t.source_version in (i.head, i.live));
    if found then insert into private.l10n_log (id, locale, version, action, by_id, reason) values (e.id, p_locale, e.v, 'approve', me, left(coalesce(p_reason, ''), 300));
    elsif not exists (select 1 from private.l10n_items where id = e.id and locale = p_locale and live = e.v and head = e.v) then skipped := skipped || e.id; end if;
  end loop;
  return to_jsonb(skipped);
end $$;
/* p_to null: gỡ bản dịch, học viên thấy bản gốc. Có p_to: quay về bản đã từng duyệt */
create or replace function public.admin_l10n_withdraw(p_id text, p_locale text, p_reason text, p_to int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); old int;
begin
  select live into old from private.l10n_items where id = p_id and locale = p_locale for update;
  if old is null then perform private.aca_fail('NOT_FOUND'); end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then perform private.aca_fail('BAD_INPUT'); end if;
  if p_to is not null and not exists (select 1 from private.l10n_log where id = p_id and locale = p_locale and version = p_to and action = 'approve') then perform private.aca_fail('NOT_FOUND'); end if;
  update private.l10n_items set live = p_to where id = p_id and locale = p_locale;
  insert into private.l10n_log (id, locale, version, action, by_id, reason) values (p_id, p_locale, coalesce(p_to, old), case when p_to is null then 'withdraw' else 'approve' end, me, left(p_reason, 300));
end $$;
/* Tắt hoặc mở lại một ngôn ngữ cho mọi người. Tiếng Việt không tắt được */
create or replace function public.admin_l10n_switch(p_locale text, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin();
begin
  if p_locale = 'vi' then perform private.aca_fail('BAD_INPUT'); end if;
  update private.l10n_locales set enabled = p_on, updated_at = now() where locale = p_locale and enabled <> p_on;
  if found then insert into private.l10n_log (id, locale, action, by_id) values ('*', p_locale, case when p_on then 'on' else 'off' end, me); end if;
end $$;

-- ---------------------------------------------------------------- Đo lường

/* Chỉ nhận sự kiện và thuộc tính có tên trong danh sách, giá trị ngắn, nên không có chữ người dùng tự gõ */
create or replace function public.track_events(p_events jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me(); left_ int; n int;
begin
  if jsonb_typeof(p_events) is distinct from 'array' then return 0; end if;
  select 500 - count(*) into left_ from private.app_events where user_id = me and at > now() - interval '1 day';
  insert into private.app_events (user_id, name, props, at)
    select me, x ->> 'name', (select coalesce(jsonb_object_agg(k, left(v, 60)), '{}') from jsonb_each_text(case when jsonb_typeof(x -> 'props') = 'object' then x -> 'props' else '{}' end) e(k, v)
        where v is not null and k in ('country', 'locale_requested', 'locale_resolved', 'entity_id', 'version', 'category', 'local_global', 'app_version', 'from', 'count')),
      least(now(), greatest(now() - interval '7 days', coalesce(to_timestamp((x ->> 't')::float8 / 1000), now())))
    from jsonb_array_elements(p_events) with ordinality a(x, o)
    where x ->> 'name' in ('locale_selector_opened', 'preferences_changed', 'translation_fallback', 'video_impression', 'video_play_attempt', 'video_source_opened', 'translation_issue_reported', 'feed_local_supply_shortage', 'share_click', 'copy_success', 'share_open', 'paywall_view', 'plan_select', 'checkout_start', 'purchase_success', 'purchase_failed', 'trial_start')
    order by o limit greatest(0, least(left_, 50));
  get diagnostics n = row_count;
  return n;
exception when data_exception then return 0;
end $$;
/* Tổng hợp 30 ngày cho trang quản trị */
create or replace function public.admin_l10n_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.aca_admin();
  return jsonb_build_object(
    'users', (select coalesce(jsonb_object_agg(k, c), '{}') from (select country || '/' || lang k, count(*) c from private.user_prefs group by 1) t),
    'events', (select coalesce(jsonb_object_agg(name, c), '{}') from (select name, count(*) c from private.app_events where at > now() - interval '30 days' group by 1) t),
    'plays', (select coalesce(jsonb_object_agg(k, c), '{}') from (select coalesce(props ->> 'country', '?') || '/' || coalesce(props ->> 'local_global', '?') k, count(*) c from private.app_events where name = 'video_play_attempt' and at > now() - interval '30 days' group by 1) t));
end $$;

-- Cách mở theo cấp độ của bản trước; từ đây không hàm nào gọi nữa
drop function if exists private.aca_open(uuid, text[]);

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname as ns, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and (p.proname like 'l10n\_%' or p.proname like 'admin\_l10n\_%' or p.proname in ('prefs_get', 'prefs_set', 'track_events')))
       or (n.nspname = 'private' and p.proname like 'l10n\_%') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.ns = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    if f.name = 'l10n_config' then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;
