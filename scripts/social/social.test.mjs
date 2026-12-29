import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { DRILLS } from '../../src/content/drills.ts';
import { apply, capOf, contestHole, contestWorld, ENGINE, startState, TRIPLES } from '../../src/sim/contest.ts';
import { NINE } from '../../src/sim/holes.ts';
import { defaultChoice } from '../../src/sim/defaultChoice.ts';
import { open } from './db.mjs';

const { db, call, user, befriend } = await open();
const code = (c) => (e) => { assert.equal(e.message, c); return true; };
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
const sim = (codes, over = {}) => ({ p_key: randomUUID(), p_kind: 'sim', p_setup: { holes: ['lb-1a'], tee: 2 }, p_codes: codes, p_hours: 48, ...over });
const chip = (codes, over = {}) => ({ p_key: randomUUID(), p_kind: 'drill', p_setup: { drill: 'chip-10' }, p_codes: codes, p_hours: 24, ...over });
const expire = (id) => db.query(`update private.challenges set deadline = now() - interval '1 minute' where id = $1`, [id]);
const mine = (c) => c.players.find((p) => p.me);
const other = (c) => c.players.find((p) => !p.me);

const next = (v) => {
  if (v.state.relief) return { type: 'drop', relief: v.state.relief[0].id };
  const w = contestWorld(v.config, v.state.done.length);
  return { type: 'shot', choice: defaultChoice(w.hole, w.bag, v.state.ball), release: 0.8 };
};
async function playOut(who, challenge, stopAfter = Infinity) {
  let v = await who.play({ challenge });
  for (let i = 0; i < stopAfter && v.status !== 'finished' && i < 80; i++) v = await who.play({ challenge, id: randomUUID(), version: v.version, command: next(v) });
  return v;
}

test('hằng số trong SQL khớp với app: par, bài tập, bộ ba hố, phiên bản luật', async () => {
  assert.deepEqual((await one('select private.pars() x')).x, Object.fromEntries(NINE.map((h) => [h.id, h.par])));
  assert.deepEqual((await one('select private.drills() x')).x, Object.fromEntries(DRILLS.filter((d) => d.skill).map((d) => [d.id, [d.target, d.of]])));
  const [a, b] = [await user('An'), await user('Bình')];
  await befriend(a, b);
  for (const holes of TRIPLES) assert.equal((await a.rpc('challenge_create', sim([b.code], { p_setup: { holes, tee: 0 } }))).config.engine, ENGINE);
});

test('hồ sơ: tên sạch, không lộ liên hệ, bắt buộc đồng ý điều khoản, mã không chứa thông tin riêng', async () => {
  const id = (await one(`insert into auth.users (email) values ('x@y.z') returning id`)).id;
  const save = (p_name, p_terms = true) => call('authenticated', id, 'golfer_save', { p_name, p_level: null, p_by_name: false, p_terms });
  await assert.rejects(call('authenticated', id, 'social_home'), code('NO_PROFILE'));
  for (const bad of ['a', '   ', '12', 'x'.repeat(31)]) await assert.rejects(save(bad), code('BAD_NAME'));
  for (const bad of ['minh@gmail.com', 'Minh 0912 345 678', 'a.vn/x', '<b>Minh']) await assert.rejects(save(bad), code('NAME_CONTACT'));
  await assert.rejects(save('Minh', false), code('TERMS'));
  const { profile } = await save('  Minh \u202e  Nguyễn ');
  assert.equal(profile.name, 'Minh Nguyễn');
  assert.match(profile.code, /^AL-[2-9A-HJKMNP-Z]{6}$/);
  assert.equal((await save('Minh Trần', false)).profile.code, profile.code);
});

test('T01 mời theo mã, gửi trùng, gửi chéo, người gửi không tự nhận', async () => {
  const [a, b] = [await user('Louis'), await user('Minh')];
  await assert.rejects(a.rpc('friend_ask', { p_code: a.code }), code('SELF'));
  await assert.rejects(a.rpc('friend_ask', { p_code: 'AL-ZZZZZZ' }), code('NOT_FOUND'));
  const r = await a.rpc('friend_ask', { p_code: b.code.toLowerCase() });
  assert.deepEqual(await a.rpc('friend_ask', { p_code: b.code }), r);
  assert.deepEqual(await b.rpc('friend_ask', { p_code: a.code }), { state: 'received', id: r.id });
  await assert.rejects(a.rpc('friend_answer', { p_id: r.id, p_accept: true }), code('NOT_FOUND'));
  assert.equal((await b.rpc('social_me')).requests, 1);
  await b.rpc('friend_answer', { p_id: r.id, p_accept: true });
  await b.rpc('friend_answer', { p_id: r.id, p_accept: true });
  assert.equal((await b.rpc('social_me')).requests, 0);
  for (const [x, y] of [[a, b], [b, a]]) assert.deepEqual((await x.rpc('social_home')).friends.map((f) => f.code), [y.code]);
  assert.equal((await one('select count(*)::int n from private.friendships where a in ($1, $2) and b in ($1, $2)', [a.id, b.id])).n, 1);
});

test('T02 từ chối, hủy, hết hạn; link mời hợp lệ, hết hạn, thu hồi, sai', async () => {
  const [a, b, c] = [await user('Anh'), await user('Bảo'), await user('Chi')];
  const ask = async () => (await a.rpc('friend_ask', { p_code: b.code })).id;
  let id = await ask();
  await b.rpc('friend_answer', { p_id: id, p_accept: false });
  await assert.rejects(b.rpc('friend_answer', { p_id: id, p_accept: true }), code('REQUEST_GONE'));
  id = await ask();
  await a.rpc('friend_cancel', { p_id: id });
  await assert.rejects(b.rpc('friend_answer', { p_id: id, p_accept: true }), code('REQUEST_GONE'));
  id = await ask();
  await db.query(`update private.friend_requests set expires_at = now() where id = $1`, [id]);
  await assert.rejects(b.rpc('friend_answer', { p_id: id, p_accept: true }), code('REQUEST_GONE'));
  assert.notEqual(await ask(), id);

  const open = (who, p_token, p_accept = false) => who.rpc('invite_open', { p_token, p_accept });
  const old = await a.rpc('invite_create');
  assert.ok(old.length >= 32);
  assert.equal((await one('select count(*)::int n from private.invites where encode(hash, $2) = $1', [old, 'hex'])).n, 0);
  const token = await a.rpc('invite_create');
  assert.equal((await open(b, old)).state, 'revoked');
  assert.deepEqual(await open(b, 'bậy'), { state: 'invalid' });
  assert.equal((await open(a, token, true)).state, 'self');
  assert.deepEqual(await open(b, token), { state: 'ok', by: { code: a.code, name: 'Anh' } });
  assert.equal((await b.rpc('social_home')).friends.length, 0);
  assert.equal((await open(b, token, true)).state, 'friend');
  assert.equal((await b.rpc('social_home')).incoming.length, 0);
  await db.query(`update private.invites set expires_at = now() where inviter = $1`, [a.id]);
  assert.equal((await open(c, token, true)).state, 'expired');
});

test('tìm theo tên chỉ thấy người đã bật, giới hạn số lần dò', async () => {
  const [a, b] = [await user('Tìm Người'), await user('Zoro Ẩn')];
  const find = (q) => a.rpc('golfer_find', { p_query: q });
  assert.deepEqual(await find('Zoro'), []);
  await b.rpc('golfer_save', { p_name: 'Zoro Ẩn', p_level: null, p_by_name: true, p_terms: true });
  assert.equal((await find('zoro'))[0].code, b.code);
  assert.deepEqual(await find('zo'), []);
  assert.equal((await find(b.code.slice(3)))[0].relation, 'none');
  await assert.rejects(async () => { for (let i = 0; i < 25; i++) await find('AL-222222'); }, code('TOO_MANY'));
});

test('T03 chặn có hiệu lực hai chiều qua mọi hàm; bỏ chặn không tự kết bạn lại', async () => {
  const [a, b, c] = [await user('Ánh'), await user('Bách'), await user('Cường')];
  await befriend(a, b); await befriend(a, c); await befriend(b, c);
  const post = await a.rpc('post_create', { p_kind: 'lesson', p_data: { lesson: 3 }, p_shared: true });
  await b.rpc('post_cheer', { p_id: post.id, p_on: true });
  const pending = await a.rpc('challenge_create', sim([b.code]));
  const both = await c.rpc('challenge_create', chip([a.code, b.code]));
  for (const x of [a, b]) await x.rpc('challenge_answer', { p_id: both.id, p_accept: true });
  const token = await a.rpc('invite_create');
  await a.rpc('golfer_block', { p_code: b.code });
  assert.equal((await b.rpc('social_home')).friends.some((f) => f.code === a.code), false);
  assert.deepEqual(await b.rpc('post_feed', { p_mine: false, p_before: null }), []);
  assert.equal((await b.rpc('invite_open', { p_token: token, p_accept: true })).state, 'invalid');
  assert.deepEqual(await b.rpc('golfer_find', { p_query: a.code }), []);
  for (const [fn, args] of [['friend_ask', { p_code: a.code }], ['golfer_view', { p_code: a.code }], ['post_cheer', { p_id: post.id, p_on: true }], ['golfer_report', { p_code: null, p_post: post.id, p_reason: 'spam' }], ['challenge_create', sim([a.code])]]) await assert.rejects(b.rpc(fn, args), code('NOT_FOUND'), fn);
  await assert.rejects(a.rpc('friend_ask', { p_code: b.code }), code('NOT_FOUND'));
  // Lời mời giữa hai người bị hủy; trận chung với người thứ ba vẫn chơi được, tên bị ẩn
  assert.equal((await a.rpc('challenge_get', { p_id: pending.id })).status, 'expired');
  const seen = await b.rpc('challenge_submit', { p_id: both.id, p_hit: 6 });
  assert.deepEqual(seen.players.map((p) => p.name), ['Cường', 'Golfer', 'Bách']);
  assert.equal(seen.players[1].code, null);
  assert.equal((await a.rpc('golfer_blocked'))[0].code, b.code);
  await a.rpc('golfer_unblock', { p_code: b.code });
  assert.equal((await a.rpc('social_home')).friends.length, 1);
});

test('T04 bài chia sẻ: riêng tư, bạn bè, đổi lại, xóa; cổ vũ không trùng', async () => {
  const [a, b, x] = [await user('Giang'), await user('Hà'), await user('Người Lạ')];
  await befriend(a, b);
  const feed = (who) => who.rpc('post_feed', { p_mine: false, p_before: null });
  const p = await a.rpc('post_create', { p_kind: 'drill', p_data: { drill: 'chip-10', hit: 8, of: 99, date: 'd', email: 'lộ' }, p_shared: false });
  assert.deepEqual(p.data, { drill: 'chip-10', hit: 8, of: 10 });
  assert.deepEqual(await feed(b), []);
  await assert.rejects(b.rpc('post_cheer', { p_id: p.id, p_on: true }), code('NOT_FOUND'));
  await assert.rejects(b.rpc('post_share', { p_id: p.id, p_shared: true }), code('NOT_FOUND'));
  await a.rpc('post_share', { p_id: p.id, p_shared: true });
  assert.equal((await feed(b))[0].id, p.id);
  assert.deepEqual(await feed(x), []);
  await assert.rejects(x.rpc('golfer_view', { p_code: a.code }), code('NOT_FOUND'));
  for (const on of [true, true]) await b.rpc('post_cheer', { p_id: p.id, p_on: on });
  assert.equal((await feed(b))[0].cheers, 1);
  await b.rpc('post_cheer', { p_id: p.id, p_on: false });
  assert.equal((await feed(b))[0].cheers, 0);
  await a.rpc('post_share', { p_id: p.id, p_shared: false });
  assert.deepEqual(await feed(b), []);
  await a.rpc('post_share', { p_id: p.id, p_shared: true });
  await b.rpc('post_delete', { p_id: p.id });
  assert.equal((await feed(b)).length, 1);
  await a.rpc('friend_remove', { p_code: b.code });
  assert.deepEqual(await feed(b), []);
  await a.rpc('post_delete', { p_id: p.id });
  assert.deepEqual(await a.rpc('post_feed', { p_mine: true, p_before: null }), []);
});

test('SH-03 thẻ điểm thật: số gậy nguyên dương, đủ hố, tổng phải khớp', async () => {
  const a = await user('Khoa');
  const save = (over) => a.rpc('post_create', { p_kind: 'round', p_data: { course: 'Long Biên', date: '2026-12-20', holes: 3, strokes: [4, 5, 6], par: 12, ...over }, p_shared: false });
  assert.equal((await save({})).data.total, 15);
  assert.equal((await save({ strokes: null, total: 16 })).data.total, 16);
  for (const strokes of [[4, 5], [4, 5, 0], [4, 5, 5.5], [4, 5, '6'], [4, 5, -1]]) await assert.rejects(save({ strokes }), code('BAD_SCORE'));
  await assert.rejects(save({ total: 14 }), code('BAD_TOTAL'));
  for (const over of [{ holes: 0 }, { holes: 19 }, { course: '' }, { date: '2999-01-01' }, { date: 'x' }, { par: 90 }]) await assert.rejects(save(over), code('BAD_INPUT'));
  await assert.rejects(a.rpc('post_create', { p_kind: 'sim', p_data: { challenge: randomUUID(), strokes: 3 }, p_shared: true }), code('NOT_FOUND'));
});

test('CH-01, CH-02 tạo thử thách: kiểm tra đầu vào, chỉ bạn bè, gửi lặp chỉ một', async () => {
  const [a, b, x] = [await user('Long'), await user('Mai'), await user('Xa')];
  await befriend(a, b);
  for (const [args, want] of [
    [sim([]), 'BAD_PLAYERS'], [sim([b.code, b.code]), 'BAD_PLAYERS'], [sim([a.code]), 'BAD_PLAYERS'], [sim([x.code]), 'NOT_FRIEND'], [sim([b.code], { p_hours: 1 }), 'BAD_INPUT'],
    [sim([b.code], { p_setup: { holes: ['thu-1'], tee: 1 } }), 'COURSE_UNAVAILABLE'], [sim([b.code], { p_setup: { holes: ['lb-1a', 'lb-2a'], tee: 1 } }), 'COURSE_UNAVAILABLE'],
    [sim([b.code], { p_setup: { holes: ['lb-1a'], tee: 7 } }), 'COURSE_UNAVAILABLE'], [sim([b.code], { p_setup: {} }), 'COURSE_UNAVAILABLE'], [chip([b.code], { p_setup: { drill: 'rules' } }), 'BAD_INPUT'],
  ]) await assert.rejects(a.rpc('challenge_create', args), code(want));
  const args = sim([b.code]);
  const c = await a.rpc('challenge_create', args);
  assert.equal((await a.rpc('challenge_create', args)).id, c.id);
  assert.equal(JSON.stringify(c).includes('secret'), false);
  assert.equal(c.config.bar, true);
  assert.equal((await b.rpc('social_me')).invites, 1);
  await assert.rejects(x.rpc('challenge_get', { p_id: c.id }), code('NOT_FOUND'));
  await assert.rejects(x.play({ challenge: c.id }), code('NOT_FOUND'));
  await assert.rejects(b.rpc('challenge_host', { p_id: c.id, p_action: 'cancel' }), code('NOT_FOUND'));
});

test('T05 cần hai người nhận mới chơi được; hết hạn thì không nhận hay chơi nữa', async () => {
  const [a, b, c] = [await user('Nam'), await user('Oanh'), await user('Phú')];
  await befriend(a, b); await befriend(a, c);
  const g = await a.rpc('challenge_create', chip([b.code, c.code]));
  await assert.rejects(a.rpc('challenge_submit', { p_id: g.id, p_hit: 5 }), code('NEED_TWO'));
  await b.rpc('challenge_answer', { p_id: g.id, p_accept: true });
  await a.rpc('challenge_submit', { p_id: g.id, p_hit: 5 });
  await assert.rejects(a.rpc('challenge_host', { p_id: g.id, p_action: 'cancel' }), code('ALREADY_STARTED'));
  await expire(g.id);
  await assert.rejects(c.rpc('challenge_answer', { p_id: g.id, p_accept: true }), code('CHALLENGE_CLOSED'));
  await assert.rejects(b.rpc('challenge_submit', { p_id: g.id, p_hit: 9 }), code('CHALLENGE_CLOSED'));
  const v = await a.rpc('challenge_get', { p_id: g.id });
  assert.deepEqual([v.status, ...v.players.map((p) => p.status)], ['no_contest', 'finished', 'dnf', 'expired']);

  const alone = await a.rpc('challenge_create', chip([b.code]));
  await b.rpc('challenge_answer', { p_id: alone.id, p_accept: false });
  assert.equal((await a.rpc('challenge_get', { p_id: alone.id })).status, 'expired');
  const gone = await a.rpc('challenge_create', chip([b.code]));
  assert.equal((await a.rpc('challenge_host', { p_id: gone.id, p_action: 'cancel' })).status, 'cancelled');
});

test('T06, T07, T09 đấu 2D: máy chủ tính điểm, điểm giữ kín, cú gửi lặp chỉ tính một, tính lại ra đúng', async () => {
  const [a, b] = [await user('Quân'), await user('Sơn')];
  await befriend(a, b);
  const g = await a.rpc('challenge_create', sim([b.code], { p_setup: { holes: TRIPLES[0], tee: 2 } }));
  await assert.rejects(a.play({ challenge: g.id, id: randomUUID(), version: 0, command: next(await a.play({ challenge: g.id })) }), code('NEED_TWO'));
  await b.rpc('challenge_answer', { p_id: g.id, p_accept: true });

  const v = await a.play({ challenge: g.id });
  const shot = { challenge: g.id, id: randomUUID(), version: v.version, command: next(v) };
  const first = await a.play(shot);
  const again = await a.play(shot);
  assert.deepEqual(again.output, first.output);
  assert.equal(again.version, 1);
  await assert.rejects(a.play({ ...shot, id: randomUUID() }), code('STALE'));
  const bad = (command) => assert.rejects(a.play({ challenge: g.id, id: randomUUID(), version: 1, command }), code('BAD_INPUT'));
  const good = next(first);
  await bad({ ...good, release: 5 }); await bad({ ...good, release: undefined }); await bad({ type: 'drop', relief: 'back' });
  await bad({ type: 'shot', release: 0.8, choice: { kind: 'putt', club: 'PT', power: 1, aim: 0 } });
  await bad({ type: 'shot', release: 0.8, choice: { kind: 'full', club: 'BAZOOKA', power: 1, aim: 0 } });
  await bad({ type: 'score', strokes: 1 });
  await assert.rejects(call('authenticated', a.id, 'play_commit', { p_user: a.id, p_challenge: g.id, p_command: randomUUID(), p_version: 1, p_input: {}, p_output: {}, p_state: {}, p_score: 3, p_result: {} }), /permission denied/);

  const end = await playOut(a, g.id);
  assert.equal(end.status, 'finished');
  const hidden = await b.rpc('challenge_get', { p_id: g.id });
  assert.deepEqual([other(hidden).score, other(hidden).result, other(hidden).holes], [null, null, 3]);
  assert.equal(hidden.status, 'active');
  await assert.rejects(a.rpc('post_create', { p_kind: 'sim', p_data: { challenge: g.id }, p_shared: true }), code('NOT_FOUND'));
  await playOut(b, g.id);
  // Cùng lựa chọn thì cùng vận may, nên hai người bằng điểm nhau
  const done = await b.rpc('challenge_get', { p_id: g.id });
  assert.equal(done.status, 'completed');
  assert.equal(mine(done).score, other(done).score);
  assert.deepEqual(mine(done).result, other(done).result);
  assert.equal(mine(done).score, mine(done).result.holes.reduce((n, h) => n + h.strokes, 0));
  for (const h of mine(done).result.holes) assert.ok(h.strokes <= 2 * NINE.find((x) => x.id === h.hole).par);

  // Tính lại cả lượt từ nhật ký
  const { rows } = await db.query(`select m.*, c.config, c.secret from private.moves m join private.players p on p.id = m.player join private.challenges c on c.id = p.challenge where p.user_id = $1 and c.id = $2 order by seq`, [a.id, g.id]);
  const { createHash } = await import('node:crypto');
  let s = startState(rows[0].config);
  for (const r of rows) {
    const seed = parseInt(createHash('sha256').update(`${r.secret}:${s.done.length}:${s.shots}`).digest('hex').slice(0, 8), 16);
    const out = apply(r.config, s, r.input, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(out.outcome)), r.output);
    s = out.state;
  }
  assert.deepEqual(s.done, mine(done).result.holes);
  const card = await a.rpc('post_create', { p_kind: 'sim', p_data: { challenge: g.id, strokes: 3 }, p_shared: true });
  assert.equal(card.data.strokes, mine(done).score);
});

test('giới hạn 2 × par: đánh mãi không vào thì nhặt bóng, sang hố', () => {
  const c = { holes: ['lb-4a', 'lb-5a'], tee: 0, engine: ENGINE, bar: true, winds: [{ speed: 5, to: 0 }, { speed: 5, to: 0 }] };
  let s = startState(c);
  for (let i = 0; s.done.length === 0; i++) {
    assert.ok(i < 20);
    s = apply(c, s, s.relief ? { type: 'drop', relief: 'replay' } : { type: 'shot', choice: { kind: 'full', club: 'LW', power: 1, aim: i % 2 ? 0 : 180 }, release: 0.8 }, i).state;
  }
  assert.equal(s.done[0].pickup, true);
  assert.equal(s.done[0].strokes, capOf(contestHole(c, 0)));
  assert.equal(s.strokes, 0);
});

test('T08 bỏ cuộc và hết hạn: chốt một lần, bỏ cuộc không tránh được thua, chưa vào chơi thì không tính', async () => {
  const [a, b] = [await user('Tú'), await user('Uyên')];
  await befriend(a, b);
  const start = async () => {
    const g = await a.rpc('challenge_create', sim([b.code]));
    await b.rpc('challenge_answer', { p_id: g.id, p_accept: true });
    return g.id;
  };
  let id = await start();
  await playOut(a, id);
  await playOut(b, id, 2);
  await b.rpc('challenge_leave', { p_id: id });
  let v = await a.rpc('challenge_get', { p_id: id });
  assert.deepEqual([v.status, mine(v).status, other(v).status], ['completed', 'finished', 'dnf']);

  id = await start();
  await playOut(a, id);
  await expire(id);
  for (let i = 0; i < 2; i++) await db.query('select private.social_tick()');
  v = await b.rpc('challenge_get', { p_id: id });
  assert.deepEqual([v.status, mine(v).status, mine(v).score], ['no_contest', 'dnf', null]);
  assert.equal((await a.rpc('notice_list')).filter((n) => n.entity === id && n.kind.startsWith('challenge_no')).length, 1);
  await assert.rejects(b.play({ challenge: id, id: randomUUID(), version: 0, command: {} }), code('CHALLENGE_CLOSED'));

  id = await start();
  v = await b.rpc('challenge_leave', { p_id: id });
  assert.deepEqual([v.status, mine(v).status], ['expired', 'withdrawn']);
});

test('T10 thử thách bài tập: đúng khoảng, nộp một lần, điểm kín tới khi chốt', async () => {
  const [a, b] = [await user('Vân'), await user('Yến')];
  await befriend(a, b);
  const g = await a.rpc('challenge_create', chip([b.code]));
  await b.rpc('challenge_answer', { p_id: g.id, p_accept: true });
  await assert.rejects(a.rpc('challenge_submit', { p_id: g.id, p_hit: 11 }), code('BAD_INPUT'));
  await a.rpc('challenge_submit', { p_id: g.id, p_hit: 8 });
  await a.rpc('challenge_submit', { p_id: g.id, p_hit: 8 });
  await assert.rejects(a.rpc('challenge_submit', { p_id: g.id, p_hit: 10 }), code('CHALLENGE_CLOSED'));
  assert.equal(other(await b.rpc('challenge_get', { p_id: g.id })).score, null);
  const v = await b.rpc('challenge_submit', { p_id: g.id, p_hit: 7 });
  assert.deepEqual([v.status, mine(v).score, other(v).score], ['completed', 7, 8]);
  assert.equal((await a.rpc('challenge_history', { p_before: null }))[0].id, g.id);
});

test('T15 xóa tài khoản: mất hồ sơ và bài, trận đã chốt giữ điểm nhưng không còn tên', async () => {
  const [a, b] = [await user('Ở Lại'), await user('Ra Đi')];
  await befriend(a, b);
  const old = await b.rpc('challenge_create', chip([a.code]));
  await a.rpc('challenge_answer', { p_id: old.id, p_accept: true });
  for (const [w, n] of [[a, 5], [b, 6]]) await w.rpc('challenge_submit', { p_id: old.id, p_hit: n });
  const live = await a.rpc('challenge_create', sim([b.code]));
  await b.rpc('challenge_answer', { p_id: live.id, p_accept: true });
  await b.rpc('delete_own_account');
  const v = await a.rpc('challenge_get', { p_id: old.id });
  assert.deepEqual([other(v).name, other(v).code, other(v).score], ['Tài khoản đã xóa', null, 6]);
  assert.equal(other(await a.rpc('challenge_get', { p_id: live.id })).status, 'dnf');
  assert.deepEqual((await a.rpc('social_home')).friends, []);
  assert.equal((await one('select count(*)::int n from private.posts where owner = $1', [b.id])).n, 0);
});

test('báo cáo tới quản trị viên; khóa thì mất quyền ngay; công tắc tắt cả tính năng', async () => {
  const [a, b, boss] = [await user('Báo'), await user('Xấu'), await user('Quản Trị')];
  await befriend(a, b);
  const p = await b.rpc('post_create', { p_kind: 'round', p_data: { course: 'Bậy bạ', date: '2026-12-01', holes: 9, total: 45 }, p_shared: true });
  await a.rpc('golfer_report', { p_code: null, p_post: p.id, p_reason: 'content' });
  await assert.rejects(a.rpc('admin_reports'), /quản trị/);
  await db.query('insert into private.admins values ($1)', [boss.id]);
  const [r] = await boss.rpc('admin_reports');
  assert.deepEqual([r.target.code, r.reason, r.snapshot.data.course, r.post], [b.code, 'content', 'Bậy bạ', p.id]);
  await boss.rpc('admin_handle_report', { p_id: r.id, p_outcome: 'ban' });
  await assert.rejects(b.rpc('social_home'), code('BANNED'));
  assert.deepEqual(await a.rpc('post_feed', { p_mine: false, p_before: null }), []);
  assert.equal((await b.rpc('social_me')).profile.banned, true);
  await db.query('update private.social_flags set social = false');
  await assert.rejects(a.rpc('social_home'), code('OFF'));
  assert.deepEqual(await a.rpc('social_me'), { off: true });
  await db.query('update private.social_flags set social = true');
});

test('khách và API không đọc được bảng nào, không gọi được hàm nội bộ', async () => {
  const { rows } = await db.query(`select p.proname, p.prosecdef, p.proconfig::text cfg, has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') auth, n.nspname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private')`);
  for (const f of rows) {
    assert.equal(f.anon, false, f.proname);
    assert.match(f.cfg ?? '', /search_path/, f.proname);
    if (f.nspname === 'private' || f.proname.startsWith('play_')) assert.equal(f.auth, false, f.proname);
  }
  const tables = (await db.query(`select c.relname, c.relrowsecurity rls, has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') any from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'private' and c.relkind = 'r'`)).rows;
  assert.ok(tables.length >= 15);
  for (const t of tables) assert.deepEqual([t.rls, t.any], [true, false], t.relname);
});

test('màn hình: xếp hạng, đồng hạng, câu kết quả, form vòng thật, link mời', async () => {
  const { ranking, headline, leftText, dateText, tips } = await import('../../src/lib/socialRules.ts');
  const { parseRound } = await import('../../src/lib/realRound.ts');
  const p = (name, score, status = 'finished') => ({ me: name === 'Louis', host: false, name, code: null, status, holes: 0, score, result: null });
  const c = (kind, players, status = 'completed') => ({ kind, status, config: kind === 'sim' ? { holes: TRIPLES[0], tee: 1 } : { drill: 'chip-10', of: 10 }, players });
  const places = (x) => ranking(x).map((r) => [r.player.name, r.place, r.tied]);
  // Ví dụ kịch bản A trong tài liệu
  const a = c('sim', [p('Dương', null, 'dnf'), p('Huy', 15), p('Louis', 12), p('Minh', 12)]);
  assert.deepEqual(places(a), [['Louis', 1, true], ['Minh', 1, true], ['Huy', 3, false], ['Dương', null, false]]);
  assert.equal(headline(a).title, 'Đồng hạng nhất');
  // Kịch bản B: bài tập thì nhiều hơn thắng
  assert.deepEqual(places(c('drill', [p('Minh', 7), p('Louis', 8), p('Huy', 8)])).map((x) => x[1]), [1, 1, 3]);
  assert.equal(headline(c('sim', [p('Louis', 14), p('Minh', null, 'dnf')])).title, 'Bạn thắng');
  assert.equal(headline(c('sim', [p('Louis', 14), p('Minh', null, 'dnf')], 'no_contest')).title, 'Không có người thắng');
  assert.equal(leftText(new Date(3 * 3600e3 + 5 * 60e3).toISOString(), 0), 'Còn 3 giờ 5 phút');
  assert.equal(dateText('2026-12-20'), '20/12/2026');
  assert.equal(tips([{ hole: 'lb-1a', strokes: 8, putts: 4, penalties: 1, pickup: true }]).length, 2);
  const f = { course: 'Long Biên', date: '20/12/2026', tee: '', holes: 3, par: '12', total: '', strokes: ['4', '5', '6'] };
  const now = new Date(2026, 11, 29);
  assert.deepEqual(parseRound(f, now).round, { course: 'Long Biên', date: '2026-12-20', holes: 3, total: 15, strokes: [4, 5, 6], par: 12 });
  for (const over of [{ date: '31/02/2026' }, { date: '30/12/2026' }, { strokes: ['4', '', '6'] }, { strokes: null, total: '2' }, { par: '99' }, { course: ' ' }]) assert.ok(parseRound({ ...f, ...over }, now).error, JSON.stringify(over));
});
