import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { STUB } from './social/db.mjs';
import { reconcile, cleanPrefs, shownLang, suggest, DEFAULT_PREFS } from '../src/i18n/prefsRules.ts';
import { checkTexts, textsOf, withTexts } from '../src/lib/l10nTexts.ts';
import { coverage, l10nState, shown } from '../src/lib/l10nAdmin.ts';
import { importContent, readContentFile } from '../src/lib/contentImport.ts';
import { localize } from '../src/lib/academyRules.ts';
import { embedUrl } from '../src/lib/embed.ts';
import { balanceLocal, videoFront, LOCAL } from '../src/content/live/remix.ts';

const read = (f) => readFile(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const db = new PGlite();
await db.exec(STUB);
for (const f of ['schema.sql', 'social.sql', 'academy.sql', 'l10n.sql', 'l10n.sql']) await db.exec(await read(f)); // l10n chạy lại phải an toàn
const call = (role, uid, name, args = {}) =>
  db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
    const keys = Object.keys(args);
    const v = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    return (await tx.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as out`, v)).rows[0].out;
  });
const user = async (n) => (await db.query('insert into auth.users (email) values ($1) returning id', [`${n}@x`])).rows[0].id;
const [boss, an, binh] = [await user('boss'), await user('an'), await user('binh')];
await db.query('insert into private.admins (user_id) values ($1)', [boss]);
const as = (u) => (fn, args) => call('authenticated', u, fn, args);
const [B, A, C] = [as(boss), as(an), as(binh)];
const code = (c) => (e) => { assert.equal(e.message, c); return true; };

const item = (id, title, text) => ({ id, type: 'session', levels: ['newbie'], skill: 'setup', title, summary: 'Đứng vững', rel: [], body: { pages: [{ kicker: 'BÀI 1', title: 'Một', blocks: [{ t: 'p', text }] }] } });
const flat = (i) => textsOf({ title: i.title, summary: i.summary, ...i.body });
/** Dấu vân tay tính ngoài máy chủ, đúng như lúc tạo file dịch */
const print = (t) => createHash('md5').update(Object.keys(t).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b))).map((k) => t[k]).join('\n')).digest('hex');
const EN = { 'title': 'Setup', 'summary': 'Stand firm', 'pages.0.kicker': 'LESSON 1', 'pages.0.title': 'One', 'pages.0.blocks.0.text': 'Putt 10 balls' };
const pack = (i, over = {}) => ({ id: i.id, h: print(flat(i)), texts: { ...EN, ...over } });
const one = item('N-1', 'Tư thế', 'Putt 10 quả bóng');
const two = item('N-2', 'Nhịp', 'Đánh 10 quả bóng');
const load = (...list) => B('admin_content_import', { p_items: list, p_from: 0 });
const vOf = async (id) => (await B('academy_catalog', { p_review: true })).items.find((i) => i.id === id).v;
const approveSource = async (id) => B('admin_content_approve', { p_items: [{ id, v: await vOf(id) }], p_reason: '' });

test('AC01, AC07: lựa chọn theo tài khoản, không lẫn giữa hai người', async () => {
  assert.equal(await A('prefs_get'), null);
  assert.deepEqual(await A('prefs_set', { p_country: 'US', p_lang: 'en', p_captions: false }), { country: 'US', lang: 'en', captions: false, rev: 1 });
  assert.equal(await C('prefs_get'), null);
  assert.equal((await A('prefs_set', { p_country: 'US', p_lang: 'vi', p_captions: true })).rev, 2);
  await assert.rejects(A('prefs_set', { p_country: 'JP', p_lang: 'en', p_captions: true }), code('BAD_INPUT'));
  await assert.rejects(A('prefs_set', { p_country: 'US', p_lang: null, p_captions: true }), code('BAD_INPUT'));
  await assert.rejects(call('anon', null, 'prefs_get'), /permission denied/);
  await assert.rejects(call('authenticated', null, 'prefs_get'), code('SIGN_IN'));
  assert.deepEqual((await call('anon', null, 'l10n_config')).locales, ['vi', 'en']);
});

test('AC01–AC03: gợi ý lần đầu và ghép lựa chọn máy với tài khoản', () => {
  assert.equal(suggest('vi-VN', 'Asia/Ho_Chi_Minh'), DEFAULT_PREFS);
  assert.equal(suggest(undefined, undefined).lang, 'vi');
  assert.deepEqual([suggest('en-US', 'Asia/Ho_Chi_Minh').country, suggest('en-US', 'Asia/Ho_Chi_Minh').lang], ['VN', 'en']);
  assert.deepEqual([suggest('en-US', 'America/New_York').country, suggest('en-GB', 'Europe/London').country], ['US', 'VN']);
  const p = (o) => ({ ...DEFAULT_PREFS, ...o });
  const guest = p({ lang: 'en', set: true });
  const remote = p({ country: 'US', lang: 'vi' });
  assert.deepEqual(reconcile(null, remote, guest), { prefs: { ...remote, set: true }, send: false }, 'tài khoản đứng trước máy');
  assert.deepEqual(reconcile(null, null, guest), { prefs: guest, send: true }, 'giữ lựa chọn lúc chưa đăng nhập');
  const waiting = p({ lang: 'en', set: true, pending: true });
  assert.deepEqual(reconcile(waiting, remote, guest), { prefs: waiting, send: true }, 'chưa đồng bộ thì không mất');
  assert.equal(reconcile(null, null, DEFAULT_PREFS).send, false);
  assert.equal(cleanPrefs('hỏng'), null);
  assert.deepEqual([cleanPrefs({ lang: 'fr', country: 'X' }).lang, cleanPrefs({ lang: 'fr', country: 'X' }).country], ['vi', 'VN']);
  assert.deepEqual([shownLang('en', ['vi']), shownLang('en', ['vi', 'en'])], ['vi', 'en']);
});

test('AC12, AC13: chỉ quản trị nạp và duyệt; bản nháp không lộ ra; nạp lại không nhân đôi', async () => {
  await load(one, two);
  await approveSource('N-1');
  const file = [pack(one), pack(two), { ...pack(one), id: 'N-404' }, { ...pack(two), h: 'sai' }];
  for (const [fn, args] of [['admin_l10n_import', { p_locale: 'en', p_items: file }], ['admin_l10n_list', { p_locale: 'en' }], ['admin_l10n_item', { p_id: 'N-1', p_locale: 'en' }], ['admin_l10n_save', { p_id: 'N-1', p_locale: 'en', p_version: 0, p_sv: 1, p_texts: EN }], ['admin_l10n_approve', { p_locale: 'en', p_items: [] }], ['admin_l10n_withdraw', { p_id: 'N-1', p_locale: 'en', p_reason: 'abc' }], ['admin_l10n_switch', { p_locale: 'en', p_on: false }], ['admin_l10n_stats', {}]]) {
    await assert.rejects(A(fn, args), code('ADMIN'), fn);
    await assert.rejects(call('anon', null, fn, args), /permission denied/, fn);
  }
  await assert.rejects(db.transaction(async (tx) => { await tx.exec('set local role authenticated'); await tx.query('select * from private.l10n_texts'); }), /permission denied/);
  assert.deepEqual(await B('admin_l10n_import', { p_locale: 'en', p_items: file }), { added: 2, same: 0, kept: 0, changed: ['N-2'], unknown: ['N-404'] });
  assert.equal((await B('admin_l10n_import', { p_locale: 'en', p_items: file })).same, 2);
  await assert.rejects(B('admin_l10n_import', { p_locale: 'vi', p_items: file }), code('BAD_INPUT'));
  await assert.rejects(B('admin_l10n_import', { p_locale: 'en', p_items: [pack(one, { title: ' ' })] }), code('BAD_INPUT'));
  assert.deepEqual(await A('l10n_catalog', { p_locale: 'en' }), {});
  assert.equal(await A('l10n_item', { p_id: 'N-1', p_locale: 'en' }), null);
  assert.deepEqual(await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 9 }] }), ['N-1'], 'bản khác với bản đã xem thì không duyệt');
  assert.deepEqual(await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 1 }, { id: 'N-2', v: 1 }] }), []);
  assert.deepEqual(await A('l10n_catalog', { p_locale: 'en' }), { 'N-1': { sv: 1, texts: { title: 'Setup', summary: 'Stand firm' } } }, 'bài gốc chưa duyệt thì bản dịch cũng chưa hiện');
  const got = await A('l10n_item', { p_id: 'N-1', p_locale: 'en' });
  assert.deepEqual(got.texts, EN);
  assert.equal(await A('l10n_item', { p_id: 'N-2', p_locale: 'en' }), null);
});

test('AC09: tìm được bằng tiếng Anh và bằng thuật ngữ tiếng Việt', async () => {
  const ids = async (q, l = 'en') => (await A('l10n_search', { p_query: q, p_locale: l })).map((x) => x.id);
  assert.deepEqual(await ids('stand firm'), ['N-1']);
  assert.deepEqual(await ids('tu the'), ['N-1']);
  assert.deepEqual(await ids('không có'), []);
  assert.deepEqual(await ids('%'), []);
  assert.match((await A('l10n_search', { p_query: 'balls', p_locale: 'en' }))[0].text, /Putt 10 balls/);
});

test('AC12: sửa bản gốc làm bản dịch thành cũ, quay về được, bản sửa tay không bị ghi đè', async () => {
  const mine = { ...EN, title: 'Your setup' };
  assert.equal(await B('admin_l10n_save', { p_id: 'N-1', p_locale: 'en', p_version: 1, p_sv: 1, p_texts: mine }), 2);
  await assert.rejects(B('admin_l10n_save', { p_id: 'N-1', p_locale: 'en', p_version: 1, p_sv: 1, p_texts: EN }), code('STALE'));
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).texts.title, 'Setup', 'bản nháp chưa thay bản đang dùng');
  assert.equal((await B('admin_l10n_import', { p_locale: 'en', p_items: [pack(one)] })).kept, 1);
  await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 2 }] });
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).texts.title, 'Your setup');
  await assert.rejects(B('admin_l10n_withdraw', { p_id: 'N-1', p_locale: 'en', p_reason: '' }), code('BAD_INPUT'));
  await B('admin_l10n_withdraw', { p_id: 'N-1', p_locale: 'en', p_reason: 'Dịch sai', p_to: 1 });
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).texts.title, 'Setup');
  const newer = item('N-1', 'Tư thế', 'Putt 12 quả bóng');
  await load(newer);
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).texts.title, 'Setup', 'bản gốc mới chưa duyệt thì chưa đổi gì');
  await approveSource('N-1');
  assert.equal(await A('l10n_item', { p_id: 'N-1', p_locale: 'en' }), null, 'bản gốc đổi: cả mục về tiếng Việt');
  assert.deepEqual(await A('l10n_catalog', { p_locale: 'en' }), {});
  const row = (await B('admin_l10n_list', { p_locale: 'en' })).items['N-1'];
  assert.deepEqual([row.src, row.sv, row.liveSv], [2, 1, 1]);
  assert.deepEqual(await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 2 }] }), ['N-1'], 'không duyệt được bản dịch cũ');
  assert.equal((await B('admin_l10n_import', { p_locale: 'en', p_items: [pack(newer, { 'pages.0.blocks.0.text': 'Putt 12 balls' })] })).added, 1);
  await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 3 }] });
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).texts['pages.0.blocks.0.text'], 'Putt 12 balls');
  await B('admin_l10n_withdraw', { p_id: 'N-1', p_locale: 'en', p_reason: 'Gỡ hẳn' });
  assert.equal(await A('l10n_item', { p_id: 'N-1', p_locale: 'en' }), null);
  assert.equal((await B('admin_l10n_item', { p_id: 'N-1', p_locale: 'en' })).log[0].action, 'withdraw');
  await B('admin_l10n_approve', { p_locale: 'en', p_items: [{ id: 'N-1', v: 3 }] });
});

test('AC18: tắt tiếng Anh thì mọi người về tiếng Việt, lựa chọn vẫn giữ', async () => {
  await A('prefs_set', { p_country: 'US', p_lang: 'en', p_captions: true });
  await B('admin_l10n_switch', { p_locale: 'en', p_on: false });
  assert.deepEqual((await call('anon', null, 'l10n_config')).locales, ['vi']);
  assert.deepEqual(await A('l10n_catalog', { p_locale: 'en' }), {});
  assert.equal(await A('l10n_item', { p_id: 'N-1', p_locale: 'en' }), null);
  assert.equal((await A('prefs_get')).lang, 'en');
  await assert.rejects(B('admin_l10n_switch', { p_locale: 'vi', p_on: false }), code('BAD_INPUT'));
  await B('admin_l10n_switch', { p_locale: 'en', p_on: true });
  assert.equal((await A('l10n_item', { p_id: 'N-1', p_locale: 'en' })).v, 3);
});

test('Đo lường: chỉ nhận tên và thuộc tính trong danh sách, có giới hạn', async () => {
  const e = (name, props = {}) => ({ name, props, t: Date.now() });
  assert.equal(await A('track_events', { p_events: [e('video_impression', { country: 'VN', local_global: 'local', email: 'a@x' }), e('la'), e('translation_issue_reported', { entity_id: 'N-1' })] }), 2);
  assert.deepEqual((await db.query(`select props from private.app_events where name = 'video_impression'`)).rows[0].props, { country: 'VN', local_global: 'local' });
  assert.equal(await A('track_events', { p_events: Array.from({ length: 80 }, () => e('video_impression')) }), 50);
  assert.equal(await A('track_events', { p_events: { x: 1 } }), 0);
  await assert.rejects(call('anon', null, 'track_events', { p_events: [] }), /permission denied/);
  assert.equal((await B('admin_l10n_list', { p_locale: 'en' })).items['N-1'].issues, 1);
  const s = await B('admin_l10n_stats');
  assert.equal(s.users['US/en'], 1);
  assert.equal(s.events.video_impression, 51);
});

test('AC10, AC11: 3 trên 20 video trong nước, không trùng, thiếu thì lấp bằng video quốc tế', () => {
  const v = (id, vn) => ({ id: String(id), vn });
  const isVn = (x) => x.vn;
  const all = Array.from({ length: 100 }, (_, i) => v(i, i % 5 === 4));
  const head = all.slice(0, 6);
  const { list, short } = balanceLocal(head, all.slice(6), isVn);
  const shown = [...head, ...list];
  assert.deepEqual(shown.map((x) => +x.id).sort((a, b) => a - b), all.map((x) => +x.id), 'không mất, không trùng');
  for (const from of [0, 20, 40]) {
    const n = shown.slice(from, from + LOCAL.per).filter(isVn).length;
    assert.ok(n >= LOCAL.min && n <= LOCAL.max, `${from}: ${n}`);
  }
  assert.equal(short, 0);
  const few = balanceLocal(Array.from({ length: 5 }, (_, i) => v(i, false)), [...Array.from({ length: 40 }, (_, i) => v(200 + i, false)), v(90, true)], isVn);
  assert.ok(few.short > 0);
  assert.equal(few.list.filter(isVn).length, 1);
  assert.ok(typeof videoFront === 'function');
  const u = embedUrl('a b', 'en', true);
  assert.match(u, /^https:\/\/www\.youtube\.com\/embed\/a%20b\?/);
  assert.match(u, /hl=en&cc_lang_pref=en&cc_load_policy=1/);
  assert.doesNotMatch(embedUrl('x', 'vi', false), /cc_load_policy/);
});

test('AC14, AC15: bản dịch đủ câu, giữ số, giữ chỗ điền; mã, link, hình lấy từ bản gốc', () => {
  const src = { title: 'Đánh 12,5 m', url: 'https://x/đ', blocks: [{ t: 'callout', label: 'MẸO', text: 'Còn {n} quả' }] };
  const t = textsOf(src);
  assert.deepEqual(Object.keys(t), ['title', 'blocks.0.label', 'blocks.0.text']);
  const good = { 'title': 'Hit 12.5 m', 'blocks.0.label': 'TIP', 'blocks.0.text': '{n} left' };
  assert.deepEqual(checkTexts(t, good), []);
  const kinds = (o) => checkTexts(t, { ...good, ...o }).map((p) => p.kind);
  assert.deepEqual(kinds({ title: 'Hit 13 m' }), ['number']);
  assert.deepEqual(kinds({ 'blocks.0.text': 'left' }), ['token']);
  assert.deepEqual(kinds({ title: 'Đánh 12.5 m' }), ['vietnamese']);
  assert.deepEqual(kinds({ title: '' }), ['missing']);
  assert.deepEqual(kinds({ x: 'y' }), ['extra']);
  const out = withTexts(src, good);
  assert.deepEqual([out.url, out.blocks[0].raw, out.blocks[0].label], ['https://x/đ', 'MẸO', 'TIP']);
  const items = [{ id: 'a', v: 2, title: 'Một', summary: '' }];
  assert.equal(localize(items, { a: { sv: 1, texts: { title: 'One' } } })[0].title, 'Một');
  assert.equal(localize(items, { a: { sv: 2, texts: { title: 'One' } } })[0].title, 'One');
});

test('AC08: mọi câu giao diện và bài Newbie đều có bản tiếng Anh sạch', async () => {
  const json = (f) => JSON.parse(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'));
  const dict = json('i18n/en.json');
  const { keysInCode } = await import('./i18n-keys.mjs');
  const keys = keysInCode();
  assert.deepEqual(keys.filter((k) => !dict[k]?.trim()), []);
  const holes = (s) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join();
  for (const [k, v] of Object.entries(dict)) assert.equal(holes(v), holes(k), k);
  assert.deepEqual(checkTexts(textsOf(json('content/content.json')), json('content/en.json')).filter((p) => p.kind !== 'number' && p.kind !== 'long'), []);
});

test('trang quản trị bản dịch: trạng thái từng mục và phần trăm đã có tiếng Anh', () => {
  const row = (o) => ({ src: 2, srcLive: 2, v: 3, live: 3, sv: 2, liveSv: 2, edited: false, issues: 0, ...o });
  assert.equal(l10nState(undefined), 'missing');
  assert.equal(l10nState(row({ v: null, live: null, sv: null, liveSv: null })), 'missing');
  assert.equal(l10nState(row({})), 'live');
  assert.equal(l10nState(row({ live: null, liveSv: null })), 'draft');
  assert.equal(l10nState(row({ src: 4, srcLive: 4 })), 'stale');
  // Có bản sửa tiếng Việt chưa duyệt: học viên vẫn dùng bản cũ và bản dịch của nó
  assert.equal(l10nState(row({ src: 4 })), 'live');
  assert.equal(shown(row({ srcLive: 4 })), false);
  assert.deepEqual(coverage({ a: row({}), b: row({ live: null, liveSv: null }), c: row({ srcLive: null }), d: row({}) }), { done: 2, all: 3, percent: 66 });
  assert.equal(coverage({}).percent, 0);
});

test('lịch giải và kết quả nhập tay: mọi câu tiếng Việt đều có bản tiếng Anh', () => {
  const json = (f) => JSON.parse(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'));
  const en = json('i18n/en.json');
  const missing = [];
  // Tên người, tên báo và link giữ nguyên
  const walk = (v, key) => {
    if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
    else if (typeof v === 'string' && !['name', 'source', 'url', 'id'].includes(key) && /[\u0102\u0103\u0110\u0111\u01A0\u01A1\u01AF\u01B0\u1EA0-\u1EF9]/.test(v) && !en[v]) missing.push(v);
  };
  const { tournaments } = json('content/live/tournaments.json');
  walk(tournaments);
  walk(json('content/live/results.json'));
  for (const t of tournaments) if (/[\u0102\u0103\u0110\u0111\u01A0\u01A1\u01AF\u01B0\u1EA0-\u1EF9]/.test(t.name) && !en[t.name]) missing.push(t.name);
  assert.deepEqual(missing, []);
});

test('Thành phần trên thanh tiêu đề được truyền dạng hàm trả về thẻ, không truyền thẳng', () => {
  // Thư viện gọi headerLeft như hàm thường. Truyền thẳng thành phần có hook thì app Android văng khi sang trang khác
  const files = readdirSync('src/app', { recursive: true }).filter((f) => f.endsWith('.tsx'));
  for (const f of files)
    for (const m of readFileSync(`src/app/${f}`, 'utf8').matchAll(/\b(?:headerLeft|headerRight|headerTitle|headerBackground|header):([^\n]*)/g))
      assert.doesNotMatch(m[1].replace(/<[A-Z]\w*/g, ''), /(?:^|[?:]\s*)\s*[A-Z]\w*\s*[,}\n]?$/, `${f}: ${m[0]}`);
});

test('nạp file: tự nhận ra giáo trình tiếng Việt hay bản dịch tiếng Anh', async () => {
  assert.equal(readContentFile('\uFEFF[{"id":"a"}]').locale, 'vi');
  const en = readContentFile(JSON.stringify({ locale: 'en', items: Array.from({ length: 16 }, (_, i) => ({ id: `N-${i}` })) }));
  assert.equal(en.locale, 'en');
  for (const bad of ['', 'x', 'null', '[]', '{}', '"a"', '{"locale":"ja","items":[{}]}', '{"locale":"en","items":[]}']) assert.equal(readContentFile(bad), null, bad);
  const calls = [];
  const note = await importContent(en, async (fn, args) => (calls.push([fn, args.p_locale, args.p_items.length]), { added: args.p_items.length, same: 0, kept: 0, changed: [], unknown: [] }), () => {});
  assert.deepEqual(calls, [['admin_l10n_import', 'en', 15], ['admin_l10n_import', 'en', 1]]);
  assert.match(note, /16/);
});
