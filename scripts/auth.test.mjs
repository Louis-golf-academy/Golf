import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { accountLabel, methodLabel, durationText, featureText, searchAccounts, usageStats, usageSummary, vnDateTime } from '../src/lib/accountList.ts';
import { authMessage, passwordError, usernameError, usernameToEmail } from '../src/lib/authRules.ts';
import { FEATURES, featureOf } from '../src/lib/features.ts';
import { usageSheets, usageWorkbook } from '../src/lib/usageExport.ts';
import { columnName } from '../src/lib/xlsx.ts';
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

const usage = { sessions: 12, month: 8, days: 5, features: { learn: 600, tactics: 1800, news: 4 }, seconds: 12000, last_started: '2026-12-29T07:45:00Z', last_seconds: 1500 };

test('số liệu sử dụng trên thẻ tài khoản', () => {
  assert.deepEqual([0, 59, 60, 3600, 12000].map(durationText), ['Dưới 1 phút', 'Dưới 1 phút', '1 phút', '1 giờ', '3 giờ 20 phút']);
  assert.equal(usageStats({ usage: null }), null);
  assert.equal(usageStats({}), null);
  // 18:00 UTC ngày 31/12 đã là tháng 1 ở Việt Nam
  const { stats, features } = usageStats({ usage }, Date.parse('2026-12-31T18:00:00Z'));
  assert.deepEqual(stats.map((x) => x.value), ['25 phút', '3 giờ 20 phút', '12 phiên', '8 phiên', '5 ngày', '3/10']);
  assert.equal(stats[0].note, '29/12/2026 14:45');
  assert.equal(stats[3].label, 'Trong tháng 1');
  assert.deepEqual(features.slice(0, 3).map((t) => t.key), ['tactics', 'learn', 'news']);
  assert.equal(features.length, 11);
  assert.equal(features.reduce((n, t) => n + t.seconds, 0), usage.seconds);
  assert.deepEqual([0, 4, 59, 60].map(featureText), ['Chưa dùng', '4 giây', '59 giây', '1 phút']);
  const { features: all, ...sum } = usageSummary([{ usage }, { usage: { ...usage, seconds: 3000, features: { learn: 3000 } } }, { usage: null }]);
  assert.deepEqual(sum, { users: 3, active: 2, average: '2 giờ 5 phút', top: { key: 'learn', name: 'Bài học', seconds: 3600 } });
  assert.equal(all.at(-1).seconds, 12000 - 2404);
  assert.equal(usageSummary([{ usage: null }]).top, null);
});

test('file Excel: ba trang, cột khớp tiêu đề, ngày theo giờ Việt Nam', () => {
  const rows = [
    { id: 'a', email: 'minh.golf@golf-louis.invalid', name: '=1+1 <Minh> & "Bạn"\u0001', provider: 'email', created_at: '2026-12-26T17:05:00Z', usage },
    { id: 'b', email: 'lan@vidu.vn', name: 'Lan', provider: 'google', created_at: '2026-12-20T02:40:00Z', usage: null },
  ];
  const sheets = usageSheets(rows, [{ user_id: 'a', started_at: '2026-12-29T07:45:00Z', last_at: '2026-12-29T08:10:00Z', seconds: 1500 }, { user_id: 'da-xoa', started_at: '', last_at: '', seconds: 1 }]);
  assert.deepEqual(sheets.map((s) => s.rows.length), [3, 12, 2]);
  for (const s of sheets) for (const r of s.rows) assert.equal(r.length, s.widths.length);
  const [head, first] = sheets[0].rows;
  assert.equal(first[head.indexOf('Chiến thuật (phút)')], 30);
  assert.equal(first[head.indexOf('Lũy kế (phút)')], 200);
  const file = usageWorkbook(rows, [], '2026-12-30T18:00:00Z');
  assert.equal(file.name, 'ALouisGolf-su-dung-2026-12-31.xlsx');
  assert.deepEqual([...file.data.slice(0, 4)], [0x50, 0x4b, 3, 4]);
  assert.deepEqual([0, 25, 26, 51, 52].map(columnName), ['A', 'Z', 'AA', 'AZ', 'BA']);
});

test('mọi màn hình đều được xếp vào một tính năng hoặc cố ý bỏ qua', async () => {
  const dir = new URL('../src/app/', import.meta.url);
  const files = (await readdir(dir, { recursive: true })).filter((x) => x.endsWith('.tsx') && !/_layout|not-found/.test(x));
  const skipped = files.filter((x) => !featureOf(x.slice(0, -4).split('/'))).sort();
  assert.deepEqual(skipped, ['(tabs)/index.tsx', 'account.tsx', 'admin-billing.tsx', 'admin-content.tsx', 'admin-translations.tsx', 'admin.tsx', 'alerts.tsx', 'credits.tsx', 'locale.tsx', 'order.tsx', 'plans.tsx', 'policy.tsx', 'reports.tsx', 'review/[id].tsx', 'sign-in.tsx', 'translation/[id].tsx']);
  const sql = await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  for (const k of Object.keys(FEATURES)) assert.ok(sql.includes(`'${k}'`), k);
});

test('đồng hồ sử dụng: chỉ đếm lúc app đang mở, chia theo tính năng, chưa gửi được thì giữ lại', () => {
  const c = usageClock();
  const s = (n) => n * 1000;
  c.active(true, s(0));
  assert.deepEqual(c.pending(s(60)), { seconds: 60, features: {} });
  c.feature('learn', s(60));
  c.sent({ seconds: 60, features: {} });
  assert.deepEqual(c.pending(s(90)), { seconds: 30, features: { learn: 30 } });
  c.feature('news', s(95));
  c.active(false, s(100));
  assert.deepEqual(c.pending(s(5000)), { seconds: 40, features: { learn: 35, news: 5 } });
  c.sent({ seconds: 30, features: { learn: 30 } });
  c.active(true, s(5000));
  assert.deepEqual(c.pending(s(5010)), { seconds: 20, features: { learn: 5, news: 15 } });
  // Máy ngủ mà không báo rời app: không tính cả quãng ngủ
  assert.equal(c.pending(s(20000)).seconds, 20 + 90);
});
