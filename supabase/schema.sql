-- Chạy một lần trong Supabase > SQL Editor. Chạy lại cũng an toàn.

-- Tiến độ học: mỗi tài khoản một dòng, chỉ chủ tài khoản đọc và ghi được
create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 500000)
);
alter table public.progress enable row level security;
revoke all on public.progress from anon, authenticated;
grant select, insert, update on public.progress to authenticated;

drop policy if exists "Doc tien do cua minh" on public.progress;
drop policy if exists "Tao tien do cua minh" on public.progress;
drop policy if exists "Sua tien do cua minh" on public.progress;
create policy "Doc tien do cua minh" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "Tao tien do cua minh" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Sua tien do cua minh" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Người dùng tự xóa tài khoản (App Store bắt buộc); tiến độ bị xóa theo
create or replace function public.delete_own_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- Quản trị viên: danh sách nằm trong schema private, API không đọc và không ghi được.
-- Ghi theo mã tài khoản, không theo email: Confirm email đang tắt nên ai cũng có thể tự nhận một email.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Thời gian dùng app: mỗi phiên một dòng. Rời app quá 30 phút rồi quay lại thì tính là phiên mới
create table if not exists private.app_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  last_at timestamptz not null,
  seconds integer not null check (seconds >= 0)
);
create index if not exists app_sessions_user on private.app_sessions (user_id, last_at desc);
alter table private.app_sessions enable row level security;
revoke all on private.app_sessions from public, anon, authenticated;

-- Thời gian của từng tính năng; tên tính năng nằm trong src/lib/features.ts
create table if not exists private.app_features (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null,
  seconds integer not null default 0 check (seconds >= 0),
  primary key (user_id, feature)
);
alter table private.app_features enable row level security;
revoke all on private.app_features from public, anon, authenticated;

-- App báo số giây vừa dùng, tính từ lần báo thành công trước. Máy chủ không cộng quá thời gian thật đã trôi qua,
-- nên báo trùng hoặc mở hai máy cùng lúc không làm tăng gấp đôi
create or replace function public.usage_beat(p_seconds integer, p_features jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  t timestamptz;
  s integer := least(greatest(coalesce(p_seconds, 0), 0), 14400);
  cur private.app_sessions;
  f record;
  n integer;
begin
  if me is null then
    raise exception 'Chưa đăng nhập' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text || 'usage', 1));
  t := clock_timestamp();
  select * into cur from private.app_sessions where user_id = me order by last_at desc limit 1;
  if cur.id is not null and t - make_interval(secs => s) < cur.last_at + interval '30 minutes' then
    s := least(s, greatest(0, round(extract(epoch from t - cur.last_at)))::integer);
    update private.app_sessions set seconds = seconds + s, last_at = t where id = cur.id;
  else
    insert into private.app_sessions (user_id, started_at, last_at, seconds) values (me, t - make_interval(secs => s), t, s);
  end if;
  -- Các tính năng cộng lại không vượt quá thời gian vừa được tính cho phiên
  if jsonb_typeof(p_features) = 'object' then
    for f in select key, value from jsonb_each(p_features)
      where key in ('learn', 'videos', 'reference', 'practice', 'tactics', 'progress', 'news', 'tournaments', 'friends', 'challenges') and jsonb_typeof(value) = 'number'
    loop
      n := least(s, greatest(0, least(f.value::text::numeric, 14400))::integer);
      continue when n = 0;
      insert into private.app_features (user_id, feature, seconds) values (me, f.key, n)
      on conflict (user_id, feature) do update set seconds = private.app_features.seconds + excluded.seconds;
      s := s - n;
    end loop;
  end if;
end;
$$;
revoke execute on function public.usage_beat(integer, jsonb) from public, anon;
grant execute on function public.usage_beat(integer, jsonb) to authenticated;

-- Danh sách tài khoản đăng ký, mới nhất trước; người khác gọi thì báo lỗi.
-- usage là null khi tài khoản chưa có phiên nào; tháng tính theo giờ Việt Nam
create or replace function public.admin_list_accounts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ quản trị viên xem được danh sách tài khoản' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
      'provider', u.raw_app_meta_data ->> 'provider',
      'created_at', u.created_at,
      'usage', g.usage
    ) order by u.created_at desc), '[]'::jsonb)
    from auth.users u
    left join (
      select a.user_id, jsonb_build_object(
        'sessions', count(*),
        'month', count(*) filter (where a.started_at >= date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'),
        'seconds', sum(a.seconds),
        'days', (
          select count(distinct (d at time zone 'Asia/Ho_Chi_Minh')::date)
          from private.app_sessions x cross join lateral (values (x.started_at), (x.last_at)) v (d) where x.user_id = a.user_id
        ),
        'features', (select coalesce(jsonb_object_agg(q.feature, q.seconds), '{}'::jsonb) from private.app_features q where q.user_id = a.user_id),
        'last_started', (array_agg(a.started_at order by a.last_at desc))[1],
        'last_seconds', (array_agg(a.seconds order by a.last_at desc))[1]
      ) as usage
      from private.app_sessions a group by a.user_id
    ) g on g.user_id = u.id
  );
end;
$$;
revoke execute on function public.admin_list_accounts() from public, anon;
grant execute on function public.admin_list_accounts() to authenticated;

-- Từng phiên sử dụng, cho nút Xuất Excel; mới nhất trước
create or replace function public.admin_usage_sessions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Chỉ quản trị viên xem được thống kê sử dụng' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'started_at', a.started_at, 'last_at', a.last_at, 'seconds', a.seconds) order by a.last_at desc), '[]'::jsonb)
    from (select * from private.app_sessions order by last_at desc limit 50000) a
  );
end;
$$;
revoke execute on function public.admin_usage_sessions() from public, anon;
grant execute on function public.admin_usage_sessions() to authenticated;

-- Kho riêng để app trên điện thoại tải file Excel về; mỗi quản trị viên chỉ đụng được thư mục của mình
do $$
begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit) values ('admin-exports', 'admin-exports', false, 20971520) on conflict (id) do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Quan tri vien xuat file') then
      create policy "Quan tri vien xuat file" on storage.objects for all to authenticated
        using (bucket_id = 'admin-exports' and (select public.is_admin()) and name like (select auth.uid())::text || '/%')
        with check (bucket_id = 'admin-exports' and (select public.is_admin()) and name like (select auth.uid())::text || '/%');
    end if;
  end if;
end $$;
