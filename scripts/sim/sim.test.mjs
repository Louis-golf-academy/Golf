import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestChoice, judge } from '../../src/sim/advisor.ts';
import { defaultBag } from '../../src/sim/bag.ts';
import { bearing, dir, dist, drawLuck, hit, kindsAt, lengthFrom, nextTarget, NO_LUCK, reliefs, seeded, spreadOf } from '../../src/sim/engine.ts';
import { courseOf, COURSES, HOLE_1, HOLES, NINE } from '../../src/sim/holes.ts';
import { mergeRounds, resultOf, totalsOf, vsPar } from '../../src/sim/round.ts';
import { slopeText } from '../../src/sim/text.ts';
import { terrainOf } from '../../src/sim/terrain.ts';

const calm = { speed: 0, to: 0 };
const world = (over = {}) => ({ hole: HOLE_1, bag: defaultBag('b90'), level: 'b90', wind: calm, ...over });
const tee = { ...HOLE_1.tees[1].at, surface: 'tee' };
const at = (x, y) => ({ x, y, surface: terrainOf(HOLE_1).surfaceAt(x, y) });
const full = (club, power, aim) => ({ kind: 'full', club, power, aim });
const flat = { ...HOLE_1, id: 'phang', elevation: [{ y: 0, z: 0 }] };

test('dữ liệu hố: các điểm mốc nằm đúng loại địa hình', () => {
  for (const t of HOLE_1.tees) assert.equal(at(t.at.x, t.at.y).surface, 'tee');
  assert.equal(at(HOLE_1.pin.x, HOLE_1.pin.y).surface, 'green');
  assert.equal(at(0, 180).surface, 'fairway');
  assert.equal(at(60, 230).surface, 'water');
  assert.equal(at(-26, 228).surface, 'bunker');
  assert.equal(at(-60, 150).surface, 'trees');
  assert.equal(at(-85, 150).surface, 'ob');
});

test('không gió, trên mặt phẳng: 100% lực bay đúng carry trong túi gậy', () => {
  const r = hit(world({ hole: flat }), tee, full('7I', 1, 0), NO_LUCK);
  assert.ok(Math.abs(r.land.y - 145) < 0.01 && Math.abs(r.land.x) < 0.01);
});

test('gió ngược làm ngắn nhiều hơn gió xuôi làm dài; gió ngang đẩy đúng phía', () => {
  const land = (to) => hit(world({ hole: flat, wind: { speed: 10, to } }), tee, full('7I', 1, 0), NO_LUCK).land;
  assert.ok(145 - land(180).y > land(0).y - 145 && land(0).y > 145);
  assert.ok(land(90).x > 5 && land(270).x < -5);
});

test('rough và bunker trừ theo phần trăm và theo gậy, không trừ cố định', () => {
  const lost = (surface, club) => -hit(world({ hole: flat }), { x: 0, y: 150, surface }, full(club, 1, 0), NO_LUCK).factors.lie;
  assert.ok(lost('rough', '3W') > lost('rough', 'SW') * 2);
  assert.ok(lost('bunker', '7I') > lost('rough', '7I'));
});

test('thanh lực: thả ở 80% là đúng tầm, sớm thì ngắn, muộn thì dài và lệch hơn', () => {
  const w = world({ hole: flat });
  const at80 = { side: 1, long: 0, tree: 1 };
  const go = (release) => hit(w, tee, full('7I', 1, 0), at80, false, release);
  assert.equal(go(0.8).factors.strike, 0);
  assert.equal(go(0.815).factors.strike, 0);
  assert.ok(go(0.6).land.y < 145 * 0.8);
  assert.ok(go(0.95).land.y > 145);
  assert.ok(go(0.95).land.x > go(0.8).land.x * 1.5);
  assert.ok(spreadOf(w, 'rough', full('7I', 1, 0)).side > spreadOf(w, 'fairway', full('7I', 1, 0)).side);
});

test('mọi hố: tee và cờ đúng chỗ, tee xếp từ xa tới gần', () => {
  for (const h of HOLES) {
    const t = terrainOf(h);
    for (const x of h.tees) assert.equal(t.surfaceAt(x.at.x, x.at.y), 'tee', `${h.id} ${x.label}`);
    assert.equal(t.surfaceAt(h.pin.x, h.pin.y), 'green', h.id);
    const d = h.tees.map((x) => dist(x.at, h.pin));
    assert.deepEqual(d, [...d].sort((a, b) => b - a));
  }
});

test('putt: đúng lực thì vào, quá mạnh thì trượt qua, dốc kéo bóng lệch', () => {
  const w = world({ hole: { ...HOLE_1, id: 'green-phang', greenSlope: { x: 0, y: 0 } } });
  const ball = at(59, 346);
  const putt = (power) => ({ kind: 'putt', club: 'PT', power, aim: 0 });
  assert.ok(hit(w, ball, putt(4 / 30), NO_LUCK).holed);
  assert.ok(!hit(w, ball, putt(2 / 30), NO_LUCK).holed);
  assert.ok(!hit(w, ball, putt(1), NO_LUCK).holed);
  const slope = hit(world(), at(50, 340), putt(8 / 30), NO_LUCK);
  assert.ok(slope.end.x < 50, 'dốc kéo bóng sang trái');
});

test('cùng hạt giống và lựa chọn thì tính lại ra đúng cú đánh cũ', () => {
  const once = () => hit(world({ wind: { speed: 9, to: 45 } }), tee, full('D', 0.95, 3), drawLuck(seeded(42)), true);
  assert.deepEqual(once(), once());
});

test('bóng xuống nước: thả bóng trên cạn, không gần cờ hơn điểm vào nước', () => {
  const r = hit(world(), tee, full('D', 1, bearing(tee, { x: 60, y: 225 })), NO_LUCK);
  assert.equal(r.end.surface, 'water');
  const options = reliefs(HOLE_1, tee, r);
  assert.deepEqual(options.map((o) => o.id), ['lateral', 'back', 'replay']);
  for (const o of options) {
    assert.ok(!['water', 'ob'].includes(o.ball.surface));
    assert.ok(dist(o.ball, HOLE_1.pin) >= dist(r.entry, HOLE_1.pin) - 1e-6);
  }
});

test('ra OB chỉ được đánh lại từ chỗ cũ', () => {
  const r = hit(world(), at(-20, 170), full('D', 1, -80), { side: 0, long: 0, tree: 1 });
  assert.equal(r.end.surface, 'ob');
  assert.deepEqual(reliefs(HOLE_1, tee, r).map((o) => o.id), ['replay']);
});

test('kiểu đánh theo vị trí bóng', () => {
  assert.deepEqual(kindsAt(HOLE_1, at(55, 345)), ['putt']);
  assert.deepEqual(kindsAt(HOLE_1, tee), ['full']);
  assert.ok(kindsAt(HOLE_1, at(40, 310)).includes('chip'));
});

test('Strategy IQ chấm quyết định, không chấm điểm rơi', () => {
  const w = world({ wind: { speed: 8, to: 90 } });
  const best = bestChoice(w, tee);
  assert.ok(judge(w, tee, best.choice, best).iq === 100);
  const risky = judge(w, tee, full('D', 1, bearing(tee, { x: 45, y: 220 })), best);
  assert.ok(risky.iq < 50 && risky.mine.water > 0.4);
  // Cú gần tốt nhất chỉ mất ít điểm
  const close = judge(w, tee, { ...best.choice, aim: best.choice.aim + 1.5 }, best);
  assert.ok(close.iq > 75);
});

test('dir và bearing cùng quy ước', () => {
  const d = dir(30);
  assert.ok(Math.abs(bearing({ x: 0, y: 0 }, d) - 30) < 1e-9);
});

test('mô tả dốc khớp với hướng bóng trôi thật', () => {
  const ball = at(50, 340);
  for (const aim of [0, 60, 150, 240, 300]) {
    const r = hit(world(), ball, { kind: 'putt', club: 'PT', power: 0.2, aim }, NO_LUCK);
    const d = dir(aim);
    const right = (r.end.x - ball.x) * d.y - (r.end.y - ball.y) * d.x;
    const text = slopeText(HOLE_1, aim);
    if (/trôi/.test(text)) assert.equal(/trôi phải/.test(text), right > 0, `${aim}: ${text}`);
    const along = (r.end.x - ball.x) * d.x + (r.end.y - ball.y) * d.y;
    if (!/^Ngang/.test(text)) assert.equal(/^Xuống/.test(text), along > 6, `${aim}: ${text} ${along}`);
  }
});

test('sân A Long Biên: đủ 9 hố, đúng par và chiều dài trên sơ đồ', () => {
  assert.deepEqual(NINE.map((h) => h.id), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `lb-${n}a`));
  assert.deepEqual(NINE.map((h) => h.par), [4, 4, 4, 3, 5, 3, 4, 4, 5]);
  assert.deepEqual(NINE.map((h) => Math.round(lengthFrom(h, h.tees[0].at))), [473, 449, 381, 188, 543, 199, 383, 480, 539]);
  assert.deepEqual(NINE.map((h) => h.index).sort(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const h of NINE) for (const p of h.path?.slice(0, 1) ?? []) assert.equal(terrainOf(h).surfaceAt(p.x, p.y), 'fairway', h.id);
});

test('sân B và C Long Biên: đủ 9 hố, đúng par, index và chiều dài trên sơ đồ', () => {
  const want = {
    b: { par: [5, 3, 4, 4, 3, 4, 4, 5, 4], yards: [506, 190, 402, 344, 189, 385, 370, 615, 447], index: [5, 7, 8, 9, 6, 3, 2, 4, 1] },
    c: { par: [4, 4, 4, 4, 3, 4, 4, 5, 3], yards: [381, 381, 350, 385, 141, 335, 422, 521, 167], index: [5, 2, 8, 9, 3, 7, 1, 6, 4] },
  };
  for (const c of COURSES.slice(1)) {
    assert.deepEqual(c.holes.map((h) => h.id), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `lb-${n}${c.id}`));
    assert.deepEqual(c.holes.map((h) => h.par), want[c.id].par);
    assert.deepEqual(c.holes.map((h) => Math.round(lengthFrom(h, h.tees[0].at))), want[c.id].yards);
    assert.deepEqual(c.holes.map((h) => h.index), want[c.id].index);
  }
});

test('mọi hố: cờ trên green, tee trên cạn, tee gần dần, tra đúng đường', () => {
  for (const c of COURSES)
    for (const h of c.holes) {
      const t = terrainOf(h);
      assert.equal(t.surfaceAt(h.pin.x, h.pin.y), 'green', h.id);
      for (const tee of h.tees) assert.ok(!['water', 'ob', 'bunker'].includes(t.surfaceAt(tee.at.x, tee.at.y)), `${h.id} tee ${tee.label}`);
      const far = h.tees.map((x) => lengthFrom(h, x.at));
      assert.deepEqual(far, [...far].sort((a, b) => b - a), h.id);
      for (const p of h.path ?? []) assert.ok(!['water', 'ob', 'bunker'].includes(t.surfaceAt(p.x, p.y)), `${h.id} điểm ngắm`);
      assert.equal(courseOf(h.id), c);
    }
});

test('hố uốn cong: từ tee ngắm điểm uốn, gần cờ thì ngắm cờ', () => {
  const h = NINE[8];
  assert.deepEqual(nextTarget(h, h.tees[0].at), h.path[0]);
  assert.deepEqual(nextTarget(h, { x: 0, y: h.pin.y - 100 }), h.pin);
});

const shot = (kind, from, end, over = {}) => ({ choice: { kind }, from: { surface: from }, end: { surface: end }, holed: false, penalty: false, iq: 90, loss: 0.1, ...over });

test('kết quả hố: gậy phạt, putt, fairway, lên green đúng chuẩn', () => {
  const a = resultOf(NINE[0], [shot('full', 'tee', 'fairway'), shot('full', 'fairway', 'green'), shot('putt', 'green', 'green'), shot('putt', 'green', 'green', { holed: true })]);
  assert.deepEqual([a.strokes, a.putts, a.penalties, a.fairway, a.gir], [4, 2, 0, true, true]);
  const b = resultOf(NINE[3], [shot('full', 'tee', 'water', { penalty: true, iq: 20, loss: 0.8 }), shot('full', 'rough', 'green'), shot('putt', 'green', 'green', { holed: true })]);
  assert.deepEqual([b.strokes, b.putts, b.penalties, b.fairway, b.gir], [4, 1, 1, null, false]);
  const t = totalsOf([a, b], (id) => NINE.find((h) => h.id === id).par);
  assert.deepEqual([t.strokes, t.par, t.fairways, t.fairwayHoles, t.gir, t.weak], [8, 7, 1, 1, 1, 'approach']);
  assert.equal(t.iq, Math.round((90 * 6 + 20) / 7));
  assert.deepEqual([vsPar(0), vsPar(3), vsPar(-2)], ['E', '+3', '−2']);
});

test('lịch sử: gộp hai máy không trùng, hố lẻ không đẩy mất vòng 9 hố', () => {
  const r = (id, n, day) => ({ id, date: `2026-12-${String(day).padStart(2, '0')}`, tee: 0, level: 'b90', holes: Array(n).fill({}) });
  const singles = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`h${i}`, r(`h${i}`, 1, 20)]));
  const m = mergeRounds({ n1: r('n1', 9, 1), ...singles }, { n1: r('n1', 9, 1), n2: r('n2', 9, 2) });
  assert.deepEqual(Object.keys(m).slice(0, 2), ['n2', 'n1']);
  assert.equal(Object.keys(m).length, 42);
});
