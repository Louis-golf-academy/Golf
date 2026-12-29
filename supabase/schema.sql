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

-- Danh sách tài khoản đăng ký, mới nhất trước; người khác gọi thì báo lỗi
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
      'created_at', u.created_at
    ) order by u.created_at desc), '[]'::jsonb)
    from auth.users u
  );
end;
$$;
revoke execute on function public.admin_list_accounts() from public, anon;
grant execute on function public.admin_list_accounts() to authenticated;
