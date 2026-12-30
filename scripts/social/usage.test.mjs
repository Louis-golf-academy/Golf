import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './db.mjs';

const { db, call, user } = await open();
const rows = async (id) => (await db.query('select seconds, started_at, last_at from private.app_sessions where user_id = $1 order by last_at', [id])).rows;
/** Lùi mọi phiên của một người về trước, thay cho việc chờ */
const wait = (id, minutes) => db.query(`update private.app_sessions set started_at = started_at - make_interval(mins => $2), last_at = last_at - make_interval(mins => $2) where user_id = $1`, [id, minutes]);

test('chia phiên, cộng thời gian, không cộng trùng', async () => {
  const a = await user('An');
  const beat = (p_seconds) => a.rpc('usage_beat', { p_seconds });
  await beat(0);
  await wait(a.id, 1);
  await beat(60);
  await beat(60); // gửi lại vì tưởng lần trước hỏng, hoặc máy thứ hai
  assert.deepEqual((await rows(a.id)).map((r) => r.seconds), [60]);
  await wait(a.id, 29);
  await beat(0); // rời app 29 phút: vẫn phiên cũ, quãng nghỉ không tính
  assert.deepEqual((await rows(a.id)).map((r) => r.seconds), [60]);
  await wait(a.id, 31);
  await beat(0);
  assert.equal((await rows(a.id)).length, 2);
  await wait(a.id, 40);
  await beat(2400); // mất mạng 40 phút nhưng vẫn đang dùng
  assert.deepEqual((await rows(a.id)).map((r) => r.seconds), [60, 2400]);
  await wait(a.id, 600);
  await beat(999999);
  await beat(-5);
  await beat(null);
  assert.equal((await rows(a.id)).at(-1).seconds, 14400);
});

test('thời gian từng tính năng không vượt thời gian của phiên, tên lạ bị bỏ', async () => {
  const c = await user('Chi');
  const beat = (p_seconds, p_features) => c.rpc('usage_beat', { p_seconds, p_features });
  await beat(0, {});
  await wait(c.id, 1);
  await beat(60, { learn: 40, news: 20, hack: 5, videos: 'x' });
  await beat(60, { learn: 40, news: 20 }); // gửi trùng
  await wait(c.id, 1);
  await beat(60, { learn: 9000, news: -5 });
  const { rows } = await db.query('select feature, seconds from private.app_features where user_id = $1 order by feature', [c.id]);
  assert.deepEqual(rows, [{ feature: 'learn', seconds: 100 }, { feature: 'news', seconds: 20 }]);
});

test('quản trị viên thấy số liệu, người khác thì không; xóa tài khoản thì mất theo', async () => {
  const [b, boss] = [await user('Bình'), await user('Sếp')];
  await db.query('insert into private.admins values ($1)', [boss.id]);
  await db.query(`insert into private.app_sessions (user_id, started_at, last_at, seconds) values
    ($1, now() - interval '70 days', now() - interval '70 days', 600), ($1, now(), now(), 120)`, [b.id]);
  await db.query(`insert into private.app_features values ($1, 'learn', 90)`, [b.id]);
  await assert.rejects(b.rpc('admin_list_accounts'), /quản trị/);
  await assert.rejects(b.rpc('admin_usage_sessions'), /quản trị/);
  assert.deepEqual((await boss.rpc('admin_usage_sessions')).filter((x) => x.user_id === b.id).map((x) => x.seconds), [120, 600]);
  await assert.rejects(call('anon', null, 'usage_beat', { p_seconds: 1 }), /permission denied/);
  await assert.rejects(call('authenticated', null, 'usage_beat', { p_seconds: 1 }), /Chưa đăng nhập/);
  const list = await boss.rpc('admin_list_accounts');
  const { last_started, ...u } = list.find((x) => x.id === b.id).usage;
  assert.deepEqual(u, { sessions: 2, month: 1, days: 2, features: { learn: 90 }, seconds: 720, last_seconds: 120 });
  assert.ok(Date.now() - Date.parse(last_started) < 60_000);
  assert.equal(list.find((x) => x.id === boss.id).usage, null);
  await b.rpc('delete_own_account');
  assert.equal((await rows(b.id)).length, 0);
});
