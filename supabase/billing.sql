-- Bán gói Premium trên web: bảng giá, khuyến mãi, dùng thử, đơn hàng. Chạy sau academy.sql và l10n.sql, chạy lại nhiều lần được.
-- Kho này công khai nên KHÔNG ghi giá hay mức khuyến mãi ở đây: nhập ở trang quản trị "Gói và thanh toán".
-- Mới cài thì mọi công tắc đều tắt: không ai thấy giá, không tạo được đơn, không thu tiền.
-- Quyền Premium vẫn nằm ở private.academy_members như trước; phần này chỉ cộng hoặc trừ hạn.

create table if not exists private.billing_flags (
  one boolean primary key default true check (one),
  selling boolean not null default false,
  trial_on boolean not null default false,
  trial_days int not null default 7 check (trial_days between 1 and 60),
  order_hours int not null default 24 check (order_hours between 1 and 168),
  terms_version text not null default '1',
  -- Thông tin người bán hiện ở trang thanh toán và trang chính sách
  seller jsonb not null default '{}',
  -- Tài khoản nhận tiền, in trên mã QR nên không phải bí mật. Khóa bí mật nằm ở Secrets của Edge Function
  bank jsonb not null default '{}',
  -- Mã sản phẩm bên Polar
  polar_product text,
  -- Bốn việc phải xong trước khi mở bán: legal, accounting, security, payment
  checks jsonb not null default '{}',
  -- Trộn vào mã băm của email dùng thử để không dò ngược được
  salt text not null default gen_random_uuid()::text
);
insert into private.billing_flags (one) values (true) on conflict do nothing;

/* Số tiền là số nguyên: đồng với VND, cent với USD */
create table if not exists private.billing_prices (
  channel text not null default 'web' check (channel = 'web'),
  market text not null check (market in ('VN', 'INTL')),
  months int not null check (months in (1, 3, 6, 12)),
  amount bigint not null check (amount > 0 and amount < 1000000000),
  visible boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (channel, market, months)
);

/* kind: percent giảm theo %, amount giảm số tiền, final là giá cuối cùng */
create table if not exists private.billing_promos (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 60),
  market text not null check (market in ('VN', 'INTL')),
  months int not null check (months in (1, 3, 6, 12)),
  kind text not null check (kind in ('percent', 'amount', 'final')),
  value bigint not null check (value > 0 and (kind <> 'percent' or value < 100)),
  first_only boolean not null default true,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  max_uses int check (max_uses > 0),
  active boolean not null default false,
  updated_at timestamptz not null default now()
);

/* Xóa tài khoản thì đơn hàng còn lại cho kế toán nhưng không còn nối với người mua */
create table if not exists private.billing_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  request_key uuid not null,
  market text not null,
  months int not null,
  currency text not null,
  list_amount bigint not null,
  amount bigint not null,
  promo_id uuid references private.billing_promos (id),
  promo_name text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'review', 'canceled', 'refunded')),
  received bigint not null default 0,
  note text,
  provider_ref text,
  terms_version text not null,
  terms_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  paid_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  unique (user_id, request_key)
);
create index if not exists billing_orders_user on private.billing_orders (user_id, created_at desc);
create index if not exists billing_orders_promo on private.billing_orders (promo_id) where promo_id is not null;

/* Mỗi lần cổng thanh toán báo tiền là một dòng. Khóa chính chặn việc cộng hạn hai lần. Không lưu tên hay số tài khoản người chuyển */
create table if not exists private.billing_events (
  provider text not null,
  event_id text not null,
  code text,
  amount bigint,
  currency text,
  result text not null default 'new',
  at timestamptz not null default now(),
  primary key (provider, event_id)
);

/* Một khóa cho mỗi danh tính đã xác minh, nên xóa tài khoản rồi đăng ký lại không được dùng thử lần nữa */
create table if not exists private.billing_trials (
  key text primary key,
  user_id uuid references auth.users (id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists billing_trials_user on private.billing_trials (user_id);

create table if not exists private.billing_log (
  n bigint generated always as identity primary key,
  by_user uuid,
  what text not null,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['billing_flags', 'billing_prices', 'billing_promos', 'billing_orders', 'billing_events', 'billing_trials', 'billing_log'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Tính giá và quyền

create or replace function private.billing_currency(p_market text) returns text
language sql immutable set search_path = '' as $$ select case p_market when 'VN' then 'VND' when 'INTL' then 'USD' end $$;

/* Giá sau ưu đãi, không bao giờ cao hơn giá gốc hay thấp hơn 1 */
create or replace function private.billing_cut(p_list bigint, p_kind text, p_value bigint) returns bigint
language sql immutable set search_path = '' as $$
  select least(p_list, greatest(1, case p_kind when 'percent' then round(p_list * (100 - p_value) / 100.0)::bigint when 'amount' then p_list - p_value else p_value end)) $$;

create or replace function private.billing_paid_before(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.billing_orders where user_id = p_user and paid_at is not null) $$;

/* Ưu đãi lợi nhất cho người này, không cộng dồn */
create or replace function private.billing_promo(p_user uuid, p_market text, p_months int, p_list bigint) returns private.billing_promos
language sql stable set search_path = '' as $$
  select p.* from private.billing_promos p
  where p.active and p.market = p_market and p.months = p_months and now() >= p.starts_at and now() < p.ends_at
    and not (p.first_only and p_user is not null and private.billing_paid_before(p_user))
    and (p.max_uses is null or p.max_uses > (select count(*) from private.billing_orders o where o.promo_id = p.id and o.user_id is distinct from p_user
      and (o.paid_at is not null or (o.status = 'pending' and o.expires_at > now()))))
    and private.billing_cut(p_list, p.kind, p.value) < p_list
  order by private.billing_cut(p_list, p.kind, p.value), p.ends_at limit 1 $$;

/* Cộng hạn Premium, nối vào hạn đang có */
create or replace function private.billing_grant(p_user uuid, p_add interval, out from_ timestamptz, out to_ timestamptz)
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('billing:' || p_user, 0));
  select greatest(now(), expires_at) into from_ from private.academy_members where user_id = p_user for update;
  from_ := coalesce(from_, now());
  to_ := from_ + p_add;
  insert into private.academy_members (user_id, expires_at) values (p_user, to_)
    on conflict (user_id) do update set expires_at = excluded.expires_at, updated_at = now();
end $$;

/* Khóa dùng thử: chỉ danh tính do Google hoặc Apple xác nhận. Email tự khai không tính, vì Confirm email đang tắt */
create or replace function private.billing_trial_keys(p_user uuid) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct encode(sha256(convert_to(f.salt || ':' || k, 'UTF8')), 'hex')), '{}')
  from private.billing_flags f, auth.identities i,
    lateral (values (i.provider || ':' || (i.identity_data ->> 'sub')), ('email:' || lower(nullif(i.identity_data ->> 'email', '')))) v (k)
  where i.user_id = p_user and i.provider in ('google', 'apple') and k is not null $$;

/* off, unverified, used, member, available */
create or replace function private.billing_trial_state(p_user uuid) returns text
language plpgsql stable set search_path = '' as $$
declare keys text[];
begin
  if not (select trial_on from private.billing_flags) then return 'off'; end if;
  if p_user is null then return 'unverified'; end if;
  keys := private.billing_trial_keys(p_user);
  if exists (select 1 from private.billing_trials where user_id = p_user or key = any(keys)) then return 'used'; end if;
  if private.aca_member(p_user) then return 'member'; end if;
  if cardinality(keys) = 0 then return 'unverified'; end if;
  return 'available';
end $$;

/* Còn thiếu gì để mở bán; rỗng là đủ */
create or replace function private.billing_missing(f private.billing_flags) returns text[]
language sql stable set search_path = '' as $$
  select array(select 'check_' || c from unnest(array['legal', 'accounting', 'security', 'payment']) c where (f.checks ->> c) is distinct from 'true')
    || array(select 'seller_' || s from unnest(array['name', 'address', 'tax', 'email', 'phone', 'refund']) s where btrim(coalesce(f.seller ->> s, '')) = '')
    || case when not exists (select 1 from private.billing_prices where visible) then array['price'] else '{}' end
    || case when exists (select 1 from private.billing_prices where visible and market = 'VN') and (btrim(coalesce(f.bank ->> 'bank', '')) = '' or btrim(coalesce(f.bank ->> 'acc', '')) = '' or btrim(coalesce(f.bank ->> 'name', '')) = '') then array['bank'] else '{}' end
    || case when exists (select 1 from private.billing_prices where visible and market = 'INTL') and btrim(coalesce(f.polar_product, '')) = '' then array['polar'] else '{}' end $$;

create or replace function private.billing_order_view(o private.billing_orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'market', o.market, 'months', o.months, 'currency', o.currency, 'list', o.list_amount, 'amount', o.amount, 'promo', o.promo_name,
    'status', case when o.status = 'pending' and o.expires_at <= now() then 'expired' else o.status end, 'received', o.received,
    'created', o.created_at, 'expires', o.expires_at, 'paid', o.paid_at, 'from', o.starts_at, 'to', o.ends_at,
    'bank', case when o.market = 'VN' and o.status in ('pending', 'review') then (select bank from private.billing_flags) end) $$;

-- ---------------------------------------------------------------- App gọi

/* Gói đang bán. Khi chưa mở bán chỉ quản trị viên thấy giá, để thử đơn thật trước */
create or replace function public.billing_offer() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); f private.billing_flags; boss boolean := coalesce(public.is_admin(), false);
begin
  select * into f from private.billing_flags;
  return jsonb_build_object('selling', f.selling, 'preview', boss and not f.selling, 'terms', f.terms_version, 'seller', case when f.selling or boss then f.seller else '{}' end,
    'trial', jsonb_build_object('state', private.billing_trial_state(me), 'days', f.trial_days),
    'plans', case when f.selling or boss then (
      select coalesce(jsonb_agg(jsonb_build_object('market', p.market, 'months', p.months, 'currency', private.billing_currency(p.market), 'list', p.amount,
          'amount', case when d.id is null then p.amount else private.billing_cut(p.amount, d.kind, d.value) end,
          'promo', case when d.id is not null then jsonb_build_object('name', d.name, 'ends', d.ends_at, 'first', d.first_only) end) order by p.market desc, p.months), '[]')
      from private.billing_prices p left join lateral private.billing_promo(me, p.market, p.months, p.amount) d on true where p.visible) else '[]' end);
end $$;

create or replace function public.billing_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); u timestamptz; o private.billing_orders;
begin
  select expires_at into u from private.academy_members where user_id = me;
  select * into o from private.billing_orders where user_id = me and status = 'paid' and now() >= starts_at and now() < ends_at order by starts_at limit 1;
  return jsonb_build_object('until', u,
    'kind', case when u is null or u <= now() then 'free' when exists (select 1 from private.billing_trials where user_id = me and now() >= starts_at and now() < ends_at) then 'trial' when o.id is not null then 'paid' else 'gift' end,
    'months', o.months,
    'orders', (select coalesce(jsonb_agg(private.billing_order_view(x) order by x.created_at desc), '[]') from (select * from private.billing_orders where user_id = me order by created_at desc limit 20) x));
end $$;

create or replace function public.billing_trial_start() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me(); s text; g record; n int; keys text[];
begin
  perform pg_advisory_xact_lock(hashtextextended('billing:' || me, 0));
  s := private.billing_trial_state(me);
  if s <> 'available' then perform private.aca_fail('TRIAL_' || upper(s)); end if;
  keys := private.billing_trial_keys(me);
  select * into g from private.billing_grant(me, make_interval(days => (select trial_days from private.billing_flags)));
  insert into private.billing_trials (key, user_id, starts_at, ends_at) select k, me, g.from_, g.to_ from unnest(keys) k on conflict do nothing;
  get diagnostics n = row_count;
  if n <> cardinality(keys) then perform private.aca_fail('TRIAL_USED'); end if;
  return public.billing_me();
end $$;

/* p_amount là giá người mua đang nhìn thấy: giá vừa đổi thì báo lại, không âm thầm thu khác.
   p_key do app sinh cho mỗi lần bấm mua, gửi lại vì mất mạng thì trả đúng đơn cũ */
create or replace function public.billing_order_create(p_market text, p_months int, p_amount bigint, p_terms text, p_key uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me(); f private.billing_flags; list bigint; d private.billing_promos; cost bigint; o private.billing_orders;
begin
  if p_key is null then perform private.aca_fail('BAD_INPUT'); end if;
  perform pg_advisory_xact_lock(hashtextextended('billing:' || me, 0));
  select * into o from private.billing_orders where user_id = me and request_key = p_key;
  if o.id is not null then return private.billing_order_view(o); end if;
  select * into f from private.billing_flags;
  if not f.selling and not coalesce(public.is_admin(), false) then perform private.aca_fail('NOT_SELLING'); end if;
  select amount into list from private.billing_prices where market = p_market and months = p_months and visible;
  if list is null then perform private.aca_fail('NOT_SELLING'); end if;
  if p_terms is distinct from f.terms_version then perform private.aca_fail('TERMS_CHANGED'); end if;
  d := private.billing_promo(me, p_market, p_months, list);
  cost := case when d.id is null then list else private.billing_cut(list, d.kind, d.value) end;
  if p_amount is distinct from cost then perform private.aca_fail('PRICE_CHANGED'); end if;
  if (select count(*) from private.billing_orders where user_id = me and created_at > now() - interval '1 day') >= 10 then perform private.aca_fail('TOO_MANY'); end if;
  -- Mỗi người chỉ có một đơn đang chờ
  update private.billing_orders set status = 'canceled' where user_id = me and status = 'pending';
  insert into private.billing_orders (code, user_id, request_key, market, months, currency, list_amount, amount, promo_id, promo_name, terms_version, expires_at)
    values ('ALG' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), me, p_key, p_market, p_months, private.billing_currency(p_market), list, cost, d.id, d.name, f.terms_version, now() + make_interval(hours => f.order_hours))
    returning * into o;
  return private.billing_order_view(o);
end $$;

create or replace function public.billing_order_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.aca_me(); o private.billing_orders;
begin
  select * into o from private.billing_orders where id = p_id and user_id = me;
  if o.id is null then perform private.aca_fail('NOT_FOUND'); end if;
  return private.billing_order_view(o);
end $$;
create or replace function public.billing_order_cancel(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_me();
begin
  update private.billing_orders set status = 'canceled' where id = p_id and user_id = me and status = 'pending';
  return public.billing_order_get(p_id);
end $$;

-- ---------------------------------------------------------------- Edge Function gọi (service_role)

/* Mở quyền cho một đơn đã đủ tiền */
create or replace function private.billing_pay(p_id uuid, p_ref text) returns void
language plpgsql set search_path = '' as $$
declare o private.billing_orders; g record;
begin
  select * into o from private.billing_orders where id = p_id for update;
  select * into g from private.billing_grant(o.user_id, make_interval(months => o.months));
  update private.billing_orders set status = 'paid', paid_at = now(), starts_at = g.from_, ends_at = g.to_, provider_ref = coalesce(p_ref, provider_ref), note = null where id = p_id;
end $$;

/* Cổng thanh toán báo có tiền. Gọi lại cùng p_event không làm gì thêm.
   Kết quả: paid, short (chưa đủ tiền), extra (trả thêm cho đơn đã xong), no_order, no_user, currency, promo_used, duplicate */
create or replace function public.billing_settle(p_provider text, p_event text, p_code text, p_amount bigint, p_currency text, p_ref text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o private.billing_orders; r text; n int;
begin
  if p_provider not in ('sepay', 'polar') or coalesce(p_event, '') = '' or coalesce(p_amount, 0) <= 0 then perform private.aca_fail('BAD_INPUT'); end if;
  insert into private.billing_events (provider, event_id, code, amount, currency) values (p_provider, left(p_event, 120), left(upper(p_code), 40), p_amount, upper(p_currency)) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('result', 'duplicate'); end if;
  select * into o from private.billing_orders where code = upper(p_code) for update;
  if o.id is null then r := 'no_order';
  elsif o.currency <> upper(coalesce(p_currency, '')) or (o.market = 'VN') <> (p_provider = 'sepay') then r := 'currency';
  elsif o.paid_at is not null then r := 'extra';
  else
    update private.billing_orders set received = received + p_amount, provider_ref = coalesce(left(p_ref, 120), provider_ref) where id = o.id returning * into o;
    if o.user_id is null then r := 'no_user';
    elsif o.received < o.amount then r := 'short';
    elsif o.promo_id is not null and (select first_only from private.billing_promos where id = o.promo_id) and private.billing_paid_before(o.user_id) then r := 'promo_used';
    else perform private.billing_pay(o.id, left(p_ref, 120)); r := 'paid';
    end if;
  end if;
  -- Tiền đã về mà chưa mở quyền được thì chờ quản trị viên xem
  if r in ('no_user', 'short', 'promo_used', 'currency') and o.paid_at is null then update private.billing_orders set status = 'review', note = r where id = o.id; end if;
  update private.billing_events set result = r where provider = p_provider and event_id = left(p_event, 120);
  return jsonb_build_object('result', r);
end $$;

/* Hoàn tiền: trừ phần chưa dùng của đơn, kéo các đơn mua nối sau lên */
create or replace function private.billing_undo(p_id uuid, p_note text) returns boolean
language plpgsql set search_path = '' as $$
declare o private.billing_orders; left_ interval;
begin
  select * into o from private.billing_orders where id = p_id for update;
  if o.id is null or o.status = 'refunded' then return false; end if;
  if o.status = 'paid' and o.user_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('billing:' || o.user_id, 0));
    left_ := greatest(interval '0', o.ends_at - greatest(now(), o.starts_at));
    update private.academy_members set expires_at = expires_at - left_, updated_at = now() where user_id = o.user_id;
    update private.billing_orders set starts_at = starts_at - left_, ends_at = ends_at - left_ where user_id = o.user_id and status = 'paid' and starts_at >= o.ends_at;
  end if;
  update private.billing_orders set status = 'refunded', ends_at = case when ends_at is not null then greatest(starts_at, least(ends_at, now())) end, note = p_note where id = p_id;
  return true;
end $$;
create or replace function public.billing_refunded(p_provider text, p_event text, p_code text, p_amount bigint, p_currency text, p_full boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := 'refund_part'; n int; v uuid;
begin
  insert into private.billing_events (provider, event_id, code, amount, currency) values (p_provider, left(p_event, 120), left(upper(p_code), 40), -p_amount, upper(p_currency)) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('result', 'duplicate'); end if;
  select id into v from private.billing_orders where code = upper(p_code);
  if v is null then r := 'no_order'; elsif p_full then perform private.billing_undo(v, p_provider); r := 'refunded'; end if;
  update private.billing_events set result = r where provider = p_provider and event_id = left(p_event, 120);
  return jsonb_build_object('result', r);
end $$;
/* Số liệu để mở trang thanh toán thẻ; chỉ trả đơn của đúng người hỏi */
create or replace function public.billing_checkout(p_user uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o private.billing_orders; f private.billing_flags;
begin
  select * into o from private.billing_orders where id = p_id and user_id = p_user;
  select * into f from private.billing_flags;
  if o.id is null or o.market <> 'INTL' then perform private.aca_fail('NOT_FOUND'); end if;
  if o.status <> 'pending' or o.expires_at <= now() then perform private.aca_fail('ORDER_CLOSED'); end if;
  if coalesce(f.polar_product, '') = '' then perform private.aca_fail('NOT_SELLING'); end if;
  return jsonb_build_object('code', o.code, 'amount', o.amount, 'currency', lower(o.currency), 'product', f.polar_product);
end $$;

-- ---------------------------------------------------------------- Quản trị

create or replace function public.admin_billing_get() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f private.billing_flags;
begin
  perform private.aca_admin();
  select * into f from private.billing_flags;
  return jsonb_build_object('flags', to_jsonb(f) - 'salt' - 'one', 'missing', to_jsonb(private.billing_missing(f)),
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('market', market, 'months', months, 'amount', amount, 'visible', visible) order by market desc, months), '[]') from private.billing_prices),
    'promos', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('used', (select count(*) from private.billing_orders where promo_id = p.id and paid_at is not null)) order by p.ends_at desc), '[]') from private.billing_promos p),
    'orders', (select coalesce(jsonb_agg(private.billing_order_view(o) || jsonb_build_object('note', o.note, 'ref', o.provider_ref, 'who', coalesce(u.raw_user_meta_data ->> 'username', u.raw_user_meta_data ->> 'full_name', u.email)) order by o.created_at desc), '[]')
      from (select * from private.billing_orders order by status <> 'review', created_at desc limit 100) o left join auth.users u on u.id = o.user_id),
    'stray', (select coalesce(jsonb_agg(to_jsonb(e) order by e.at desc), '[]') from (select * from private.billing_events where result in ('no_order', 'extra', 'currency', 'no_user', 'refund_part') order by at desc limit 50) e),
    'trials', (select count(distinct (starts_at, coalesce(user_id::text, key))) from private.billing_trials),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('what', l.what, 'before', l.before, 'after', l.after, 'at', l.at) order by l.n desc), '[]') from (select * from private.billing_log order by n desc limit 30) l));
end $$;

/* p chỉ gồm phần cần đổi. Bật selling khi còn thiếu điều kiện thì từ chối; đang bán mà bỏ một điều kiện thì tự tắt */
create or replace function public.admin_billing_flags(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); a private.billing_flags; b private.billing_flags;
begin
  if jsonb_typeof(p) is distinct from 'object' or pg_column_size(p) > 6000 or exists (select 1 from jsonb_object_keys(p) k where k not in ('selling', 'trial_on', 'trial_days', 'order_hours', 'terms_version', 'seller', 'bank', 'polar_product', 'checks')) then perform private.aca_fail('BAD_INPUT'); end if;
  select * into a from private.billing_flags for update;
  begin
    b := jsonb_populate_record(a, p);
    if jsonb_typeof(b.seller) <> 'object' or jsonb_typeof(b.bank) <> 'object' or jsonb_typeof(b.checks) <> 'object' then perform private.aca_fail('BAD_INPUT'); end if;
    if b.selling and cardinality(private.billing_missing(b)) > 0 then
      if (p ->> 'selling')::boolean then perform private.aca_fail('NOT_READY'); end if;
      b.selling := false;
    end if;
    update private.billing_flags set selling = b.selling, trial_on = b.trial_on, trial_days = b.trial_days, order_hours = b.order_hours, terms_version = b.terms_version, seller = b.seller, bank = b.bank, polar_product = nullif(btrim(b.polar_product), ''), checks = b.checks;
  exception when data_exception or check_violation or not_null_violation then perform private.aca_fail('BAD_INPUT');
  end;
  insert into private.billing_log (by_user, what, before, after) select me, 'flags', (select jsonb_object_agg(k, to_jsonb(a) -> k) from jsonb_object_keys(p) k), p;
  return public.admin_billing_get();
end $$;

/* p_amount null: bỏ gói */
create or replace function public.admin_billing_price(p_market text, p_months int, p_amount bigint, p_visible boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); old jsonb;
begin
  select jsonb_build_object('market', market, 'months', months, 'amount', amount, 'visible', visible) into old from private.billing_prices where market = p_market and months = p_months;
  if p_amount is null then delete from private.billing_prices where market = p_market and months = p_months;
  else
    begin
      insert into private.billing_prices (market, months, amount, visible) values (p_market, p_months, p_amount, coalesce(p_visible, false))
        on conflict (channel, market, months) do update set amount = excluded.amount, visible = excluded.visible, updated_at = now();
    exception when check_violation or not_null_violation then perform private.aca_fail('BAD_INPUT');
    end;
  end if;
  insert into private.billing_log (by_user, what, before, after) values (me, 'price', old, jsonb_build_object('market', p_market, 'months', p_months, 'amount', p_amount, 'visible', p_visible));
  -- Đổi bảng giá làm thiếu điều kiện (hết gói, hoặc thêm thị trường chưa có cổng) thì ngừng bán
  update private.billing_flags f set selling = false where f.selling and cardinality(private.billing_missing(f)) > 0;
  return public.admin_billing_get();
end $$;

/* Ưu đãi đã có người dùng thì không đổi mức giảm được nữa, chỉ tắt hoặc dời ngày; muốn đổi thì tạo ưu đãi mới */
create or replace function public.admin_billing_promo(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); a private.billing_promos; b private.billing_promos;
begin
  if jsonb_typeof(p) is distinct from 'object' then perform private.aca_fail('BAD_INPUT'); end if;
  begin
    if p ->> 'id' is not null then
      select * into a from private.billing_promos where id = (p ->> 'id')::uuid for update;
      if a.id is null then perform private.aca_fail('NOT_FOUND'); end if;
      b := jsonb_populate_record(a, p);
      if (b.market, b.months, b.kind, b.value) is distinct from (a.market, a.months, a.kind, a.value) and exists (select 1 from private.billing_orders where promo_id = a.id) then perform private.aca_fail('PROMO_LOCKED'); end if;
      update private.billing_promos set name = b.name, market = b.market, months = b.months, kind = b.kind, value = b.value, first_only = b.first_only, starts_at = b.starts_at, ends_at = b.ends_at, max_uses = b.max_uses, active = b.active, updated_at = now() where id = a.id;
    else
      b := jsonb_populate_record(null::private.billing_promos, p);
      insert into private.billing_promos (name, market, months, kind, value, first_only, starts_at, ends_at, max_uses, active)
        values (b.name, b.market, b.months, b.kind, b.value, coalesce(b.first_only, true), b.starts_at, b.ends_at, b.max_uses, coalesce(b.active, false));
    end if;
  exception when data_exception or check_violation or not_null_violation then perform private.aca_fail('BAD_INPUT');
  end;
  insert into private.billing_log (by_user, what, before, after) values (me, 'promo', case when a.id is not null then to_jsonb(a) end, p);
  return public.admin_billing_get();
end $$;

/* confirm: đã đối chiếu thấy tiền; refund: đã trả lại tiền; cancel: bỏ đơn. Bắt buộc ghi lý do */
create or replace function public.admin_billing_order(p_id uuid, p_action text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.aca_admin(); o private.billing_orders;
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then perform private.aca_fail('BAD_INPUT'); end if;
  select * into o from private.billing_orders where id = p_id for update;
  if o.id is null then perform private.aca_fail('NOT_FOUND'); end if;
  if p_action = 'confirm' and o.paid_at is null and o.status <> 'refunded' and o.user_id is not null then perform private.billing_pay(o.id, null);
  elsif p_action = 'refund' and o.status in ('paid', 'review') then perform private.billing_undo(o.id, left(btrim(p_reason), 200));
  elsif p_action = 'cancel' and o.status = 'pending' then update private.billing_orders set status = 'canceled' where id = o.id;
  else perform private.aca_fail('ORDER_CLOSED');
  end if;
  insert into private.billing_log (by_user, what, before, after) values (me, 'order', jsonb_build_object('code', o.code, 'status', o.status), jsonb_build_object('action', p_action, 'reason', left(btrim(p_reason), 200)));
  return public.admin_billing_get();
end $$;

-- Hàm của app: tài khoản đã đăng nhập. Hàm báo tiền: chỉ service_role. Hàm private: không ai gọi thẳng
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname as ns, p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and (p.proname like 'billing\_%' or p.proname like 'admin\_billing\_%')) or (n.nspname = 'private' and p.proname like 'billing\_%') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.name in ('billing_settle', 'billing_refunded', 'billing_checkout') then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.ns = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
    -- Người chưa đăng nhập xem được gói đang bán
    if f.name = 'billing_offer' then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop;
end $$;
