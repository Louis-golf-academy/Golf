import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountLabel, methodLabel, durationText, searchAccounts, usageStats, vnDateTime } from '../src/lib/accountList.ts';
import { authMessage, passwordError, usernameError, usernameToEmail } from '../src/lib/authRules.ts';
import { usageClock } from '../src/lib/usageClock.ts';
import { emptyProgress, mergeProgress } from '../src/lib/progressState.ts';

test('tên tài khoản', () => {
  for (const ok of ['minh', ' Minh.Golf ', 'a_b1', '123']) assert.equal(usernameError(ok), null, ok);
  for (const bad of ['ab', 'Tuấn', 'a b c', '.abc', 'abc.', 'a..b', 'a@b.vn', 'x'.repeat(31)]) assert.ok(usernameError(bad), bad);
  assert.equal(usernameToEmail(' Minh.Golf '), 'minh.golf@golf-louis.invalid');
});

test('mật khẩu nhập hai lần', () => {
  assert.equal(passwordError('matkhau1', 'matkhau1'), null);
  assert.match(passwordError('matkhau1', 'matkhau2'), /chưa giống/);
  assert.match(passwordError('ngan', 'ngan'), /ít nhất 8/);
  assert.match(passwordError('ậ'.repeat(30), 'ậ'.repeat(30)), /quá dài/);
});

test('thông báo lỗi', () => {
  assert.match(authMessage({ code: 'invalid_credentials' }), /Sai tên/);
  assert.match(authMessage({ name: 'AuthRetryableFetchError' }), /kiểm tra mạng/);
  assert.match(authMessage(null), /thử lại/);
});

test('gộp tiến độ không mất kết quả', () => {
  const log = (date) => ({ date, passed: false, note: '' });
  const a = { ...emptyProgress, done: { '1-0': true, '1-1': false }, quiz: { 1: { best: 2, total: 4, date: '' } }, notes: { 1: { result: 'A', review: '' } }, kpi: { 1: { status: 'trying', logs: [log('2')] } } };
  const b = { ...emptyProgress, done: { '1-1': true }, quiz: { 1: { best: 4, total: 4, date: '' }, 2: { best: 1, total: 4, date: '' } }, notes: { 1: { result: 'B', review: 'R' } }, kpi: { 1: { status: 'passed', logs: [log('1'), log('2')] } }, last: { lesson: 3, page: 1 } };
  const m = mergeProgress(a, b);
  assert.deepEqual(m.done, { '1-0': true, '1-1': true });
  assert.equal(m.quiz[1].best, 4);
  assert.equal(m.quiz[2].best, 1);
  assert.deepEqual(m.notes[1], { result: 'A', review: 'R' });
  assert.equal(m.kpi[1].status, 'passed');
  assert.deepEqual(m.kpi[1].logs.map((l) => l.date), ['2', '1']);
  assert.deepEqual(m.last, { lesson: 3, page: 1 });
});

test('video đã lưu: bản trên máy thắng, kể cả khi vừa bỏ lưu', () => {
  const v = (id) => ({ id, title: id, channel: 'c', publishedAt: '', lang: 'vi', region: 'vn' });
  const out = mergeProgress({ ...emptyProgress, saved: { a: null, b: v('b') } }, { ...emptyProgress, saved: { a: v('a'), c: v('c') } });
  assert.deepEqual(Object.keys(out.saved).filter((k) => out.saved[k]).sort(), ['b', 'c']);
});

test('kết quả chơi mô phỏng của hai máy được giữ cả hai', () => {
  const r = (id) => ({ id, date: id, tee: 0, level: 'b90', holes: [{}] });
  const m = mergeProgress({ ...emptyProgress, rounds: { a: r('a') } }, { ...emptyProgress, rounds: { b: r('b') } });
  assert.deepEqual(Object.keys(m.rounds).sort(), ['a', 'b']);
});

test('danh sách tài khoản cho quản trị viên', () => {
  const row = (email, name, provider) => ({ id: email, email, name, provider, created_at: '2026-12-26T17:05:00Z' });
  const minh = row('minh.golf@golf-louis.invalid', null, 'email');
  const huy = row('huy@example.com', 'Huy Trần', 'google');
  assert.deepEqual(accountLabel(minh), { title: 'minh.golf', login: '' });
  assert.deepEqual(accountLabel(huy), { title: 'Huy Trần', login: 'huy@example.com' });
  assert.equal(methodLabel(minh), 'Mật khẩu');
  assert.deepEqual(searchAccounts([minh, huy], 'tran'), [huy]);
  assert.equal(searchAccounts([minh, huy], '').length, 2);
  // 17:05 UTC đã sang ngày hôm sau ở Việt Nam
  assert.equal(vnDateTime('2026-12-26T17:05:00Z'), '27/12/2026 00:05');
});

test('số liệu sử dụng trên thẻ tài khoản', () => {
  assert.deepEqual([0, 59, 60, 3600, 12000].map(durationText), ['Dưới 1 phút', 'Dưới 1 phút', '1 phút', '1 giờ', '3 giờ 20 phút']);
  assert.equal(usageStats({ usage: null }), null);
  assert.equal(usageStats({}), null);
  const usage = { sessions: 12, month: 8, seconds: 12000, last_started: '2026-12-29T07:45:00Z', last_seconds: 1500 };
  // 18:00 UTC ngày 31/12 đã là tháng 1 ở Việt Nam
  const s = usageStats({ usage }, Date.parse('2026-12-31T18:00:00Z'));
  assert.deepEqual(s.map((x) => x.value), ['25 phút', '3 giờ 20 phút', '12 phiên', '8 phiên']);
  assert.equal(s[0].note, '29/12/2026 14:45');
  assert.equal(s[3].label, 'Trong tháng 1');
});

test('đồng hồ sử dụng: chỉ đếm lúc app đang mở, chưa gửi được thì giữ lại', () => {
  const c = usageClock();
  const s = (n) => n * 1000;
  c.active(true, s(0));
  assert.equal(c.pending(s(60)), 60);
  c.sent(60);
  assert.equal(c.pending(s(90)), 30);
  c.active(false, s(100));
  assert.equal(c.pending(s(5000)), 40);
  c.active(true, s(5000));
  assert.equal(c.pending(s(5010)), 50);
  // Máy ngủ mà không báo rời app: không tính cả quãng ngủ
  assert.equal(c.pending(s(20000)), 50 + 90);
});
