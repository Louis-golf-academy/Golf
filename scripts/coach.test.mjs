import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CHECKS, DRILLS, lessonDrills } from '../src/content/drills.ts';
import { GOALS, goalDrills, kpiStatus, nextLesson, parseHandicap, todayDrill } from '../src/lib/coach.ts';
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
  for (const d of DRILLS.filter((x) => !x.suggested)) {
    const kpi = lessons.find((l) => l.id === d.lesson).pages.flatMap((p) => p.blocks).find((b) => b.t === 'callout' && /KPI/.test(b.label)).text;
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
