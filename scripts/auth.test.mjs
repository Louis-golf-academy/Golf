import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountLabel, methodLabel, searchAccounts, vnDateTime } from '../src/lib/accountList.ts';
import { authMessage, passwordError, usernameError, usernameToEmail } from '../src/lib/authRules.ts';
import { initialOf, isPhoto, isPreset } from '../src/lib/avatarRules.ts';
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

test('ảnh đại diện: chỉ nhận ảnh có sẵn hoặc ảnh đã thu nhỏ', () => {
  assert.ok(isPreset('mu-xanh') && !isPreset('khac') && !isPreset(null));
  assert.ok(isPhoto('data:image/jpeg;base64,AAAA'));
  for (const bad of [null, 'https://a.vn/a.jpg', 'data:image/svg+xml;base64,AAAA', `data:image/jpeg;base64,${'A'.repeat(100_001)}`]) assert.ok(!isPhoto(bad));
  assert.equal(initialOf(' đức '), 'Đ');
  assert.equal(initialOf(''), '?');
});

test('ảnh đại diện: bản đổi sau thắng, kể cả khi vừa gỡ', () => {
  const old = { ...emptyProgress, avatar: { src: 'mu-xanh', at: '2026-01-01' } };
  const removed = { ...emptyProgress, avatar: { src: null, at: '2026-01-02' } };
  assert.equal(mergeProgress(old, removed).avatar.src, null);
  assert.equal(mergeProgress(removed, old).avatar.src, null);
  assert.equal(mergeProgress(emptyProgress, old).avatar.src, 'mu-xanh');
});
