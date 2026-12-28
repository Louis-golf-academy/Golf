import { playable } from './bag.ts';
import { IQ, LEVELS, SIM } from './config.ts';
import { bearing, dist, drawLuck, hit, kindsAt, nextTarget, reliefs, seeded, wrap, type Luck, type World } from './engine.ts';
import type { Ball, Choice, Pt, Surface } from './types.ts';

/**
 * Số gậy trung bình để vào lỗ từ mỗi khoảng cách, dạng [yard, số gậy].
 * Lấy gần đúng theo mặt bằng chuyên nghiệp, rồi cộng thêm theo trình độ (LEVELS.extra).
 */
const TABLE: Record<'fairway' | 'rough' | 'bunker' | 'trees' | 'green', [number, number][]> = {
  fairway: [[0, 2], [10, 2.2], [20, 2.4], [60, 2.7], [100, 2.8], [140, 2.91], [180, 3.08], [220, 3.32], [260, 3.6], [320, 3.85], [400, 4.0], [450, 4.15], [500, 4.4], [550, 4.65], [600, 4.85]],
  rough: [[0, 2.15], [10, 2.38], [20, 2.59], [60, 2.91], [100, 3.02], [140, 3.15], [180, 3.31], [220, 3.53], [260, 3.76], [320, 4.0], [400, 4.2], [450, 4.38], [500, 4.63], [550, 4.87], [600, 5.08]],
  bunker: [[0, 2.35], [20, 2.53], [40, 2.82], [60, 3.15], [100, 3.23], [140, 3.25], [180, 3.4], [220, 3.7], [260, 3.95], [320, 4.2], [400, 4.4], [500, 4.85], [600, 5.3]],
  trees: [[0, 2.8], [60, 3.5], [100, 3.78], [180, 3.85], [220, 3.92], [260, 4.03], [320, 4.2], [400, 4.4], [500, 4.85], [600, 5.3]],
  green: [[0, 1], [0.66, 1.01], [1, 1.04], [1.66, 1.23], [3.33, 1.61], [5, 1.78], [6.66, 1.87], [13.3, 2.06], [20, 2.21], [30, 2.4], [45, 2.7]],
};

function lookup(rows: [number, number][], d: number) {
  for (let i = 1; i < rows.length; i++) if (d <= rows[i][0]) return rows[i - 1][1] + ((d - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])) * (rows[i][1] - rows[i - 1][1]);
  return rows[rows.length - 1][1];
}

/** Số gậy kỳ vọng còn lại từ một vị trí */
export function expected(w: World, p: Pt, surface: Surface): number {
  const d = dist(p, w.hole.pin);
  const key = surface === 'tee' ? 'fairway' : surface === 'fringe' ? (d < 20 ? 'green' : 'fairway') : surface === 'water' || surface === 'ob' ? 'rough' : surface;
  const base = lookup(TABLE[key], d) + (surface === 'fringe' ? 0.08 : 0);
  return 1 + (base - 1) * (1 + LEVELS[w.level].extra * (key === 'green' ? 0.5 : 1));
}

export type Outlook = {
  /** Số gậy kỳ vọng để xong hố, tính cả cú này */
  strokes: number;
  /** Tỷ lệ từng kết cục, 0 đến 1 */
  water: number;
  ob: number;
  bunker: number;
  trees: number;
  /** Trên green, hoặc trên fairway khi còn xa */
  good: number;
  holed: number;
  /** Vị trí trung bình khi bóng dừng, tính theo hướng ngắm vào cờ: dọc âm là ngắn hơn cờ, ngang âm là lệch trái */
  long: number;
  side: number;
};

function luckTable(n: number, seed: number): Luck[] {
  const r = seeded(seed);
  return Array.from({ length: n }, () => drawLuck(r));
}
const COARSE = luckTable(28, 11);
const FINE = luckTable(400, 77);

/** Đánh thử lựa chọn này nhiều lần để biết trung bình tốn mấy gậy và rủi ro ra sao */
export function outlook(w: World, ball: Ball, c: Choice, lucks: Luck[] = FINE): Outlook {
  const o: Outlook = { strokes: 0, water: 0, ob: 0, bunker: 0, trees: 0, good: 0, holed: 0, long: 0, side: 0 };
  const b = (bearing(ball, w.hole.pin) * Math.PI) / 180;
  const total = dist(ball, w.hole.pin);
  for (const l of lucks) {
    const r = hit(w, ball, c, l);
    const s = r.end.surface;
    const dx = r.end.x - ball.x;
    const dy = r.end.y - ball.y;
    o.long += dx * Math.sin(b) + dy * Math.cos(b) - total;
    o.side += dx * Math.cos(b) - dy * Math.sin(b);
    if (r.holed) {
      o.strokes += 1;
      o.holed++;
      o.good++;
      continue;
    }
    if (s === 'ob') {
      o.strokes += 2 + expected(w, ball, ball.surface);
      o.ob++;
    } else if (s === 'water') {
      // Người chơi sẽ chọn chỗ thả có lợi nhất; ước lượng nhanh bằng cỏ rough tại mép nước
      o.strokes += 2 + Math.min(expected(w, r.entry ?? ball, 'rough'), expected(w, ball, ball.surface));
      o.water++;
    } else {
      o.strokes += 1 + expected(w, r.end, s);
      if (s === 'bunker') o.bunker++;
      else if (s === 'trees') o.trees++;
      else if (s === 'green' || s === 'fringe' || (s === 'fairway' && total > SIM.shortGameRange)) o.good++;
    }
  }
  for (const k of Object.keys(o) as (keyof Outlook)[]) o[k] /= lucks.length;
  return o;
}

export type Advice = { choice: Choice; outlook: Outlook };

/** Tìm lựa chọn có số gậy kỳ vọng thấp nhất: quét thưa trước, rồi dò kỹ quanh những lựa chọn tốt nhất. Dừng ở mỗi `yield` để màn hình không bị khựng */
function* search(w: World, ball: Ball): Generator<undefined, Advice> {
  const to = bearing(ball, w.hole.pin);
  const d = dist(ball, w.hole.pin);
  const kinds = kindsAt(w.hole, ball);
  const list: Choice[] = [];
  const range = (from: number, end: number, step: number) => Array.from({ length: Math.floor((end - from) / step + 1e-6) + 1 }, (_, i) => from + i * step);

  if (kinds.includes('putt')) {
    const p = d / SIM.puttMax;
    for (const k of range(0.6, 1.8, 0.15)) for (const a of range(-15, 15, 3)) list.push({ kind: 'putt', club: 'PT', power: Math.min(1, Math.max(1 / 90, p * k)), aim: to + a });
  }
  for (const kind of ['pitch', 'chip'] as const) {
    if (!kinds.includes(kind)) continue;
    for (const power of range(0.1, 1, 0.1)) for (const a of range(-15, 15, 5)) list.push({ kind, club: kind === 'pitch' ? 'SW' : 'PW', power, aim: to + a });
  }
  if (kinds.includes('full')) {
    // Bỏ gậy chắc chắn quá dài; khi còn xa thì giữ mọi gậy đủ dài để tính đường an toàn
    const clubs = playable(w.bag);
    const longest = Math.max(...clubs.map((c) => c.carry));
    const usable = clubs.filter((c) => c.carry < d * 1.15 + 15 && c.carry >= Math.min(d * 0.8, longest * 0.55) - 10);
    // Hố uốn cong thì quét cả hướng tới điểm uốn
    const bend = wrap(bearing(ball, nextTarget(w.hole, ball)) - to);
    for (const c of usable.length ? usable : clubs) {
      for (const a of range(Math.min(0, bend) - 24, Math.max(0, bend) + 24, 3)) list.push({ kind: 'full', club: c.id, power: 1, aim: to + a });
    }
  }

  function* score(cs: Choice[], lucks: Luck[], keep: number): Generator<undefined, Advice[]> {
    const out: Advice[] = [];
    for (const choice of cs) {
      out.push({ choice, outlook: outlook(w, ball, choice, lucks) });
      yield undefined;
    }
    return out.sort((a, b) => a.outlook.strokes - b.outlook.strokes).slice(0, keep);
  }

  const first = yield* score(list, COARSE, 10);
  const near = first.flatMap(({ choice: c }) => {
    const dp = c.kind === 'putt' ? c.power * 0.07 : 0.04;
    const da = c.kind === 'putt' ? 1.2 : 1.6;
    return (c.kind === 'full' ? [0] : [-1, 0, 1]).flatMap((i) => [-1, 0, 1].map((j) => ({ ...c, power: Math.max(0.01, Math.min(1, c.power + i * dp)), aim: c.aim + j * da })));
  });
  const few = yield* score(near, FINE.slice(0, 90), 5);
  return (yield* score(few.map((x) => x.choice), FINE, 1))[0];
}

export function bestChoice(w: World, ball: Ball): Advice {
  const it = search(w, ball);
  for (;;) {
    const s = it.next();
    if (s.done) return s.value;
  }
}

/** Như bestChoice nhưng chia nhỏ công việc, mỗi nhịp không quá 8 ms; hủy bằng `stopped` */
export async function findBest(w: World, ball: Ball, stopped: () => boolean): Promise<Advice | null> {
  const it = search(w, ball);
  for (;;) {
    const until = Date.now() + 8;
    while (Date.now() < until) {
      const s = it.next();
      if (s.done) return s.value;
    }
    await new Promise((r) => setTimeout(r, 0));
    if (stopped()) return null;
  }
}

export type Verdict = { iq: number; loss: number; mine: Outlook; best: Advice };

/** Chấm lựa chọn, không chấm điểm rơi: so số gậy kỳ vọng với lựa chọn tốt nhất trên cùng những cú thử */
export function judge(w: World, ball: Ball, choice: Choice, best: Advice): Verdict {
  const mine = outlook(w, ball, choice);
  const loss = Math.max(0, mine.strokes - best.outlook.strokes);
  return { iq: Math.round(100 * Math.exp(-Math.max(0, loss - IQ.free) / IQ.scale)), loss, mine, best: loss === 0 ? { choice, outlook: mine } : best };
}

/** Chỗ thả bóng có lợi nhất sau khi bị phạt, để gợi ý sẵn */
export const bestRelief = (w: World, options: ReturnType<typeof reliefs>) =>
  options.reduce((a, b) => (expected(w, b.ball, b.ball.surface) < expected(w, a.ball, a.ball.surface) ? b : a));
