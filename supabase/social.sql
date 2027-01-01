-- Bạn bè, chia sẻ và thử thách. Chạy trong Supabase > SQL Editor sau schema.sql. Chạy lại cũng an toàn.
--
-- Mọi bảng nằm trong schema private: API không đọc, không ghi trực tiếp được. App chỉ gọi các hàm ở cuối file,
-- và mỗi hàm tự kiểm tra quyền. Người dùng gọi nhau bằng mã golfer, không bao giờ thấy mã tài khoản hay email.
-- Test: npm run test:social

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- Bảng

-- Công tắc tắt nhanh: update private.social_flags set social = false;
create table if not exists private.social_flags (one boolean primary key default true check (one), social boolean not null default true);
insert into private.social_flags default values on conflict do nothing;

create table if not exists private.golfers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  name text not null,
  -- Trình độ chỉ có khi người dùng đồng ý cho bạn bè thấy
  level text check (level in ('beginner', 'b100', 'b90', 'b80')),
  by_name boolean not null default false,
  terms_at timestamptz not null default now(),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists private.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references private.golfers (user_id) on delete cascade,
  to_id uuid not null references private.golfers (user_id) on delete cascade,
  state text not null default 'pending' check (state in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  check (from_id <> to_id)
);
-- Mỗi cặp chỉ có một lời mời đang chờ, dù ai gửi
create unique index if not exists friend_requests_pair on private.friend_requests (least(from_id, to_id), greatest(from_id, to_id)) where state = 'pending';
create index if not exists friend_requests_to on private.friend_requests (to_id, state);
create index if not exists friend_requests_from on private.friend_requests (from_id, state);

create table if not exists private.friendships (
  a uuid not null references private.golfers (user_id) on delete cascade,
  b uuid not null references private.golfers (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists friendships_b on private.friendships (b);

create table if not exists private.blocks (
  blocker uuid not null references private.golfers (user_id) on delete cascade,
  target uuid not null references private.golfers (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, target)
);
create index if not exists blocks_target on private.blocks (target);

-- Chỉ lưu mã băm của link mời
create table if not exists private.invites (
  hash bytea primary key,
  inviter uuid not null references private.golfers (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz
);
create index if not exists invites_inviter on private.invites (inviter);

create table if not exists private.posts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references private.golfers (user_id) on delete cascade,
  kind text not null check (kind in ('lesson', 'drill', 'sim', 'round')),
  source text,
  data jsonb not null check (pg_column_size(data) < 4000),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_owner on private.posts (owner, created_at desc);
create table if not exists private.cheers (
  post uuid not null references private.posts (id) on delete cascade,
  user_id uuid not null references private.golfers (user_id) on delete cascade,
  primary key (post, user_id)
);

create table if not exists private.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references private.golfers (user_id) on delete set null,
  target uuid not null references private.golfers (user_id) on delete cascade,
  post uuid,
  -- Bản chụp bài bị báo cáo, để vẫn xét được khi chủ bài đã xóa
  snapshot jsonb,
  reason text not null check (reason in ('spam', 'name', 'content', 'harass', 'other')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid,
  outcome text
);

create table if not exists private.challenges (
  id uuid primary key default gen_random_uuid(),
  -- null khi chủ thử thách đã xóa tài khoản
  host uuid references private.golfers (user_id) on delete set null,
  request_key uuid not null,
  kind text not null check (kind in ('sim', 'drill')),
  -- Luật chơi, khóa từ lúc tạo
  config jsonb not null,
  -- Nguồn may rủi của mọi cú đánh. Không bao giờ gửi cho app
  secret text not null default gen_random_uuid()::text || gen_random_uuid()::text,
  status text not null default 'open' check (status in ('open', 'active', 'completed', 'no_contest', 'expired', 'cancelled', 'void')),
  invite_closed boolean not null default false,
  deadline timestamptz not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  note text,
  unique (host, request_key)
);
create index if not exists challenges_due on private.challenges (deadline) where status in ('open', 'active');

create table if not exists private.players (
  id uuid primary key default gen_random_uuid(),
  challenge uuid not null references private.challenges (id) on delete cascade,
  -- null khi người chơi đã xóa tài khoản: điểm tổng được giữ, không còn tên
  user_id uuid references private.golfers (user_id) on delete set null,
  seat int not null,
  status text not null default 'invited' check (status in ('invited', 'accepted', 'declined', 'expired', 'withdrawn', 'playing', 'finished', 'dnf')),
  -- 2D: tổng số gậy. Bài tập: số lần đạt
  score int,
  result jsonb,
  state jsonb,
  version int not null default 0,
  started_at timestamptz,
  finished_at timestamptz,
  unique (challenge, user_id)
);
create index if not exists players_user on private.players (user_id);

-- Nhật ký từng lệnh đánh: đủ để tính lại cả lượt
create table if not exists private.moves (
  player uuid not null references private.players (id) on delete cascade,
  seq int not null,
  command uuid not null,
  input jsonb not null,
  output jsonb not null,
  created_at timestamptz not null default now(),
  primary key (player, seq),
  unique (player, command)
);

create table if not exists private.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references private.golfers (user_id) on delete cascade,
  kind text not null,
  actor uuid references private.golfers (user_id) on delete cascade,
  entity uuid,
  dedupe text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  unique (user_id, dedupe)
);
create index if not exists notices_user on private.notices (user_id, created_at desc);

create table if not exists private.usage_log (user_id uuid not null references auth.users (id) on delete cascade, kind text not null, at timestamptz not null default clock_timestamp());
create index if not exists usage_log_user on private.usage_log (user_id, kind, at);

do $$
declare t text;
begin
  foreach t in array array['social_flags', 'golfers', 'friend_requests', 'friendships', 'blocks', 'invites', 'posts', 'cheers', 'reports', 'challenges', 'players', 'moves', 'notices', 'usage_log'] loop
    execute format('alter table private.%I enable row level security', t);
    execute format('revoke all on private.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Hàm nội bộ

create or replace function private.fail(code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', code using errcode = 'P0001';
end $$;

/* Người đang gọi, đã có hồ sơ bạn bè và chưa bị khóa */
create or replace function private.me() returns uuid
language plpgsql stable set search_path = '' as $$
declare g private.golfers;
begin
  if not (select social from private.social_flags) then perform private.fail('OFF'); end if;
  select * into g from private.golfers where user_id = auth.uid();
  if g.user_id is null then perform private.fail('NO_PROFILE'); end if;
  if g.banned then perform private.fail('BANNED'); end if;
  return g.user_id;
end $$;

create or replace function private.throttle(who uuid, what text, most int, per interval) returns void
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(who::text || what, 1));
  delete from private.usage_log where user_id = who and kind = what and at < clock_timestamp() - interval '1 day';
  if (select count(*) from private.usage_log where user_id = who and kind = what and at > clock_timestamp() - per) >= most then
    perform private.fail('TOO_MANY');
  end if;
  insert into private.usage_log (user_id, kind) values (who, what);
end $$;

create or replace function private.blocked(x uuid, y uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.blocks where (blocker = x and target = y) or (blocker = y and target = x));
$$;
create or replace function private.friends(x uuid, y uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.friendships where a = least(x, y) and b = greatest(x, y));
$$;
/* Khóa theo cặp, để hai người bấm cùng lúc không tạo trùng */
create or replace function private.lock_pair(x uuid, y uuid) returns void
language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(least(x, y)::text || greatest(x, y)::text, 0));
$$;

create or replace function private.card(who uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('code', code, 'name', name) from private.golfers where user_id = who;
$$;

create or replace function private.notify(who uuid, what text, by_whom uuid, about uuid, key text) returns void
language sql set search_path = '' as $$
  insert into private.notices (user_id, kind, actor, entity, dedupe)
  select who, what, by_whom, about, key
  where who is not null and (by_whom is null or not private.blocked(who, by_whom))
  on conflict (user_id, dedupe) do nothing;
$$;

create or replace function private.befriend(x uuid, y uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from private.friendships where a = x or b = x) >= 500 or (select count(*) from private.friendships where a = y or b = y) >= 500 then
    perform private.fail('FRIENDS_FULL');
  end if;
  insert into private.friendships (a, b) values (least(x, y), greatest(x, y)) on conflict do nothing;
  update private.friend_requests set state = 'accepted'
  where state = 'pending' and least(from_id, to_id) = least(x, y) and greatest(from_id, to_id) = greatest(x, y);
end $$;

/* Mã golfer hợp lệ mà người gọi được phép thấy; bị chặn thì trả lời như không tồn tại */
create or replace function private.find(me uuid, wanted text) returns uuid
language plpgsql stable set search_path = '' as $$
declare found uuid;
begin
  select user_id into found from private.golfers where code = upper(btrim(wanted)) and not banned;
  if found is null or private.blocked(me, found) then perform private.fail('NOT_FOUND'); end if;
  return found;
end $$;

/* Các hố dùng để thi đấu và par của từng hố; phải khớp src/sim/longbien.ts (có test) */
create or replace function private.pars() returns jsonb language sql immutable set search_path = '' as $$
  select '{"lb-1a":4,"lb-2a":4,"lb-3a":4,"lb-4a":3,"lb-5a":5,"lb-6a":3,"lb-7a":4,"lb-8a":4,"lb-9a":5}'::jsonb;
$$;
/* Bài tập được thách đấu: tổng số lần và mức đạt; phải khớp src/content/drills.ts (có test) */
create or replace function private.drills() returns jsonb language sql immutable set search_path = '' as $$
  select '{"setup":[8,10],"half-swing":[7,10],"towel":[7,10],"short-iron":[7,10],"iron-7":[6,10],"distance":[5,10],"hybrid":[6,10],"wood":[5,10],"tee":[6,10],"driver-finish":[8,10],"chip-10":[7,10],"pitch-20":[5,10],"putt-1m":[7,10],"lag-putt":[5,9]}'::jsonb;
$$;

/* Chốt một thử thách nếu đã đến lúc. Gọi bao nhiêu lần cũng chỉ chốt một lần */
create or replace function private.settle(cid uuid) returns void
language plpgsql set search_path = '' as $$
declare
  c private.challenges;
  late boolean;
  joined int;
  waiting int;
  done int;
  quit int;
  final text;
  p record;
begin
  select * into c from private.challenges where id = cid for update;
  if c.id is null or c.status not in ('open', 'active') then return; end if;
  late := clock_timestamp() >= c.deadline;
  -- Người đã xóa tài khoản không thể chơi tiếp
  update private.players set status = case status when 'invited' then 'expired' else 'dnf' end where challenge = cid and user_id is null and status in ('invited', 'accepted', 'playing');
  if late or c.invite_closed then update private.players set status = 'expired' where challenge = cid and status = 'invited'; end if;
  select count(*) filter (where status in ('accepted', 'playing', 'finished', 'dnf')), count(*) filter (where status = 'invited') into joined, waiting from private.players where challenge = cid;
  if joined + waiting < 2 or (late and joined < 2) then
    final := 'expired';
  else
    if late then update private.players set status = 'dnf', finished_at = c.deadline where challenge = cid and status in ('accepted', 'playing'); end if;
    if exists (select 1 from private.players where challenge = cid and status in ('invited', 'accepted', 'playing')) then return; end if;
    select count(*) filter (where status = 'finished'), count(*) filter (where status = 'dnf' and started_at is not null) into done, quit from private.players where challenge = cid;
    -- Một người chơi xong, người kia đã vào chơi rồi bỏ: vẫn có kết quả, để bỏ cuộc không thành cách tránh thua
    final := case when done >= 2 or (done = 1 and quit >= 1) then 'completed' else 'no_contest' end;
  end if;
  update private.challenges set status = final, closed_at = least(clock_timestamp(), c.deadline) where id = cid;
  for p in select user_id from private.players where challenge = cid and status in ('accepted', 'finished', 'dnf') loop
    perform private.notify(p.user_id, 'challenge_' || final, null, cid, 'done:' || cid);
  end loop;
end $$;

/* Chạy định kỳ: chốt thử thách quá hạn, nhắc hạn, dọn lời mời cũ */
create or replace function private.social_tick() returns void
language plpgsql set search_path = '' as $$
declare r record;
begin
  update private.friend_requests set state = 'expired' where state = 'pending' and expires_at <= now();
  for r in select id from private.challenges where status in ('open', 'active') and deadline <= now() loop
    perform private.settle(r.id);
  end loop;
  for r in
    select p.user_id, c.id, case when c.deadline <= now() + interval '1 hour' then '1' else '12' end as hours
    from private.challenges c join private.players p on p.challenge = c.id
    where c.status in ('open', 'active') and c.deadline <= now() + interval '12 hours' and p.status in ('accepted', 'playing')
  loop
    perform private.notify(r.user_id, 'deadline_' || r.hours, null, r.id, 'deadline' || r.hours || ':' || r.id);
  end loop;
end $$;

/* Bảng điểm một thử thách theo mắt của `me`: điểm người khác chỉ hiện khi đã chốt */
create or replace function private.view_challenge(me uuid, cid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'config', c.config, 'status', c.status, 'deadline', c.deadline, 'created', c.created_at,
    'closed', c.closed_at, 'inviteClosed', c.invite_closed, 'host', c.host is not distinct from me, 'note', c.note,
    'started', exists (select 1 from private.players where challenge = cid and started_at is not null),
    'joined', (select count(*) from private.players where challenge = cid and status in ('accepted', 'playing', 'finished', 'dnf')),
    'players', (
      select jsonb_agg(jsonb_build_object(
        'me', p.user_id is not distinct from me,
        'host', p.seat = 0,
        'name', case when p.user_id is null then 'Tài khoản đã xóa' when private.blocked(me, p.user_id) then 'Golfer' else g.name end,
        'code', case when p.user_id is null or private.blocked(me, p.user_id) then null else g.code end,
        'status', p.status,
        'holes', coalesce(jsonb_array_length(p.state -> 'done'), 0),
        'score', case when c.status in ('completed', 'no_contest') or p.user_id = me then p.score end,
        'result', case when c.status in ('completed', 'no_contest') or p.user_id = me then p.result end
      ) order by p.seat)
      from private.players p left join private.golfers g on g.user_id = p.user_id where p.challenge = cid
    )
  )
  from private.challenges c where c.id = cid;
$$;

create or replace function private.view_post(me uuid, pid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'by', private.card(p.owner), 'mine', p.owner = me, 'kind', p.kind, 'data', p.data, 'shared', p.shared, 'at', p.created_at,
    'cheers', (select count(*) from private.cheers x where x.post = p.id and not private.blocked(me, x.user_id)),
    'cheered', exists (select 1 from private.cheers x where x.post = p.id and x.user_id = me))
  from private.posts p where p.id = pid;
$$;
create or replace function private.can_see(me uuid, p private.posts) returns boolean
language sql stable set search_path = '' as $$
  select p.owner = me or (p.shared and private.friends(me, p.owner) and not private.blocked(me, p.owner) and not (select banned from private.golfers where user_id = p.owner));
$$;

/* Khóa thử thách, chốt nếu quá hạn, và chỉ cho người trong cuộc đi tiếp */
create or replace function private.enter(me uuid, cid uuid) returns private.players
language plpgsql set search_path = '' as $$
declare p private.players;
begin
  perform 1 from private.challenges where id = cid for update;
  perform private.settle(cid);
  select * into p from private.players where challenge = cid and user_id = me;
  if p.id is null then perform private.fail('NOT_FOUND'); end if;
  return p;
end $$;

-- ---------------------------------------------------------------- Hồ sơ và trang Bạn bè

create or replace function public.social_me() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g private.golfers;
begin
  if not (select social from private.social_flags) then return '{"off": true}'; end if;
  select * into g from private.golfers where user_id = auth.uid();
  if g.user_id is null then return '{"profile": null}'; end if;
  return jsonb_build_object(
    'profile', jsonb_build_object('code', g.code, 'name', g.name, 'level', g.level, 'byName', g.by_name, 'banned', g.banned),
    'requests', (select count(*) from private.friend_requests r where r.to_id = g.user_id and r.state = 'pending' and r.expires_at > now()),
    'invites', (select count(*) from private.players p join private.challenges c on c.id = p.challenge where p.user_id = g.user_id and p.status = 'invited' and c.status in ('open', 'active') and c.deadline > now()),
    'unseen', (select count(*) from private.notices n where n.user_id = g.user_id and n.seen_at is null)
  );
end $$;

create or replace function public.golfer_save(p_name text, p_level text, p_by_name boolean, p_terms boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  clean text := btrim(regexp_replace(regexp_replace(normalize(coalesce(p_name, ''), NFC), '[[:cntrl:]\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]', '', 'g'), '\s+', ' ', 'g'));
  letters constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
begin
  if uid is null then perform private.fail('SIGN_IN'); end if;
  if not (select social from private.social_flags) then perform private.fail('OFF'); end if;
  if length(clean) not between 2 and 30 or clean !~ '[[:alpha:]]' then perform private.fail('BAD_NAME'); end if;
  -- Tên không được chứa email, link hay số điện thoại
  if clean ~ '[@<>/\\]' or regexp_replace(clean, '[ .-]', '', 'g') ~ '[0-9]{6}' then perform private.fail('NAME_CONTACT'); end if;
  if exists (select 1 from private.golfers where user_id = uid) then
    update private.golfers set name = clean, level = p_level, by_name = coalesce(p_by_name, false) where user_id = uid;
    return public.social_me();
  end if;
  if p_terms is not true then perform private.fail('TERMS'); end if;
  loop
    begin
      insert into private.golfers (user_id, code, name, level, by_name)
      values (uid, 'AL-' || (select string_agg(substr(letters, 1 + floor(random() * length(letters))::int, 1), '') from generate_series(1, 6)), clean, p_level, coalesce(p_by_name, false))
      on conflict (user_id) do nothing;
      exit;
    exception when unique_violation then null; -- trùng mã golfer thì bốc lại
    end;
  end loop;
  return public.social_me();
end $$;

create or replace function public.social_home() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r record;
begin
  for r in select c.id from private.challenges c join private.players p on p.challenge = c.id where p.user_id = me and c.status in ('open', 'active') and c.deadline <= now() loop
    perform private.settle(r.id);
  end loop;
  return jsonb_build_object(
    'incoming', (select coalesce(jsonb_agg(private.card(q.from_id) || jsonb_build_object('id', q.id, 'expires', q.expires_at) order by q.expires_at), '[]') from private.friend_requests q where q.to_id = me and q.state = 'pending' and q.expires_at > now()),
    'outgoing', (select coalesce(jsonb_agg(private.card(q.to_id) || jsonb_build_object('id', q.id, 'expires', q.expires_at) order by q.expires_at), '[]') from private.friend_requests q where q.from_id = me and q.state = 'pending' and q.expires_at > now()),
    'friends', (
      select coalesce(jsonb_agg(jsonb_build_object('code', g.code, 'name', g.name, 'level', g.level) order by lower(g.name)), '[]')
      from private.friendships f join private.golfers g on g.user_id = case when f.a = me then f.b else f.a end where f.a = me or f.b = me),
    'challenges', (
      select coalesce(jsonb_agg(private.view_challenge(me, c.id) order by (p.status = 'invited') desc, c.deadline), '[]')
      from private.challenges c join private.players p on p.challenge = c.id
      where p.user_id = me and c.status in ('open', 'active') and p.status in ('invited', 'accepted', 'playing', 'finished', 'dnf'))
  );
end $$;

create or replace function public.golfer_view(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid := private.find(me, p_code); g private.golfers;
begin
  if not private.friends(me, who) then perform private.fail('NOT_FOUND'); end if;
  select * into g from private.golfers where user_id = who;
  return jsonb_build_object('code', g.code, 'name', g.name, 'level', g.level,
    'since', (select created_at from private.friendships where a = least(me, who) and b = greatest(me, who)),
    'played', (select count(*) from private.challenges c where c.status = 'completed' and exists (select 1 from private.players where challenge = c.id and user_id = me and status = 'finished') and exists (select 1 from private.players where challenge = c.id and user_id = who and status = 'finished')),
    'posts', (select coalesce(jsonb_agg(private.view_post(me, x.id) order by x.created_at desc), '[]') from (select id, created_at from private.posts where owner = who and shared order by created_at desc limit 20) x));
end $$;

-- ---------------------------------------------------------------- Tìm, mời, kết bạn, chặn, báo cáo

/* Tìm đúng mã, hoặc tìm theo tên trong số người đã bật cho tìm theo tên */
-- Gõ không dấu vẫn tìm ra: "duong" ra "Dương Lê"
create or replace function private.fold(s text) returns text language sql immutable set search_path = '' as $$
  select replace(regexp_replace(lower(normalize(s, NFD)), '[\u0300-\u036f]', '', 'g'), 'đ', 'd') $$;

create or replace function public.golfer_find(p_query text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); q text := btrim(coalesce(p_query, '')); as_code text;
begin
  perform private.throttle(me, 'find', 20, interval '10 minutes');
  as_code := upper(regexp_replace(q, '\s', '', 'g'));
  if as_code ~ '^[2-9A-HJKMNP-Z]{6}$' then as_code := 'AL-' || as_code; end if;
  return (
    select coalesce(jsonb_agg(private.card(x.user_id) || jsonb_build_object('relation',
      case when private.friends(me, x.user_id) then 'friend'
        when exists (select 1 from private.friend_requests r where r.state = 'pending' and r.expires_at > now() and r.from_id = me and r.to_id = x.user_id) then 'sent'
        when exists (select 1 from private.friend_requests r where r.state = 'pending' and r.expires_at > now() and r.from_id = x.user_id and r.to_id = me) then 'received'
        when x.user_id = me then 'self' else 'none' end)), '[]')
    from (
      select g.user_id from private.golfers g
      where not g.banned and not private.blocked(me, g.user_id)
        and (g.code = as_code or (g.by_name and g.user_id <> me and length(q) >= 3 and strpos(' ' || private.fold(g.name), ' ' || private.fold(q)) > 0))
      order by (g.code = as_code) desc, g.name limit 5) x
  );
end $$;

create or replace function public.friend_ask(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid := private.find(me, p_code); r private.friend_requests; rid uuid;
begin
  if who = me then perform private.fail('SELF'); end if;
  perform private.lock_pair(me, who);
  if private.friends(me, who) then return '{"state": "friend"}'; end if;
  update private.friend_requests set state = 'expired' where state = 'pending' and expires_at <= now() and least(from_id, to_id) = least(me, who) and greatest(from_id, to_id) = greatest(me, who);
  select * into r from private.friend_requests where state = 'pending' and least(from_id, to_id) = least(me, who) and greatest(from_id, to_id) = greatest(me, who);
  -- Gửi lại thì giữ lời mời cũ; bạn kia đã mời trước thì chỉ vào lời mời đó
  if r.id is not null then return jsonb_build_object('state', case when r.from_id = me then 'sent' else 'received' end, 'id', r.id); end if;
  perform private.throttle(me, 'ask', 20, interval '1 day');
  insert into private.friend_requests (from_id, to_id) values (me, who) returning id into rid;
  perform private.notify(who, 'friend_ask', me, rid, 'ask:' || rid);
  return jsonb_build_object('state', 'sent', 'id', rid);
end $$;

create or replace function public.friend_answer(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r private.friend_requests;
begin
  select * into r from private.friend_requests where id = p_id and to_id = me;
  if r.id is null or private.blocked(me, r.from_id) then perform private.fail('NOT_FOUND'); end if;
  perform private.lock_pair(me, r.from_id);
  select * into r from private.friend_requests where id = p_id for update;
  if r.state = 'accepted' and p_accept then return; end if;
  if r.state <> 'pending' or r.expires_at <= now() then perform private.fail('REQUEST_GONE'); end if;
  if p_accept then
    perform private.befriend(me, r.from_id);
    perform private.notify(r.from_id, 'friend_accept', me, r.id, 'accept:' || r.id);
  else
    update private.friend_requests set state = 'declined' where id = p_id;
  end if;
end $$;

create or replace function public.friend_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  update private.friend_requests set state = 'cancelled' where id = p_id and from_id = me and state = 'pending';
  if not found then perform private.fail('REQUEST_GONE'); end if;
  delete from private.notices where dedupe = 'ask:' || p_id;
end $$;

create or replace function public.friend_remove(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid := private.find(me, p_code);
begin
  perform private.lock_pair(me, who);
  delete from private.friendships where a = least(me, who) and b = greatest(me, who);
end $$;

create or replace function public.golfer_block(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid; r record;
begin
  select user_id into who from private.golfers where code = upper(btrim(p_code));
  if who is null then perform private.fail('NOT_FOUND'); end if;
  if who = me then perform private.fail('SELF'); end if;
  perform private.lock_pair(me, who);
  insert into private.blocks (blocker, target) values (me, who) on conflict do nothing;
  delete from private.friendships where a = least(me, who) and b = greatest(me, who);
  update private.friend_requests set state = 'cancelled' where state = 'pending' and least(from_id, to_id) = least(me, who) and greatest(from_id, to_id) = greatest(me, who);
  delete from private.notices where (user_id = me and actor = who) or (user_id = who and actor = me);
  delete from private.cheers x using private.posts p where p.id = x.post and ((p.owner = me and x.user_id = who) or (p.owner = who and x.user_id = me));
  -- Hủy lời mời thi đấu giữa hai người; trận đã nhận thì giữ, để không làm mất điểm của người khác
  for r in
    select c.id, p.id as player from private.challenges c join private.players p on p.challenge = c.id
    where c.status in ('open', 'active') and p.status = 'invited' and ((c.host = me and p.user_id = who) or (c.host = who and p.user_id = me)) order by c.id
  loop
    perform 1 from private.challenges where id = r.id for update;
    update private.players set status = 'expired' where id = r.player and status = 'invited';
    perform private.settle(r.id);
  end loop;
end $$;

create or replace function public.golfer_unblock(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  delete from private.blocks b using private.golfers g where b.blocker = me and b.target = g.user_id and g.code = upper(btrim(p_code));
end $$;
create or replace function public.golfer_blocked() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  return (select coalesce(jsonb_agg(private.card(target) order by created_at desc), '[]') from private.blocks where blocker = me);
end $$;

/* Báo cáo một golfer, hoặc một bài mà mình đang xem được */
create or replace function public.golfer_report(p_code text, p_post uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); who uuid; x private.posts;
begin
  if p_post is not null then
    select * into x from private.posts where id = p_post;
    if x.id is null or not private.can_see(me, x) then perform private.fail('NOT_FOUND'); end if;
    who := x.owner;
  else
    select user_id into who from private.golfers where code = upper(btrim(p_code));
  end if;
  if who is null or who = me then perform private.fail('NOT_FOUND'); end if;
  perform private.throttle(me, 'report', 10, interval '1 day');
  insert into private.reports (reporter, target, post, snapshot, reason) values (me, who, p_post, jsonb_build_object('name', (select name from private.golfers where user_id = who), 'kind', x.kind, 'data', x.data), p_reason);
end $$;

/* Link mời: mỗi người một link còn hiệu lực, tạo link mới thì link cũ hết dùng được */
create or replace function public.invite_create() returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.throttle(me, 'invite', 20, interval '1 day');
  update private.invites set revoked_at = now() where inviter = me and revoked_at is null;
  insert into private.invites (hash, inviter) values (sha256(convert_to(token, 'UTF8')), me);
  return token;
end $$;
create or replace function public.invite_revoke() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.invites set revoked_at = now() where inviter = private.me() and revoked_at is null;
end $$;

/* p_accept = false: chỉ xem ai mời. true: đồng ý kết bạn. Người mời đã đồng ý khi gửi link */
create or replace function public.invite_open(p_token text, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); i private.invites; relation text;
begin
  perform private.throttle(me, 'open', 30, interval '10 minutes');
  select * into i from private.invites where hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  if i.hash is null or private.blocked(me, i.inviter) or (select banned from private.golfers where user_id = i.inviter) then return '{"state": "invalid"}'; end if;
  if i.inviter = me then return '{"state": "self"}'; end if;
  if private.friends(me, i.inviter) then return jsonb_build_object('state', 'friend', 'by', private.card(i.inviter)); end if;
  if i.revoked_at is not null then return '{"state": "revoked"}'; end if;
  if i.expires_at <= now() then return '{"state": "expired"}'; end if;
  if not p_accept then return jsonb_build_object('state', 'ok', 'by', private.card(i.inviter)); end if;
  perform private.lock_pair(me, i.inviter);
  if private.blocked(me, i.inviter) then return '{"state": "invalid"}'; end if;
  perform private.befriend(me, i.inviter);
  perform private.notify(i.inviter, 'friend_accept', me, null, 'link:' || me || ':' || now());
  return jsonb_build_object('state', 'friend', 'by', private.card(i.inviter));
end $$;

-- ---------------------------------------------------------------- Chia sẻ và cổ vũ

create or replace function private.int_in(v jsonb, lo int, hi int) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric = trunc((v #>> '{}')::numeric) and (v #>> '{}')::numeric between lo and hi else false end;
$$;

create or replace function public.post_create(p_kind text, p_data jsonb, p_shared boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.me();
  d jsonb := coalesce(p_data, '{}');
  clean jsonb;
  src text;
  drill jsonb;
  p private.players;
  c private.challenges;
  day date;
  strokes jsonb;
  total int;
  pid uuid;
begin
  if p_kind = 'lesson' then
    if not coalesce(private.int_in(d -> 'lesson', 1, 12), false) then perform private.fail('BAD_INPUT'); end if;
    clean := jsonb_build_object('lesson', d -> 'lesson');
    src := d ->> 'lesson';
  elsif p_kind = 'drill' then
    drill := private.drills() -> (d ->> 'drill');
    if drill is null or not coalesce(private.int_in(d -> 'hit', 0, (drill ->> 1)::int), false) then perform private.fail('BAD_INPUT'); end if;
    clean := jsonb_build_object('drill', d ->> 'drill', 'hit', d -> 'hit', 'of', drill -> 1);
    src := (d ->> 'drill') || ':' || (d ->> 'date');
  elsif p_kind = 'sim' then
    -- Kết quả thi đấu lấy từ máy chủ, không nhận điểm do app gửi
    select * into c from private.challenges where id = (d ->> 'challenge')::uuid;
    select * into p from private.players where challenge = c.id and user_id = me;
    if p.id is null or p.status <> 'finished' or c.status not in ('completed', 'no_contest') then perform private.fail('NOT_FOUND'); end if;
    if c.kind = 'drill' then
      p_kind := 'drill';
      clean := jsonb_build_object('drill', c.config ->> 'drill', 'hit', p.score, 'of', c.config -> 'of');
    else
      clean := jsonb_build_object('holes', p.result -> 'holes', 'strokes', p.score, 'tee', c.config -> 'tee');
    end if;
    src := c.id::text;
  elsif p_kind = 'round' then
    begin
      day := (d ->> 'date')::date;
    exception when others then perform private.fail('BAD_INPUT');
    end;
    strokes := d -> 'strokes';
    if day is null or day > (now() at time zone 'UTC')::date + 1 or day < date '1990-01-01'
      or length(btrim(coalesce(d ->> 'course', ''))) not between 2 and 60 or d ->> 'course' ~ '[@<>]|https?:' or length(coalesce(d ->> 'tee', '')) > 20 or coalesce(d ->> 'tee', '') ~ '[@<>]|https?:'
      or not coalesce(private.int_in(d -> 'holes', 1, 18), false) then perform private.fail('BAD_INPUT'); end if;
    if jsonb_typeof(strokes) = 'array' then
      if jsonb_array_length(strokes) <> (d ->> 'holes')::int or exists (select 1 from jsonb_array_elements(strokes) s where not private.int_in(s, 1, 20)) then perform private.fail('BAD_SCORE'); end if;
      select sum((s #>> '{}')::int) into total from jsonb_array_elements(strokes) s;
      if d ? 'total' and d -> 'total' is distinct from to_jsonb(total) then perform private.fail('BAD_TOTAL'); end if;
    else
      strokes := null;
      if not coalesce(private.int_in(d -> 'total', (d ->> 'holes')::int, 20 * (d ->> 'holes')::int), false) then perform private.fail('BAD_SCORE'); end if;
      total := (d ->> 'total')::int;
    end if;
    if d -> 'par' is not null and d -> 'par' <> 'null' and not coalesce(private.int_in(d -> 'par', 3 * (d ->> 'holes')::int, 6 * (d ->> 'holes')::int), false) then perform private.fail('BAD_INPUT'); end if;
    clean := jsonb_strip_nulls(jsonb_build_object('course', btrim(d ->> 'course'), 'date', day, 'tee', nullif(btrim(d ->> 'tee'), ''), 'holes', d -> 'holes', 'strokes', strokes, 'total', total, 'par', d -> 'par'));
  else
    perform private.fail('BAD_INPUT');
  end if;
  perform private.throttle(me, 'post', 30, interval '1 day');
  insert into private.posts (owner, kind, source, data, shared) values (me, p_kind, src, clean, coalesce(p_shared, false)) returning id into pid;
  return private.view_post(me, pid);
end $$;

create or replace function public.post_share(p_id uuid, p_shared boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.posts set shared = p_shared where id = p_id and owner = private.me();
  if not found then perform private.fail('NOT_FOUND'); end if;
end $$;
create or replace function public.post_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.posts where id = p_id and owner = private.me();
end $$;

create or replace function public.post_cheer(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); x private.posts;
begin
  select * into x from private.posts where id = p_id;
  if x.id is null or x.owner = me or not private.can_see(me, x) then perform private.fail('NOT_FOUND'); end if;
  if not p_on then
    delete from private.cheers where post = p_id and user_id = me;
    return;
  end if;
  insert into private.cheers (post, user_id) values (p_id, me) on conflict do nothing;
  -- Gộp mọi lượt cổ vũ của một bài vào một thông báo
  if found then perform private.notify(x.owner, 'cheer', me, p_id, 'cheer:' || p_id); end if;
end $$;

/* p_mine: bài của mình (kể cả riêng tư); không thì bài bạn bè chia sẻ cho mình */
create or replace function public.post_feed(p_mine boolean, p_before timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  return (select coalesce(jsonb_agg(private.view_post(me, x.id) order by x.created_at desc), '[]') from (
    select p.id, p.created_at from private.posts p
    where (p_before is null or p.created_at < p_before)
      and case when p_mine then p.owner = me else p.owner <> me and private.can_see(me, p) end
    order by p.created_at desc limit 20) x);
end $$;

-- ---------------------------------------------------------------- Thông báo trong app

create or replace function public.notice_list() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); out jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'by', case when n.actor is null or private.blocked(me, n.actor) then null else private.card(n.actor) end, 'entity', n.entity, 'at', n.created_at, 'seen', n.seen_at is not null,
    'cheers', case when n.kind = 'cheer' then (select count(*) from private.cheers where post = n.entity) end) order by n.created_at desc), '[]')
  into out from (select * from private.notices where user_id = me order by created_at desc limit 50) n;
  update private.notices set seen_at = now() where user_id = me and seen_at is null;
  return out;
end $$;

-- ---------------------------------------------------------------- Thử thách

/* Tạo và nhận thách đấu dành cho thành viên khi công tắc giới hạn đang bật. Quyền nằm ở academy.sql, chưa cài file đó thì mở cho mọi người */
create or replace function private.members_only(p_user uuid) returns void
language plpgsql stable set search_path = '' as $$
declare ok boolean := true;
begin
  if to_regprocedure('private.aca_full(uuid)') is not null then execute 'select private.aca_full($1)' into ok using p_user; end if;
  if not coalesce(ok, true) then perform private.fail('MEMBERS'); end if;
end $$;
revoke execute on function private.members_only(uuid) from public, anon, authenticated;

create or replace function public.challenge_create(p_key uuid, p_kind text, p_setup jsonb, p_codes text[], p_hours int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.me();
  cid uuid;
  cfg jsonb;
  who uuid;
  members uuid[] := '{}';
  one text;
  holes jsonb := p_setup -> 'holes';
  drill jsonb;
begin
  -- Bấm gửi hai lần thì trả lại đúng thử thách đã tạo
  perform pg_advisory_xact_lock(hashtextextended(me::text || p_key::text, 2));
  select id into cid from private.challenges where host = me and request_key = p_key;
  if cid is not null then return private.view_challenge(me, cid); end if;
  perform private.members_only(me);

  if p_hours is null or p_hours not in (24, 48, 72) then perform private.fail('BAD_INPUT'); end if;
  if coalesce(array_length(p_codes, 1), 0) not between 1 and 3 then perform private.fail('BAD_PLAYERS'); end if;
  foreach one in array p_codes loop
    who := private.find(me, one);
    if who = me or who = any (members) then perform private.fail('BAD_PLAYERS'); end if;
    if not private.friends(me, who) then perform private.fail('NOT_FRIEND'); end if;
    members := members || who;
  end loop;

  if p_kind = 'sim' then
    if not coalesce(private.int_in(p_setup -> 'tee', 0, 3), false) or jsonb_typeof(holes) is distinct from 'array'
      or not (holes in ('["lb-1a","lb-2a","lb-3a"]'::jsonb, '["lb-4a","lb-5a","lb-6a"]'::jsonb, '["lb-7a","lb-8a","lb-9a"]'::jsonb) or (jsonb_array_length(holes) = 1 and jsonb_typeof(holes -> 0) = 'string' and private.pars() ? (holes ->> 0)))
    then perform private.fail('COURSE_UNAVAILABLE'); end if;
    cfg := jsonb_build_object('holes', holes, 'tee', p_setup -> 'tee', 'engine', 1,
      -- bar: thi đấu có thanh giữ và thả lực như khi chơi một mình. Đổi thành false thì mọi cú đều đúng lực
      'bar', true,
      'winds', (select jsonb_agg(jsonb_build_object('speed', 4 + floor(random() * 11)::int, 'to', 15 * floor(random() * 24)::int)) from jsonb_array_elements(holes)));
  elsif p_kind = 'drill' then
    drill := private.drills() -> (p_setup ->> 'drill');
    if drill is null then perform private.fail('BAD_INPUT'); end if;
    cfg := jsonb_build_object('drill', p_setup ->> 'drill', 'target', drill -> 0, 'of', drill -> 1);
  else
    perform private.fail('BAD_INPUT');
  end if;

  perform private.throttle(me, 'challenge', 20, interval '1 day');
  insert into private.challenges (host, request_key, kind, config, deadline) values (me, p_key, p_kind, cfg, now() + make_interval(hours => p_hours)) returning id into cid;
  insert into private.players (challenge, user_id, seat, status) values (cid, me, 0, 'accepted');
  for i in 1 .. array_length(members, 1) loop
    insert into private.players (challenge, user_id, seat) values (cid, members[i], i);
    perform private.notify(members[i], 'challenge_ask', me, cid, 'challenge:' || cid);
  end loop;
  return private.view_challenge(me, cid);
end $$;

create or replace function public.challenge_get(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  perform private.enter(me, p_id);
  return private.view_challenge(me, p_id);
end $$;

create or replace function public.challenge_history(p_before timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  return (select coalesce(jsonb_agg(private.view_challenge(me, x.id) order by x.created_at desc), '[]') from (
    select c.id, c.created_at from private.challenges c join private.players p on p.challenge = c.id
    where p.user_id = me and c.status not in ('open', 'active') and p.status not in ('declined', 'expired') and (p_before is null or c.created_at < p_before)
    order by c.created_at desc limit 20) x);
end $$;

create or replace function public.challenge_answer(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); p private.players := private.enter(me, p_id); c private.challenges;
begin
  select * into c from private.challenges where id = p_id;
  if p.status = 'accepted' and p_accept then return private.view_challenge(me, p_id); end if;
  if c.status not in ('open', 'active') or c.invite_closed or p.status <> 'invited' then perform private.fail('CHALLENGE_CLOSED'); end if;
  if p_accept then perform private.members_only(me); end if;
  update private.players set status = case when p_accept then 'accepted' else 'declined' end where id = p.id;
  if p_accept then perform private.notify(c.host, 'challenge_accept', me, p_id, 'accepted:' || p_id || ':' || me); end if;
  perform private.settle(p_id);
  return private.view_challenge(me, p_id);
end $$;

/* Chủ thử thách: đóng lời mời chưa trả lời ('close'), hoặc hủy khi chưa ai chơi ('cancel') */
create or replace function public.challenge_host(p_id uuid, p_action text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r record; c private.challenges;
begin
  perform private.enter(me, p_id);
  select * into c from private.challenges where id = p_id;
  if c.host is distinct from me then perform private.fail('NOT_FOUND'); end if;
  if c.status not in ('open', 'active') then perform private.fail('CHALLENGE_CLOSED'); end if;
  if p_action = 'close' then
    update private.challenges set invite_closed = true where id = p_id;
    perform private.settle(p_id);
  elsif p_action = 'cancel' then
    if exists (select 1 from private.players where challenge = p_id and started_at is not null) then perform private.fail('ALREADY_STARTED'); end if;
    update private.challenges set status = 'cancelled', closed_at = now() where id = p_id;
    for r in select user_id from private.players where challenge = p_id and status in ('invited', 'accepted') and user_id <> me loop
      perform private.notify(r.user_id, 'challenge_cancelled', me, p_id, 'done:' || p_id);
    end loop;
  else
    perform private.fail('BAD_INPUT');
  end if;
  return private.view_challenge(me, p_id);
end $$;

/* Rời khi chưa chơi, hoặc bỏ cuộc khi đang chơi */
create or replace function public.challenge_leave(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); p private.players := private.enter(me, p_id);
begin
  if p.status = 'accepted' then
    update private.players set status = 'withdrawn', finished_at = now() where id = p.id;
  elsif p.status = 'playing' then
    update private.players set status = 'dnf', finished_at = now() where id = p.id;
  else
    perform private.fail('CHALLENGE_CLOSED');
  end if;
  perform private.settle(p_id);
  return private.view_challenge(me, p_id);
end $$;

/* Mở lượt chơi: cần ít nhất hai người đã nhận */
create or replace function private.begin_play(p private.players) returns void
language plpgsql set search_path = '' as $$
declare c private.challenges;
begin
  select * into c from private.challenges where id = p.challenge;
  if c.status not in ('open', 'active') then perform private.fail('CHALLENGE_CLOSED'); end if;
  if p.status = 'playing' then return; end if;
  if p.status <> 'accepted' then perform private.fail('CHALLENGE_CLOSED'); end if;
  if (select count(*) from private.players where challenge = c.id and status in ('accepted', 'playing', 'finished', 'dnf')) < 2 then perform private.fail('NEED_TWO'); end if;
  update private.players set status = 'playing', started_at = now() where id = p.id;
  update private.challenges set status = 'active' where id = c.id;
end $$;

/* Nộp kết quả bài tập, chỉ một lần */
create or replace function public.challenge_submit(p_id uuid, p_hit int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); p private.players := private.enter(me, p_id); c private.challenges;
begin
  select * into c from private.challenges where id = p_id;
  if c.kind <> 'drill' then perform private.fail('BAD_INPUT'); end if;
  if p.status = 'finished' and p.score = p_hit then return private.view_challenge(me, p_id); end if;
  if p_hit is null or p_hit < 0 or p_hit > (c.config ->> 'of')::int then perform private.fail('BAD_INPUT'); end if;
  perform private.begin_play(p);
  update private.players set status = 'finished', score = p_hit, finished_at = now() where id = p.id;
  perform private.settle(p_id);
  return private.view_challenge(me, p_id);
end $$;

-- ---------------------------------------------------------------- Chỉ máy chủ tính điểm (Edge Function "play") được gọi

/* Trạng thái lượt chơi, và hạt giống của đúng cú kế tiếp */
create or replace function public.play_load(p_user uuid, p_challenge uuid, p_command uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p private.players; c private.challenges; old jsonb;
begin
  if not (select social from private.social_flags) then perform private.fail('OFF'); end if;
  if (select banned from private.golfers where user_id = p_user) is distinct from false then perform private.fail('BANNED'); end if;
  p := private.enter(p_user, p_challenge);
  select * into c from private.challenges where id = p_challenge;
  if c.kind <> 'sim' then perform private.fail('BAD_INPUT'); end if;
  if p_command is not null then
    select output into old from private.moves where player = p.id and command = p_command;
  end if;
  if old is null and p_command is not null and (c.status not in ('open', 'active') or p.status not in ('accepted', 'playing')) then perform private.fail('CHALLENGE_CLOSED'); end if;
  return jsonb_build_object('config', c.config, 'state', p.state, 'version', p.version, 'status', p.status, 'repeat', old,
    'seed', ('x' || substr(encode(sha256(convert_to(c.secret || ':' || coalesce(jsonb_array_length(p.state -> 'done'), 0) || ':' || coalesce(p.state ->> 'shots', '0'), 'UTF8')), 'hex'), 1, 8))::bit(32)::bigint);
end $$;

/* Ghi một lệnh đã tính. Sai phiên bản nghĩa là lượt đã đi tiếp ở máy khác */
create or replace function public.play_commit(p_user uuid, p_challenge uuid, p_command uuid, p_version int, p_input jsonb, p_output jsonb, p_state jsonb, p_score int, p_result jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p private.players := private.enter(p_user, p_challenge); old jsonb;
begin
  select output into old from private.moves where player = p.id and command = p_command;
  if old is not null then return jsonb_build_object('output', old, 'state', p.state, 'version', p.version, 'status', p.status); end if;
  if p.version <> p_version then perform private.fail('STALE'); end if;
  perform private.begin_play(p);
  insert into private.moves (player, seq, command, input, output) values (p.id, p_version, p_command, p_input, p_output);
  update private.players set state = p_state, version = version + 1, score = p_score, result = coalesce(p_result, result),
    status = case when p_result is null then 'playing' else 'finished' end, finished_at = case when p_result is null then null else now() end
  where id = p.id returning * into p;
  if p_result is not null then perform private.settle(p_challenge); end if;
  return jsonb_build_object('output', p_output, 'state', p.state, 'version', p.version, 'status', p.status);
end $$;

-- ---------------------------------------------------------------- Quản trị

create or replace function public.admin_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'at', r.created_at, 'target', private.card(r.target), 'reporter', private.card(r.reporter), 'snapshot', r.snapshot,
    'post', (select id from private.posts where id = r.post), 'total', (select count(distinct reporter) from private.reports where target = r.target)) order by r.created_at), '[]')
    from private.reports r where r.handled_at is null);
end $$;

/* 'dismiss': bỏ qua. 'remove': gỡ bài. 'ban': khóa tính năng bạn bè của người này */
create or replace function public.admin_handle_report(p_id uuid, p_outcome text) returns void
language plpgsql security definer set search_path = '' as $$
declare r private.reports;
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  if p_outcome not in ('dismiss', 'remove', 'ban') then perform private.fail('BAD_INPUT'); end if;
  update private.reports set handled_at = now(), handled_by = auth.uid(), outcome = p_outcome where id = p_id and handled_at is null returning * into r;
  if r.id is null then return; end if;
  if p_outcome = 'remove' then delete from private.posts where id = r.post; end if;
  if p_outcome = 'ban' then update private.golfers set banned = true where user_id = r.target; end if;
end $$;

/* Hủy kết quả khi máy chủ hoặc dữ liệu sân bị lỗi; lý do được lưu và báo cho người chơi */
create or replace function public.admin_void(p_challenge uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên' using errcode = '42501'; end if;
  update private.challenges set status = 'void', closed_at = now(), note = p_note where id = p_challenge;
  for r in select user_id from private.players where challenge = p_challenge loop
    perform private.notify(r.user_id, 'challenge_void', null, p_challenge, 'void:' || p_challenge);
  end loop;
end $$;

-- ---------------------------------------------------------------- Quyền gọi hàm

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private') or (n.nspname = 'public' and p.proname ~ '^(social|golfer|friend|invite|post|notice|challenge)_|^play_(load|commit)$|^admin_(reports|handle_report|void)$')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' then
      execute format('grant execute on function %s to %s', f.sig, case when f.proname like 'play\_%' then 'service_role' else 'authenticated' end);
    end if;
  end loop;
end $$;

-- Cần bật tiện ích pg_cron (Database > Extensions). Không bật thì thử thách vẫn chốt khi có người mở, chỉ thiếu lời nhắc hạn
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('social-tick', '*/5 * * * *', 'select private.social_tick()');
  end if;
end $$;
