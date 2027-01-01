import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { STUB } from './social/db.mjs';
import { applyReply, editSession, filterItems, mergeSessions, newSession, nextSteps } from '../src/lib/academyRules.ts';
import { buildScene, flightOf, quietScene, thumbSvg } from '../src/lib/simScene.ts';
import { setAt, textFields } from '../src/lib/contentText.ts';
import { emptyProgress, mergeProgress } from '../src/lib/progressState.ts';
import { COMPARE, BENEFITS, FREE_HOLES, FREE_LESSONS, FREE_QUICK, fullAccess, isNewbieItem, newbieItem } from '../src/lib/premiumRules.ts';
import { holeOf } from '../src/sim/holes.ts';
import { DRILLS, SKILLS } from '../src/content/drills.ts';
import { breakTarget, convert, practiceResult, trackByHandicap } from '../src/lib/practiceRules.ts';

const read = (f) => readFile(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const db = new PGlite();
await db.exec(STUB);
await db.exec(await read('schema.sql'));
await db.exec(await read('social.sql'));
await db.exec(await read('academy.sql'));
await db.exec(await read('academy.sql')); // chạy lại phải an toàn
await db.exec(await read('l10n.sql'));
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

const APPROACH = { mode: 'shots', sets: [100, 130, 160].map((t) => ({ label: `${t} yd`, of: 6, target: t })), need: 12, unit: 'yd', tol: 0.12, how: ['Đánh 6 cú mỗi mốc'], minutes: 40, gear: 'Sắt', place: 'Sân tập' };
const COUNT = { mode: 'count', sets: [{ label: 'Lượt 1', of: 10 }, { label: 'Lượt 2', of: 10 }], each: 7, how: ['x'], minutes: 5, gear: 'PW', place: 'Sân tập' };
const page = (text) => ({ pages: [{ kicker: 'BÀI 1', title: 'Một', blocks: [{ t: 'p', text }] }] });
const items = [
  { id: 'N-90', type: 'session', levels: ['newbie'], skill: 'setup', title: 'Bài miễn phí', summary: '', rel: [], body: page('Đứng vững') },
  { id: 'B90-03', type: 'session', levels: ['b90'], skill: 'approach', title: 'Kiểm soát khoảng cách', summary: 'Sai số dọc và ngang', rel: [], body: page('Bóng lệch phải thì ghi số dương, vùng phân tán rộng') },
  { id: 'DR-B90-03-01', type: 'drill', levels: ['b90'], skill: 'approach', title: 'Approach ba mốc', summary: '', parent: 'B90-03', rel: ['B90-03'], body: { protocol: APPROACH } },
  { id: 'DR-B100-03-01', type: 'drill', levels: ['b100'], skill: 'iron', title: 'Chạm sạch', summary: '', parent: null, rel: [], body: { protocol: COUNT } },
];
const shots = (list, over = {}) => list.flatMap((l, set) => l.map((carry) => ({ set, carry, side: 2, source: 'measured', ...over })));
const good = [[100, 101, 99, 100, 120, 80], [130, 129, 131, 130, 128, 100], [160, 158, 162, 161, 159, 130]];
const sql = async (p, d) => (await db.query('select private.practice_result($1, $2) as r', [JSON.stringify(p), JSON.stringify(d)])).rows[0].r;

test('Chỉ quản trị viên nạp và duyệt; bản nháp không lộ ra ngoài', async () => {
  await assert.rejects(A('admin_content_import', { p_items: items, p_from: 0 }), code('ADMIN'));
  await assert.rejects(call('anon', null, 'academy_catalog'), /permission denied/);
  await assert.rejects(db.transaction(async (tx) => { await tx.exec('set local role authenticated'); await tx.query('select * from private.content_revisions'); }), /permission denied/);
  await assert.rejects(call('authenticated', null, 'academy_catalog'), code('SIGN_IN'));
  assert.equal(await B('admin_content_import', { p_items: items, p_from: 0 }), 4);
  assert.equal(await B('admin_content_import', { p_items: items, p_from: 0 }), 0, 'nạp lại file cũ không tạo bản mới');
  assert.equal((await A('academy_catalog')).items.length, 0);
  assert.equal((await A('academy_search', { p_query: 'phan tan' })).length, 0);
  await assert.rejects(A('academy_item', { p_id: 'B90-03' }), code('NOT_FOUND'));
  await assert.rejects(A('academy_catalog', { p_review: true }), code('ADMIN'));
  await assert.rejects(A('academy_item', { p_id: 'B90-03', p_review: true }), code('ADMIN'));
  await assert.rejects(A('practice_save', { p_id: randomUUID(), p_drill: 'DR-B90-03-01', p_version: 1, p_rev: 0, p_status: 'in_progress', p_data: {}, p_started: new Date().toISOString() }), code('NOT_FOUND'));
  assert.equal((await B('academy_catalog', { p_review: true })).items.length, 4);
  assert.deepEqual(await B('admin_content_approve', { p_items: items.map((i) => ({ id: i.id, v: 1 })) }), []);
  assert.deepEqual((await A('academy_catalog')).items.map((i) => i.id), items.map((i) => i.id));
});

test('Sửa bài đã duyệt: học viên vẫn thấy bản cũ tới khi duyệt lại; không duyệt nhầm bản chưa xem', async () => {
  const it = await B('academy_item', { p_id: 'B90-03', p_review: true });
  assert.equal(await B('admin_content_save', { p_id: 'B90-03', p_version: 1, p_title: 'Tên mới', p_summary: it.summary, p_body: it.body }), 2);
  await assert.rejects(B('admin_content_save', { p_id: 'B90-03', p_version: 1, p_title: 'Khác', p_summary: '', p_body: it.body }), code('STALE'));
  assert.equal((await A('academy_item', { p_id: 'B90-03' })).title, 'Kiểm soát khoảng cách');
  assert.deepEqual(await B('admin_content_approve', { p_items: [{ id: 'B90-03', v: 1 }] }), ['B90-03']);
  await B('admin_content_approve', { p_items: [{ id: 'B90-03', v: 2 }] });
  assert.equal((await A('academy_item', { p_id: 'B90-03' })).title, 'Tên mới');
  await assert.rejects(B('admin_content_withdraw', { p_id: 'B90-03', p_reason: '' }), code('BAD_INPUT'));
  await B('admin_content_withdraw', { p_id: 'B90-03', p_reason: 'Sai hình' });
  await assert.rejects(A('academy_item', { p_id: 'B90-03' }), code('NOT_FOUND'));
  await B('admin_content_approve', { p_items: [{ id: 'B90-03', v: 2 }] });
  assert.deepEqual((await B('academy_item', { p_id: 'B90-03', p_review: true })).log.map((l) => l.action), ['approve', 'withdraw', 'approve', 'approve']);
});

test('Tìm không dấu trong toàn văn', async () => {
  const r = await A('academy_search', { p_query: 'PHÂN tan' });
  assert.equal(r[0].id, 'B90-03');
  assert.match(r[0].text, /vùng phân tán rộng/);
  assert.equal((await A('academy_search', { p_query: 'b90-03' })).length, 1 + 1);
  assert.equal((await A('academy_search', { p_query: 'khong co gi' })).length, 0);
});

test('AT-02 thành viên: còn hạn thì mở, hết hạn thì khóa, mục miễn phí luôn mở, lịch sử vẫn còn', async () => {
  await B('admin_members_only', { p_on: true });
  // Cấp Newbie không còn tự mở, chỉ mục được đánh dấu miễn phí
  await assert.rejects(A('academy_item', { p_id: 'N-90' }), code('MEMBERS'));
  await assert.rejects(A('admin_item_free', { p_id: 'N-90', p_on: true }), code('ADMIN'));
  await B('admin_item_free', { p_id: 'N-90', p_on: true });
  await B('admin_item_free', { p_id: 'N-90', p_on: true });
  await db.query(`update private.academy_flags set free_ids = array_remove(free_ids, 'B90-03')`);
  assert.equal((await db.query(`select cardinality(array_positions(free_ids, 'N-90')) as n from private.academy_flags`)).rows[0].n, 1, 'mở hai lần không nhân đôi');
  await assert.rejects(A('academy_item', { p_id: 'B90-03' }), code('MEMBERS'));
  assert.equal((await A('academy_item', { p_id: 'N-90' })).id, 'N-90');
  assert.equal((await A('academy_catalog')).items.find((i) => i.id === 'B90-03').locked, true);
  assert.equal((await A('academy_search', { p_query: 'phan tan' }))[0].text, null, 'không lộ đoạn trích');
  await assert.rejects(A('admin_member_set', { p_user: an, p_until: '2099-01-01' }), code('ADMIN'));
  await B('admin_member_set', { p_user: an, p_until: new Date(Date.now() + 60_000).toISOString() });
  assert.equal((await A('academy_item', { p_id: 'B90-03' })).id, 'B90-03');
  await assert.rejects(C('academy_item', { p_id: 'B90-03' }), code('MEMBERS'));
  const id = randomUUID();
  await A('practice_save', { p_id: id, p_drill: 'DR-B90-03-01', p_version: 1, p_rev: 0, p_status: 'in_progress', p_data: { shots: shots([[100]]) }, p_started: new Date().toISOString() });
  await B('admin_member_set', { p_user: an, p_until: new Date(Date.now() - 1000).toISOString() });
  await assert.rejects(A('academy_item', { p_id: 'B90-03' }), code('MEMBERS'));
  assert.equal((await A('practice_list')).length, 1);
  await B('admin_members_only', { p_on: false });
  await A('practice_delete', { p_id: id });
});

test('Go Live đợt 1: đúng 12 bài mẫu, 8 bài tập và mẹo hôm nay mở cho Free; khách, thành viên, quản trị đúng quyền', async () => {
  const mk = (id, type, level, skill = 'swing') => ({ id, type, levels: [level], skill, title: `Mục ${id}`, summary: '', rel: [], body: type === 'drill' ? { protocol: COUNT } : page(`Nội dung ${id}`) });
  const two = (n) => String(n).padStart(2, '0');
  const list = [
    ...['B100', 'B90', 'B80'].flatMap((l) => [1, 2, 3, 4].map((n) => mk(`${l}-${two(n)}`, 'session', l.toLowerCase()))),
    ...[1, 2, 3, 4].map((n) => mk(`E${two(n)}`, 'expert', 'expert')),
    ...['01', '02', '03', '08', '09', '10', '11'].flatMap((n) => [mk(`DR-B100-${n}-01`, 'drill', 'b100'), mk(`DR-B100-${n}-02`, 'drill', 'b100')]),
    mk('DR-B80-05-01', 'drill', 'b80'),
    ...[1, 2, 3].map((n) => mk(`T00${n}`, 'tip', 'newbie')),
  ];
  await B('admin_content_import', { p_items: list, p_from: 100 });
  const all = (await B('academy_catalog', { p_review: true })).items;
  await B('admin_content_approve', { p_items: all.filter((i) => i.live !== i.v).map((i) => ({ id: i.id, v: i.v })) });
  await db.query('update private.academy_flags set members_only = true, free_ids = default');
  const cat = await C('academy_catalog');
  const open = cat.items.filter((i) => !i.locked).map((i) => i.id).sort();
  const samples = ['B100', 'B90', 'B80'].flatMap((l) => [1, 2, 3].map((n) => `${l}-${two(n)}`)).concat(['E01', 'E02', 'E03']);
  const drills = ['DR-B100-01-01', 'DR-B100-02-01', 'DR-B100-03-01', 'DR-B100-08-01', 'DR-B100-09-01', 'DR-B100-10-01', 'DR-B100-11-01', 'DR-B80-05-01'];
  assert.match(cat.daily, /^T00[123]$/);
  assert.deepEqual(open, [...samples, ...drills, cat.daily].sort());
  // Gọi thẳng hàm, không qua giao diện
  for (const i of cat.items) {
    if (i.locked) await assert.rejects(C('academy_item', { p_id: i.id }), code('MEMBERS'), i.id);
    else assert.equal((await C('academy_item', { p_id: i.id })).id, i.id);
  }
  assert.equal(await C('l10n_item', { p_id: 'B100-04', p_locale: 'en' }), null);
  const save = (who, drill) => who('practice_save', { p_id: randomUUID(), p_drill: drill, p_version: cat.items.find((i) => i.id === drill).v, p_rev: 0, p_status: 'in_progress', p_data: {}, p_started: new Date().toISOString() });
  await save(C, 'DR-B100-02-01');
  await assert.rejects(save(C, 'DR-B100-02-02'), code('MEMBERS'));
  await assert.rejects(call('anon', null, 'academy_item', { p_id: 'B100-01' }), /permission denied/);
  await B('admin_member_set', { p_user: an, p_until: new Date(Date.now() + 60_000).toISOString() });
  for (const who of [A, B]) assert.equal((await who('academy_catalog')).items.filter((i) => i.locked).length, 0);
  await save(A, 'DR-B100-02-02');
  // Thách đấu: máy chủ chặn tài khoản Free tạo và nhận, vẫn cho từ chối
  for (const [who, name] of [[A, 'An'], [C, 'Bình']]) await who('golfer_save', { p_name: name, p_level: 'b90', p_by_name: false, p_terms: true });
  const codeOf = async (who) => (await who('social_me')).profile.code;
  const [a, c] = [await codeOf(A), await codeOf(C)];
  await C('friend_answer', { p_id: (await A('friend_ask', { p_code: c })).id, p_accept: true });
  const duel = (codes) => db.query(`select to_json($1::text[]) as x`, [codes]).then(() => ({ p_key: randomUUID(), p_kind: 'drill', p_setup: { drill: 'chip-10' }, p_hours: 24 }));
  const create = async (uid, codes) => {
    const args = await duel(codes);
    return db.transaction(async (tx) => {
      await tx.exec('set local role authenticated');
      await tx.query(`select set_config('request.uid', $1, true)`, [uid]);
      return (await tx.query('select public.challenge_create($1, $2, $3, $4, $5) as out', [args.p_key, args.p_kind, JSON.stringify(args.p_setup), codes, args.p_hours])).rows[0].out;
    });
  };
  await assert.rejects(create(binh, [a]), code('MEMBERS'));
  const g = await create(an, [c]);
  await assert.rejects(C('challenge_answer', { p_id: g.id, p_accept: true }), code('MEMBERS'));
  await C('challenge_answer', { p_id: g.id, p_accept: false });
  await B('admin_members_only', { p_on: false });
  assert.ok((await create(binh, [a])).id, 'tắt giới hạn thì mở lại cho mọi người');
  // Trả lại trạng thái cho các bài sau
  await db.query('delete from private.practice_sessions');
  await B('admin_member_set', { p_user: an, p_until: null });
});

test('Go Live đợt 1: quyền phía app khớp với danh sách đã duyệt', () => {
  const now = Date.parse('2027-01-02T00:00:00Z');
  const c = { admin: false, membersOnly: true, until: null };
  assert.equal(fullAccess(c, now), false);
  assert.equal(fullAccess({ ...c, until: '2027-01-01T00:00:00Z' }, now), false);
  assert.equal(fullAccess({ ...c, until: '2027-01-03T00:00:00Z' }, now), true);
  assert.equal(fullAccess({ ...c, admin: true }, now), true);
  assert.equal(fullAccess({ ...c, membersOnly: false }, now), true);
  assert.equal(FREE_LESSONS, 3);
  assert.deepEqual(FREE_HOLES.map((h) => holeOf(h).id), FREE_HOLES);
  // Mỗi nhóm kỹ năng đúng một bài nhanh
  assert.deepEqual(FREE_QUICK.map((id) => DRILLS.find((d) => d.id === id).skill).sort(), SKILLS.map((s) => s.key).sort());
  for (const list of Object.values(BENEFITS)) assert.ok(list.length >= 1 && list.length <= 3);
  // Đợt 1 không được có giá hay lời mời mua
  assert.doesNotMatch(JSON.stringify([COMPARE(), BENEFITS]), /\d[.,]\d{3}|đồng|₫|USD|\$|liên hệ/i);
});

test('AT-05 approach B90-03: đạt, chưa đạt, thiếu cú, ước lượng; máy và máy chủ chấm giống nhau', async () => {
  const cases = [
    [{ unit: 'yd', shots: shots(good) }, 'pass'],
    [{ unit: 'yd', shots: shots(good.map((l) => l.map((c, i) => (i < 3 ? c : c * 0.7)))) }, 'fail'],
    [{ unit: 'yd', shots: shots(good).slice(1) }, 'insufficient'],
    [{ unit: 'yd', shots: shots(good).map((s, i) => (i ? s : { ...s, valid: false, why: 'Bóng hỏng' })) }, 'insufficient'],
    [{ unit: 'yd', shots: shots(good).map((s, i) => (i ? s : { ...s, source: 'estimated' })) }, 'estimated'],
    [{ unit: 'm', shots: shots(good.map((l) => l.map((c) => c * 0.9144))) }, 'pass'],
    [{}, 'insufficient'],
  ];
  for (const [d, want] of cases) {
    const r = practiceResult(APPROACH, d);
    assert.equal(r.verdict, want);
    assert.deepEqual(await sql(APPROACH, d), r);
  }
  const mid = practiceResult({ ...APPROACH, sets: [{ label: '130', of: 6, target: 130 }] }, { shots: shots([[120, 125, 128, 129, 133, 135]]) });
  assert.equal(mid.sets[0].mid, 128.5);
  // Đúng mép 12% vẫn đạt, hơn một chút thì không
  assert.equal(practiceResult(APPROACH, { shots: shots([[88, 112, 87.9, 112.1]]) }).sets[0].hit, 2);
});

test('Các kiểu bài khác cũng chấm giống nhau', async () => {
  const m = (h, n) => Array.from({ length: n }, (_, i) => (i < h ? 1 : 0));
  const measure = { ...COUNT, each: undefined, mode: 'measure', unit: 'yd', sets: [{ label: 'PW', of: 3 }] };
  const clean = (p) => JSON.parse(JSON.stringify(p));
  for (const [p, d, want] of [
    [COUNT, { marks: [m(7, 10), m(7, 10)] }, 'pass'],
    [COUNT, { marks: [m(10, 10), m(6, 10)] }, 'fail'],
    [COUNT, { marks: [m(7, 10), m(7, 9)] }, 'insufficient'],
    [{ ...COUNT, each: undefined }, { marks: [m(1, 10), m(2, 10)] }, 'recorded'],
    [measure, { unit: 'm', values: [[91.44, 100, 82.3]] }, 'recorded'],
    [measure, { values: [] }, 'insufficient'],
    [{ ...COUNT, mode: 'log', sets: [] }, { notes: 'Chốt hai nhóm ưu tiên' }, 'recorded'],
    [{ ...COUNT, mode: 'log', sets: [] }, { notes: '  ' }, 'insufficient'],
  ]) {
    const r = practiceResult(clean(p), d);
    assert.equal(r.verdict, want);
    assert.deepEqual(await sql(clean(p), d), r);
  }
});

test('AT-06 đổi đơn vị', () => {
  assert.equal(convert(100, 'yd', 'm'), 91.44);
  assert.ok(Math.abs(convert(91.44, 'm', 'yd') - 100) < 1e-9);
  const r = practiceResult(APPROACH, { unit: 'yd', shots: [{ set: 0, carry: 100, side: -8, source: 'measured' }] });
  assert.equal(r.sets[0].side, -8, 'lệch trái giữ số âm');
});

test('AT-07 lưu nháp, gửi lại không tạo phiên trùng, hai máy sửa cùng lúc báo xung đột', async () => {
  const id = randomUUID();
  const save = (rev, status, data, by = A) => by('practice_save', { p_id: id, p_drill: 'DR-B90-03-01', p_version: 1, p_rev: rev, p_status: status, p_data: data, p_started: new Date().toISOString() });
  assert.equal((await save(0, 'in_progress', { unit: 'yd', shots: shots([[100]]) })).rev, 1);
  assert.equal((await save(0, 'in_progress', { unit: 'yd', shots: shots([[100]]) })).rev, 1);
  assert.equal((await save(1, 'in_progress', { unit: 'yd', shots: shots([[100, 101]]) })).rev, 2);
  await assert.rejects(save(1, 'in_progress', { unit: 'yd', shots: [] }), code('CONFLICT'));
  const full = { unit: 'yd', shots: shots(good) };
  const done = await save(2, 'completed', full);
  assert.equal(done.result.verdict, 'pass');
  assert.equal((await save(2, 'completed', full)).rev, done.rev, 'gửi lại nhận đúng kết quả cũ');
  await assert.rejects(save(3, 'in_progress', full), code('CONFLICT'));
  assert.equal((await A('practice_list')).length, 1);
  // AT-08: người khác không thấy, không ghi đè, không xóa được
  assert.equal((await C('practice_list')).length, 0);
  await assert.rejects(save(3, 'completed', full, C), code('NOT_FOUND'));
  await C('practice_delete', { p_id: id });
  assert.equal((await A('practice_list')).length, 1);
  await assert.rejects(A('practice_save', { p_id: randomUUID(), p_drill: 'DR-B90-03-01', p_version: 1, p_rev: 0, p_status: 'completed', p_data: { shots: [{ set: 'x', carry: 1 }] }, p_started: null }), code('BAD_INPUT'));
});

test('Phiên cũ giữ bản bài tập lúc bắt đầu khi giáo trình đổi mức', async () => {
  const it = await B('academy_item', { p_id: 'DR-B90-03-01', p_review: true });
  await B('admin_content_save', { p_id: it.id, p_version: 1, p_title: it.title, p_summary: '', p_body: { protocol: { ...APPROACH, need: 18 } } });
  await B('admin_content_approve', { p_items: [{ id: it.id, v: 2 }] });
  const [s] = await A('practice_list');
  assert.equal(s.protocol.need, 12);
  assert.equal(s.result.verdict, 'pass');
});

test('AT-01 cấp độ gợi ý theo handicap; AT-09 vòng 18 hố', () => {
  assert.deepEqual([54, 25, 24.9, 15, 14.9, 5, 4.9, 0, null].map(trackByHandicap), ['b100', 'b100', 'b90', 'b90', 'b80', 'b80', 'expert', 'expert', null]);
  const r = (date, total, holes = 18) => ({ course: 'x', date, holes, total });
  assert.equal(breakTarget([r('2026-01-01', 80), r('2026-02-01', 99), r('2026-03-01', 104), r('2026-04-01', 98), r('2026-05-01', 45, 9)], 99).reached, true);
  assert.equal(breakTarget([r('2026-01-01', 80), r('2026-02-01', 100), r('2026-03-01', 104), r('2026-04-01', 98)], 99).reached, false);
});

const drill = { id: 'DR-B90-03-01', v: 1, title: 'Approach', skill: 'approach', protocol: APPROACH };
test('AT-07 trên máy: mất mạng giữ nháp, ghi tiếp trong lúc gửi, xung đột thì tách thành hai phiên', () => {
  const a = editSession(newSession('s1', drill, 'yd'), { unit: 'yd', shots: shots([[100]]) });
  assert.equal(a.pending, true);
  assert.deepEqual(applyReply({ s1: a }, a, { code: 'NETWORK' }, () => 'x'), { s1: a });
  const ok = { ...a, rev: 1, pending: undefined };
  assert.equal(applyReply({ s1: a }, a, { ok }, () => 'x').s1.pending, undefined);
  const b = editSession(a, { unit: 'yd', shots: shots([[100, 101]]) });
  const mid = applyReply({ s1: b }, a, { ok }, () => 'x').s1;
  assert.equal(mid.data.shots.length, 2);
  assert.deepEqual([mid.rev, mid.pending], [1, true]);
  const two = applyReply({ s1: b }, b, { code: 'CONFLICT' }, () => 's2');
  assert.deepEqual(Object.keys(two), ['s2']);
  assert.deepEqual([two.s2.rev, two.s2.split, two.s2.data.shots.length], [0, true, 2]);
  assert.deepEqual(Object.keys(mergeSessions(two, [ok])).sort(), ['s1', 's2']);
  assert.equal(applyReply({ s1: b }, b, { code: 'MEMBERS' }, () => 'x').s1.error, 'MEMBERS');
  assert.equal(editSession(a, { shots: shots(good) }, 'completed').result.verdict, 'pass');
});

test('AT-10 gợi ý kèm lý do, không đoán khi thiếu dữ liệu', () => {
  const cat = items.map((i) => ({ clubs: [], v: 1, locked: false, pages: i.body.pages?.length ?? 0, protocol: i.body.protocol ?? null, ...i }));
  const first = nextSteps(cat, 'b90', {}, {});
  assert.deepEqual(first.map((s) => s.key), ['lesson', 'drill']);
  assert.match(first[1].reason, /Chưa có kết quả nào/);
  const failed = { ...editSession(newSession('f', drill, 'yd'), { shots: shots(good.map((l) => l.map((c) => c * 0.7))) }, 'completed') };
  const open = newSession('o', drill, 'yd', '2030-01-01T00:00:00Z');
  const s = nextSteps(cat, 'b90', { 'B90-03:0': true }, { f: failed, o: open });
  assert.deepEqual(s.map((x) => x.key), ['open', 'failed']);
  assert.match(s[1].reason, /0\/18/);
  assert.equal(nextSteps(cat.map((i) => ({ ...i, locked: true })), 'b90', {}, {}).length, 0, 'không gợi ý mục đang khóa');
});

test('Lọc kho bài, lưu tip và gộp hai máy', () => {
  const cat = items.map((i) => ({ clubs: [], ...i }));
  const f = { types: null, level: 'all', skill: 'all', q: '', saved: false };
  assert.deepEqual(filterItems(cat, { ...f, q: 'khoang cach' }, {}).map((i) => i.id), ['B90-03']);
  assert.deepEqual(filterItems(cat, { ...f, saved: true }, { 'N-90': { on: true, at: '1' }, 'B90-03': { on: false, at: '2' } }).map((i) => i.id), ['N-90']);
  const at = (on, at) => ({ ...emptyProgress, marks: { T001: { on, at } }, done: { 'B90-03:1': true } });
  assert.equal(mergeProgress(at(false, '2'), at(true, '1')).marks.T001.on, false);
  assert.equal(mergeProgress(at(false, '1'), at(true, '2')).marks.T001.on, true);
  assert.equal(mergeProgress(at(false, '1'), emptyProgress).done['B90-03:1'], true);
});

test('Ô sửa chữ của trang duyệt không đụng tới hình và mã', () => {
  const body = { pages: [{ kicker: 'A', title: 'B', blocks: [{ t: 'p', text: 'C' }, { t: 'img', src: 'data:x', caption: 'D' }, { t: 'table', rows: [['E']] }] }], case: { q: 'F', options: [{ v: 'good', text: 'G', why: 'H' }] } };
  assert.deepEqual(textFields(body).map((x) => x.value), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  const next = setAt(body, ['pages', 0, 'blocks', 0, 'text'], 'mới');
  assert.equal(next.pages[0].blocks[0].text, 'mới');
  assert.equal(body.pages[0].blocks[0].text, 'C');
  assert.ok(Array.isArray(next.pages));
});

const SIMS = [
  { k: 'hole', d1: 300, fw: [[50, 0, 30], [300, 4, 30]], green: { d: 280, x: 0, w: 26, l: 24 }, pin: [280, 3], haz: [{ t: 'ob', d: 200, x: 40, l: 80, w: 20, label: 'OB' }], shots: [{ a: [0, 0], b: [200, 4], label: 'Driver' }], dots: { n: 12, d: 200, x: 0, sd: 9, sx: 8 } },
  { k: 'flight', max: 160, green: [120, 150], pin: 135, wind: -1, haz: [{ t: 'tree', a: 40, b: 55, h: 20 }], shots: [{ carry: 128, apex: 30, roll: 5, label: 'Sắt 8' }] },
  { k: 'putt', dist: 9, ring: 1.5, slope: 'right', gate: true, putts: [{ over: 0.8, side: 0.3, brk: 0.4, label: 'Vừa tới' }] },
  { k: 'face', cases: [{ face: 0, path: -4, name: 'Cong phải' }, { face: 0, path: 4, name: 'Cong trái' }] },
  { k: 'strike', club: 'driver', dots: [[-0.6, 0, 'bad']] },
  { k: 'low', cases: [{ name: 'Sạch', low: 11, deep: 6 }] },
];
const sceneOk = (sim, id) => {
  const c = buildScene(sim);
  if (['bars', 'steps', 'fig'].includes(sim.k)) return assert.equal(c, null);
  assert.ok(!/NaN|undefined|Infinity/.test(c.svg), id);
  for (const l of c.labels) assert.ok(l.x >= 0 && l.x <= c.w && l.y >= 0 && l.y <= c.h, `${id}: nhãn ${l.text} ra ngoài hình`);
  for (const m of c.movers) {
    assert.ok(m.pts.length > 1 && m.pts.flat().every(Number.isFinite), id);
    assert.ok(m.delay + m.ms <= c.total + 1, `${id}: hoạt cảnh dài hơn thời gian chạy`);
  }
};
test('Hình mô phỏng: dựng được cảnh, đúng chiều cong và không lộ đáp án', () => {
  SIMS.forEach((s) => sceneOk(s, s.k));
  assert.ok(flightOf(0, -4).curve > 0 && flightOf(0, 4).curve < 0, 'thuận phải: đường gậy sang trái thì bóng cong phải');
  const q = quietScene(SIMS[0]);
  assert.ok(!q.shots && !q.dots && !q.zone && q.haz.length === 1);
  assert.deepEqual(q.ball, [0, 0]);
  assert.equal(quietScene(SIMS[1]), null);
  // Ảnh nhỏ: vuông, không chữ, và không làm đổi nét vẽ của hình lớn
  const before = JSON.stringify(SIMS.map(buildScene));
  for (const s of SIMS) {
    const t = thumbSvg(s);
    if (!buildScene(s)) assert.equal(t, null);
    else assert.ok(/^<svg [^>]*viewBox="[-\d.]+ [-\d.]+ (\d+) \1">/.test(t) && !/NaN|Infinity|undefined/.test(t), s.k);
  }
  assert.equal(JSON.stringify(SIMS.map(buildScene)), before);
  assert.deepEqual(textFields({ guide: { sim: { k: 'steps', items: ['x'], cases: [{ label: 'y' }] }, see: 'a', plain: 'b', videos: [] } }).map((f) => f.value), ['a', 'b']);
});

test('Buổi Newbie 4 đến 12: app chỉ còn tên bài và link video, nội dung do máy chủ giữ', async () => {
  const src = (f) => readFileSync(new URL(`../src/content/${f}`, import.meta.url), 'utf8');
  const { lessons } = JSON.parse(src('content.json'));
  const { quizzes } = await import('../src/content/quizzes.ts');
  // Số buổi và số trang giữ nguyên, vì tiến độ đã lưu dùng mã "buổi-trang"
  assert.deepEqual(lessons.map((l) => [l.id, l.pages.length]), Array.from({ length: 12 }, (_, i) => [i + 1, 5]));
  for (const l of lessons) {
    const kinds = new Set(l.pages.flatMap((p) => p.blocks.map((b) => b.t)));
    if (l.id <= FREE_LESSONS) { assert.ok(kinds.has('p')); assert.equal(quizzes[l.id].length, 4); assert.equal(newbieItem(l.id), null); continue; }
    assert.deepEqual([...kinds], ['video'], `buổi ${l.id} còn nội dung trong kho mã công khai`);
    assert.equal(quizzes[l.id], undefined);
    assert.ok(isNewbieItem(newbieItem(l.id)));
  }
  assert.ok(!isNewbieItem('B90-04') && !isNewbieItem('T004'));

  const item = { id: 'N-04', type: 'session', levels: ['newbie'], skill: 'swing', title: 'HALF SWING', summary: '', rel: [], body: { ...page('Chỉ thành viên đọc được'), quiz: [{ q: 'Câu hỏi?', options: ['Một', 'Hai'], answer: 1, explain: 'Vì thế' }] } };
  await B('admin_content_import', { p_items: [item], p_from: 0 });
  await B('admin_content_approve', { p_items: [{ id: 'N-04', v: 1 }] });
  await db.query('update private.academy_flags set members_only = true, free_ids = default');
  await db.query('delete from private.academy_members');
  await assert.rejects(call('anon', null, 'academy_item', { p_id: 'N-04' }), /permission denied/);
  await assert.rejects(C('academy_item', { p_id: 'N-04' }), code('MEMBERS'));
  assert.equal(await C('l10n_item', { p_id: 'N-04', p_locale: 'en' }), null);
  assert.ok(!JSON.stringify([await C('academy_catalog'), await C('academy_search', { p_query: 'thanh vien doc' })]).includes('Chỉ thành viên'));
  assert.equal((await B('academy_item', { p_id: 'N-04' })).body.quiz[0].answer, 1);
  await db.query("insert into private.academy_members (user_id, expires_at) values ($1, now() + interval '1 day')", [binh]);
  assert.deepEqual((await C('academy_item', { p_id: 'N-04' })).body, item.body);
  await db.query("update private.academy_members set expires_at = now() - interval '1 minute' where user_id = $1", [binh]);
  await assert.rejects(C('academy_item', { p_id: 'N-04' }), code('MEMBERS'));
});

// File nội dung thật là riêng tư, chỉ kiểm khi có trên máy: ACADEMY_CONTENT=duong/dan/content.json
const file = process.env.ACADEMY_CONTENT;
test('AT-03 AT-04 file giáo trình thật', { skip: !file || !existsSync(file) }, async () => {
  const list = JSON.parse(readFileSync(file, 'utf8'));
  const ids = new Set(list.map((i) => i.id));
  assert.equal(ids.size, list.length);
  assert.equal(list.filter((i) => i.type !== 'drill').length + 12, 340);
  for (const i of list) for (const r of i.rel) assert.ok(ids.has(r) || /^N-(0[1-9]|1[0-2])$/.test(r), `${i.id} -> ${r}`);
  for (const s of list.filter((i) => i.type === 'session')) assert.ok(list.some((d) => d.type === 'drill' && d.parent === s.id), `${s.id} chưa có bài tập`);
  for (const c of list.filter((i) => i.type === 'case')) assert.ok(c.body.case.options.length >= 2 && c.body.case.options.length <= 4 && c.body.case.options.some((o) => o.v === 'good') && c.body.case.options.every((o) => o.why), c.id);
  const [motion, figs, thumbs] = ['motion', 'figures', 'thumbs'].map((f) => readFileSync(new URL(`../src/content/${f}.ts`, import.meta.url), 'utf8'));
  const glyphs = JSON.parse(readFileSync(new URL('../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json', import.meta.url), 'utf8'));
  for (const { id, body: { guide: g, pages = [] } } of list) {
    assert.ok(g?.see && g.plain, `${id} chưa có diễn giải`);
    sceneOk(g.sim, id);
    if (g.sim.k === 'fig') assert.ok(motion.includes(`${g.sim.src}:`) || figs.includes(g.sim.src), `${id}: không có hình ${g.sim.src}`);
    assert.ok(g.videos.length || pages.some((p) => p.blocks.some((b) => b.t === 'video')), `${id} chưa có video`);
    // Ảnh nhỏ trong danh sách
    if (g.thumb.k === 'icon') assert.ok(g.thumb.n in glyphs, `${id}: không có biểu tượng ${g.thumb.n}`);
    else if (g.thumb.k === 'pic') assert.ok(thumbs.includes(`  ${g.thumb.n}: require`), `${id}: không có ảnh nhỏ ${g.thumb.n}`);
    else if (g.thumb.k !== 'fig') assert.ok(thumbSvg(g.thumb) && !/NaN|Infinity|undefined/.test(thumbSvg(g.thumb)), `${id}: ảnh nhỏ`);
    // Từng bài con cũng phải có hình, diễn giải và video
    pages.slice(1).forEach((p, i) => {
      const has = (t) => p.blocks.some((b) => b.t === t);
      assert.ok(p.guide?.sim || has('img'), `${id} phần ${i + 2} chưa có hình`);
      assert.ok(p.guide?.videos.length || has('video'), `${id} phần ${i + 2} chưa có video`);
      if (p.guide?.sim) {
        sceneOk(p.guide.sim, `${id} phần ${i + 2}`);
        assert.ok(p.guide.see, `${id} phần ${i + 2}`);
        if (p.guide.sim.k === 'fig') assert.ok(motion.includes(`${p.guide.sim.src}:`) || figs.includes(p.guide.sim.src), id);
      }
    });
    for (const v of [...g.videos, ...pages.flatMap((p) => p.guide?.videos ?? [])]) assert.match(v.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
  }
  for (let n = 0; n < list.length; n += 20) await B('admin_content_import', { p_items: list.slice(n, n + 20), p_from: n });
  assert.equal((await A('academy_catalog')).items.filter((i) => i.type === 'tip').length, 0, 'nạp xong vẫn là bản nháp');
  await B('admin_content_approve', { p_items: list.map((i) => ({ id: i.id, v: 1 })) });
  const t = Date.now();
  const cat = await A('academy_catalog');
  assert.ok(JSON.stringify(cat).length < 400_000, `${JSON.stringify(cat).length}`);
  assert.ok(cat.items.filter((i) => i.thumb).length > list.length - 5);
  assert.ok((await A('academy_search', { p_query: 'gate putting' })).length > 1);
  // Tìm được cả chữ trong phần sau của bài, sau hình và video
  for (const s of list.filter((i) => i.type === 'session').slice(0, 3)) {
    const last = s.body.pages.at(-1).guide.plain.split(' ').slice(0, 6).join(' ');
    assert.ok((await A('academy_search', { p_query: last })).some((r) => r.id === s.id), `${s.id}: ${last}`);
  }
  assert.ok(Date.now() - t < 2000);
});
