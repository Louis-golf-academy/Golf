import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CHECKS, DRILLS, lessonDrills } from '../src/content/drills.ts';
import { GOALS, goalDrills, kpiStatus, nextLesson, parseHandicap, todayDrill } from '../src/lib/coach.ts';
import { abilities, abilitiesBefore, nextAxis } from '../src/lib/ability.ts';
import { emptyProgress, mergeProgress } from '../src/lib/progressState.ts';

const { lessons } = JSON.parse(readFileSync(new URL('../src/content/content.json', import.meta.url), 'utf8'));
const now = new Date('2026-12-28T10:00:00');
const score = (hit, day = '2026-12-20', of = 10) => ({ date: `${day}T05:00:00.000Z`, hit, of });
const profile = (over = {}) => ({ level: 'b90', handicap: 20, goal: 15, focus: 'short', at: '2026-12-01', ...over });

test('mỗi buổi có bài đo, mã không trùng, mức đạt hợp lệ', () => {
  for (const l of lessons) assert.ok(lessonDrills(l.id).length, `buổi ${l.id}`);
  for (const list of [DRILLS, CHECKS]) assert.equal(new Set(list.map((d) => d.id)).size, list.length);
  for (const d of DRILLS) assert.ok(d.target > 0 && d.target <= d.of, d.id);
  for (const g of GOALS) assert.ok(goalDrills(g.key).every((d) => d.skill), g.key);
});

test('mức đạt khớp khung KPI của giáo trình', () => {
  // Buổi 4 đến 12 nằm trên máy chủ: kiểm khi có file riêng, NEWBIE_CONTENT=duong/dan/newbie-4-12.json
  const file = process.env.NEWBIE_CONTENT;
  const pages = Object.fromEntries(lessons.slice(0, 3).map((l) => [l.id, l.pages]).concat(file ? JSON.parse(readFileSync(file, 'utf8')).map((i) => [Number(i.id.slice(2)), i.body.pages]) : []));
  for (const d of DRILLS.filter((x) => !x.suggested && pages[x.lesson])) {
    const kpi = pages[d.lesson].flatMap((p) => p.blocks).find((b) => b.t === 'callout' && /KPI/.test(b.label)).text;
    // "6–7/10" và "5–6/10": lấy mức dưới
    assert.match(kpi, new RegExp(`(^|\\D)${d.target}(–\\d)?/${d.of}`), `${d.id}: ${kpi}`);
  }
});

test('bài hôm nay: chưa tập, rồi chưa đạt, rồi lâu chưa tập; vừa tập xong thì đổi bài', () => {
  assert.equal(todayDrill(profile(), {}, now).drill.id, 'chip-10');
  assert.equal(todayDrill(null, {}, now).drill.id, 'setup');
  assert.equal(todayDrill(profile({ level: 'beginner' }), {}, now).drill.id, 'setup');
  const all = { 'chip-10': [score(9)], 'pitch-20': [score(6, '2026-12-10')], 'putt-1m': [score(6)], 'lag-putt': [score(6, '2026-12-21', 9)] };
  const t = todayDrill(profile(), all, now);
  assert.equal(t.drill.id, 'putt-1m');
  assert.match(t.reason, /6\/10, cần 7\/10/);
  assert.equal(todayDrill(profile(), { ...all, 'putt-1m': [score(5, '2026-12-28')] }, now).drill.id, 'pitch-20');
});

test('KPI đạt khi đủ mọi mục, và giữ lần đạt của bản cũ', () => {
  const s = { ...emptyProgress };
  assert.equal(kpiStatus(10, s), 'none');
  assert.equal(kpiStatus(10, { ...s, scores: { 'chip-10': [score(7)] } }), 'trying');
  const both = { 'chip-10': [score(3), score(7)], 'pitch-20': [score(5)] };
  assert.equal(kpiStatus(10, { ...s, scores: both }), 'trying');
  assert.equal(kpiStatus(10, { ...s, scores: both, checks: { bunker: true } }), 'passed');
  assert.equal(kpiStatus(10, { ...s, scores: { ...both, 'pitch-20': [score(4)] }, checks: { bunker: true } }), 'trying');
  assert.equal(kpiStatus(3, { ...s, kpi: { 3: { status: 'passed', logs: [] } } }), 'passed');
});

test('buổi học kế tiếp', () => {
  const done = (...ids) => (id) => (ids.includes(id) ? 1 : 0);
  const chip = DRILLS.find((d) => d.id === 'chip-10');
  assert.deepEqual(nextLesson({ lesson: 3, page: 2 }, done(), profile(), chip), { lesson: 3, page: 2, started: true });
  assert.equal(nextLesson({ lesson: 12, page: 4 }, done(12, 1), profile(), chip).lesson, 2);
  assert.equal(nextLesson(undefined, done(), null, chip).lesson, 1);
  assert.equal(nextLesson(undefined, done(), profile(), chip).lesson, 10);
});

test('handicap', () => {
  assert.equal(parseHandicap(''), null);
  assert.equal(parseHandicap('18,4'), 18.4);
  for (const bad of ['-1', '55', 'abc']) assert.equal(parseHandicap(bad), undefined);
});

test('gộp hai máy: giữ mọi lần ghi, hồ sơ sửa sau thắng', () => {
  const a = { ...emptyProgress, scores: { tee: [score(4)] }, profile: profile({ at: '2' }) };
  const b = { ...emptyProgress, scores: { tee: [score(4), score(6, '2026-12-22')] }, checks: { safety: true }, profile: profile({ at: '3', goal: 12 }) };
  const m = mergeProgress(a, b);
  assert.deepEqual(m.scores.tee.map((s) => s.hit), [6, 4]);
  assert.equal(m.checks.safety, true);
  assert.equal(m.profile.goal, 12);
});

test('lục giác năng lực: chỉ tính trục có kết quả, so với 30 ngày trước', () => {
  const at = (iso, hit, of = 10) => ({ date: `${iso}T05:00:00.000Z`, hit, of });
  const round = (id, date, iq) => ({ id, date: `${date}T05:00:00.000Z`, tee: 0, level: 'b90', holes: [{ hole: 'lb-1a', strokes: 5, putts: 2, penalties: 0, fairway: true, gir: false, parts: { tee: [1, iq, 0], putt: [1, iq, 0] } }] });
  const value = (axes, key) => axes.find((a) => a.key === key).value;
  const empty = abilities({}, {}, now);
  assert.equal(empty.length, 6);
  assert.ok(empty.every((a) => a.value === null));
  assert.deepEqual([nextAxis(empty).axis.key, nextAxis(empty).measured], ['driver', false]);

  const s = {
    'putt-1m': [at('2026-12-27', 9), at('2026-12-20', 8), at('2026-12-10', 7), at('2026-11-01', 2)],
    'lag-putt': [at('2026-12-26', 3, 9)],
    tee: [at('2026-12-25', 6)],
    'chip-10': [at('2026-12-24', 5)],
  };
  const r = { a: round('a', '2026-12-20', 80), b: round('b', '2026-11-02', 60) };
  const cur = abilities(s, r, now);
  assert.equal(value(cur, 'putt'), 57); // (80 + 33,3) / 2, lần thứ tư của putt-1m không tính
  assert.equal(value(cur, 'driver'), 60);
  assert.equal(value(cur, 'approach'), null);
  assert.equal(value(cur, 'steady'), 57); // 4 trong 7 lượt đạt
  assert.equal(value(cur, 'tactics'), 70);
  assert.equal(nextAxis(cur).axis.key, 'approach');
  const old = abilitiesBefore(s, r, now);
  assert.deepEqual([value(old, 'putt'), value(old, 'driver'), value(old, 'steady'), value(old, 'tactics')], [20, null, null, 60]);
  assert.equal(nextAxis(abilities({ ...s, 'iron-7': [at('2026-12-27', 9)] }, r, now)).axis.key, 'short');
});

test('phiên tập của giáo trình 5 cấp độ cũng tính vào hồ sơ năng lực', () => {
  const now = new Date('2026-12-30T00:00:00Z');
  const m = (drill, skill, date, hit, of, ok) => ({ drill, skill, date, hit, of, ok });
  const list = [m('a', 'putt', '2026-12-29', 16, 20, true), m('a', 'putt', '2026-12-28', 8, 20, false), m('b', 'iron', '2026-12-27', 9, 18, false), m('c', 'tactics', '2026-12-26', 5, 5, true)];
  const axes = Object.fromEntries(abilities({}, {}, now, list).map((a) => [a.key, a.value]));
  assert.deepEqual([axes.putt, axes.approach, axes.driver, axes.tactics, axes.steady], [60, 50, null, null, null]);
});
