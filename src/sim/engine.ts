import { APEX, DRIVER_OFF_DECK_SPREAD, LAND_FULL, LAND_SHORT, LEVELS, LIE, ROLL, SIM } from './config.ts';
import { terrainOf } from './terrain.ts';
import type { Ball, Choice, Club, Hole, Level, Pt, ShotKind, Surface, Wind } from './types.ts';
import { tr } from '../i18n/core.ts';

const RAD = Math.PI / 180;
export const dir = (deg: number): Pt => ({ x: Math.sin(deg * RAD), y: Math.cos(deg * RAD) });
export const bearing = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, b.y - a.y) / RAD;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Chỗ nên ngắm: cờ khi đã gần, còn xa thì điểm uốn kế tiếp của hố */
export function nextTarget(hole: Hole, ball: Pt): Pt {
  const left = dist(ball, hole.pin);
  if (left < 230) return hole.pin;
  return hole.path?.find((p) => dist(p, hole.pin) < left - 60 && dist(p, ball) > 100) ?? hole.pin;
}
/** Chiều dài hố từ một tee, đo theo đường đánh như trên bảng tee của sân */
export function lengthFrom(hole: Hole, tee: Pt): number {
  const line = [tee, ...(hole.path ?? []), hole.pin];
  return line.slice(1).reduce((n, p, i) => n + dist(line[i], p), 0);
}

/** Số ngẫu nhiên có hạt giống: cùng hạt giống và cùng lựa chọn thì ra đúng cú đánh đó */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Phần may rủi của một cú: lệch ngang, lệch dài ngắn (theo phân phối chuẩn) và vận may khi qua cây */
export type Luck = { side: number; long: number; tree: number };
export const NO_LUCK: Luck = { side: 0, long: 0, tree: 1 };
export function drawLuck(rnd: () => number): Luck {
  const r = Math.sqrt(-2 * Math.log(1 - rnd()));
  const a = 2 * Math.PI * rnd();
  // Chặn đuôi ở 2,6 lần độ lệch để không có cú vô lý
  const clamp = (v: number) => Math.max(-2.6, Math.min(2.6, v));
  return { side: clamp(r * Math.cos(a)), long: clamp(r * Math.sin(a)), tree: rnd() };
}

export type World = { hole: Hole; bag: Club[]; level: Level; wind: Wind };

/** Từng yếu tố đã cộng hoặc trừ bao nhiêu yard; dùng để giải thích cú đánh */
export type Factors = { base: number; strike: number; lie: number; wind: number; slope: number; luck: number; drift: number; sideLuck: number };

export type Result = {
  end: Ball;
  holed: boolean;
  /** Nơi bóng chạm đất; với putt là vị trí ban đầu */
  land: Pt;
  apex: number;
  hitTree: boolean;
  /** Điểm cuối cùng trên cạn trước khi bóng xuống nước */
  entry: Pt | null;
  factors: Factors;
  /** Đường bóng lăn, chỉ có khi yêu cầu */
  roll: Pt[];
};

/** Điểm thả thanh lực (0 đến 1) đổi thành: đi được mấy phần tầm đã chọn, và lệch ngang nhân lên mấy lần */
export function strikeOf(release: number): { length: number; spread: number; quality: 'soft' | 'good' | 'over' } {
  const { target, perfect, overCarry, overSpread } = SIM.bar;
  const off = release - target;
  if (Math.abs(off) <= perfect) return { length: 1, spread: 1, quality: 'good' };
  return off < 0 ? { length: release / target, spread: 1, quality: 'soft' } : { length: 1 + off * overCarry, spread: 1 + off * overSpread, quality: 'over' };
}

const isShort = (k: ShotKind) => k === 'pitch' || k === 'chip';

/** Những kiểu đánh được phép ở vị trí này */
export function kindsAt(hole: Hole, ball: Ball): ShotKind[] {
  if (ball.surface === 'green') return ['putt'];
  const near = dist(ball, hole.pin) <= SIM.shortGameRange;
  if (!near) return ['full'];
  if (ball.surface === 'bunker') return ['pitch', 'full'];
  return ball.surface === 'fringe' ? ['putt', 'chip', 'pitch', 'full'] : ['pitch', 'chip', 'full'];
}

/** Carry và lăn khi chưa tính gió, lie, độ cao: con số người chơi thấy trước khi đánh */
export function plan(bag: Club[], c: Choice): { carry: number; roll: number } {
  if (c.kind === 'putt') return { carry: 0, roll: c.power * SIM.puttMax };
  if (c.kind !== 'full') {
    const s = SIM[c.kind];
    const carry = s.carry * c.power;
    return { carry, roll: s.roll * carry + s.rollMin };
  }
  const club = bag.find((b) => b.id === c.club)!;
  return { carry: club.carry * c.power, roll: ROLL[club.group] };
}

/** Độ lệch chuẩn (yard) theo hai chiều của lựa chọn này tại lie này */
export function spreadOf(w: World, surface: Surface, c: Choice): { side: number; long: number } {
  const { skill } = LEVELS[w.level];
  const p = plan(w.bag, c);
  if (c.kind === 'putt') return { side: p.roll * Math.tan(SIM.puttAngleSd * skill * RAD), long: p.roll * SIM.puttPaceSd * skill };
  const lie = LIE[surface]?.spread ?? 1;
  if (c.kind !== 'full') return { side: SIM[c.kind].sideSd * skill * lie * (p.carry + p.roll), long: SIM[c.kind].longSd * skill * lie * p.carry };
  const club = w.bag.find((b) => b.id === c.club)!;
  const deck = club.group === 'driver' && surface !== 'tee' ? DRIVER_OFF_DECK_SPREAD : 1;
  const side = club.spread * (p.carry / club.carry) * deck * lie;
  return { side, long: side * SIM.longSpread };
}

function rollOut(w: World, from: Pt, heading: number, speed: number, trace: Pt[] | null) {
  const { hole } = w;
  const t = terrainOf(hole);
  const d = dir(heading);
  let { x, y } = from;
  let vx = d.x * speed;
  let vy = d.y * speed;
  const pin = hole.pin;
  const dt = 0.05;
  let entry: Pt | null = null;
  let surface = t.surfaceAt(x, y);
  for (let i = 0; i < 600; i++) {
    const v = Math.hypot(vx, vy);
    const f = SIM.friction[surface];
    const onGreen = surface === 'green';
    if (v <= f * dt) break;
    vx += (-(vx / v) * f + (onGreen ? hole.greenSlope.x * SIM.gravity : 0)) * dt;
    vy += (-(vy / v) * f + (onGreen ? hole.greenSlope.y * SIM.gravity : 0)) * dt;
    const nx = x + vx * dt;
    const ny = y + vy * dt;
    if (onGreen) {
      const len2 = (nx - x) ** 2 + (ny - y) ** 2;
      const u = Math.max(0, Math.min(1, ((pin.x - x) * (nx - x) + (pin.y - y) * (ny - y)) / (len2 || 1)));
      const off = Math.hypot(x + u * (nx - x) - pin.x, y + u * (ny - y) - pin.y) / SIM.holeRadius;
      if (off < 1 && v < SIM.holeSpeed * Math.sqrt(1 - off * off)) {
        trace?.push({ ...pin });
        return { end: { ...pin, surface: 'green' as Surface }, holed: true, entry };
      }
    }
    const next = t.surfaceAt(nx, ny);
    if (next === 'water' && surface !== 'water') entry = { x, y };
    x = nx;
    y = ny;
    surface = next;
    if (trace && i % 2 === 0) trace.push({ x, y });
    if (surface === 'water') break;
  }
  trace?.push({ x, y });
  return { end: { x, y, surface }, holed: false, entry };
}

/** Tính một cú đánh. Kết quả chỉ phụ thuộc tham số truyền vào, nên có thể tính lại y hệt từ nhật ký */
export function hit(w: World, ball: Ball, c: Choice, luck: Luck, withRoll = false, release: number = SIM.bar.target): Result {
  const { hole, wind } = w;
  const t = terrainOf(hole);
  const sd = spreadOf(w, ball.surface, c);
  const p = plan(w.bag, c);
  const strike = strikeOf(release);
  const trace: Pt[] | null = withRoll ? [] : null;

  if (c.kind === 'putt') {
    const skill = LEVELS[w.level].skill;
    const heading = c.aim + luck.side * SIM.puttAngleSd * skill * strike.spread;
    // Trên green, đẩy quá tay làm bóng lăn dài hơn hẳn
    const pushed = p.roll * (release > SIM.bar.target ? 1 + (strike.length - 1) * 3 : strike.length);
    const length = Math.max(0.05, pushed * (1 + luck.long * SIM.puttPaceSd * skill));
    const r = rollOut(w, ball, heading, Math.sqrt(2 * SIM.friction.green * length), trace);
    return {
      ...r, land: { x: ball.x, y: ball.y }, apex: 0, hitTree: false, roll: trace ?? [],
      factors: { base: p.roll, strike: pushed - p.roll, lie: 0, wind: 0, slope: 0, luck: length - pushed, drift: 0, sideLuck: luck.side * sd.side },
    };
  }

  const club = c.kind === 'full' ? w.bag.find((b) => b.id === c.club)! : null;
  const short = isShort(c.kind);
  const struck = p.carry * strike.length;
  const afterLie = struck * (LIE[ball.surface]?.carry[club ? club.group : 'short'] ?? 1);
  const angle = (wind.to - c.aim) * RAD;
  const along = wind.speed * Math.cos(angle);
  const across = wind.speed * Math.sin(angle);
  // Cú thấp và ngắn ít bị gió tác động hơn
  const bite = c.kind === 'chip' ? 0.2 : c.kind === 'pitch' ? 0.6 : 1;
  const afterWind = afterLie * (1 + bite * (along < 0 ? along * SIM.headwind : along * SIM.tailwind));
  const d = dir(c.aim);
  const rise = t.elevationAt(ball.y + d.y * afterWind) - t.elevationAt(ball.y);
  const afterSlope = Math.max(1, afterWind - rise);
  const carry = Math.max(0.5, afterSlope + luck.long * sd.long);
  const drift = (across * SIM.crosswind * bite * carry) / 100;
  const sideLuck = luck.side * sd.side * strike.spread;
  const side = drift + sideLuck;
  const factors: Factors = { base: p.carry, strike: struck - p.carry, lie: afterLie - struck, wind: afterWind - afterLie, slope: afterSlope - afterWind, luck: carry - afterSlope, drift, sideLuck };

  const land = { x: ball.x + d.x * carry + d.y * side, y: ball.y + d.y * carry - d.x * side };
  const apex = club ? APEX[club.group] * Math.min(1, strike.length) : SIM[c.kind as 'pitch' | 'chip'].apex * p.carry;

  // Bay thấp qua rừng thì có thể chạm cây
  let clear = 1;
  const step = 3;
  for (let s = step; s < carry; s += step) {
    const u = s / carry;
    if (4 * apex * u * (1 - u) > SIM.treeHeight) continue;
    const x = ball.x + (land.x - ball.x) * u;
    const y = ball.y + (land.y - ball.y) * u;
    if (t.surfaceAt(x, y) !== 'trees') continue;
    clear *= 1 - SIM.treeHit * step;
    if (luck.tree < 1 - clear) return { end: { x, y, surface: 'trees' }, holed: false, land: { x, y }, apex: apex / 2, hitTree: true, entry: null, factors, roll: [] };
  }

  const landed = t.surfaceAt(land.x, land.y);
  if (landed === 'water') {
    // Lùi theo đường bay để tìm chỗ bóng qua mép nước
    let u = 1;
    while (u > 0 && t.surfaceAt(ball.x + (land.x - ball.x) * u, ball.y + (land.y - ball.y) * u) === 'water') u -= 1 / Math.max(20, carry);
    u = Math.max(0, u);
    return { end: { ...land, surface: 'water' }, holed: false, land, apex, hitTree: false, entry: { x: ball.x + (land.x - ball.x) * u, y: ball.y + (land.y - ball.y) * u }, factors, roll: [] };
  }
  const flyer = club && ball.surface === 'rough' ? 1.3 : 1;
  const length = p.roll * strike.length * flyer * (short ? LAND_SHORT : LAND_FULL)[landed];
  const speed = Math.sqrt(2 * SIM.friction[landed === 'bunker' ? 'rough' : landed] * length);
  const r = rollOut(w, land, bearing(ball, land), speed, trace);
  return { ...r, land, apex, hitTree: false, factors, roll: trace ?? [] };
}

export type Relief = { id: 'lateral' | 'back' | 'replay'; label: string; note: string; ball: Ball };

/** Các lựa chọn khi bóng xuống nước (vùng phạt cọc đỏ) hoặc ra OB. Lựa chọn nào cũng cộng 1 gậy phạt */
export function reliefs(hole: Hole, from: Ball, r: Result): Relief[] {
  const t = terrainOf(hole);
  const replay: Relief = { id: 'replay', label: tr('Đánh lại từ chỗ cũ'), note: tr('Cộng 1 gậy phạt, đánh lại đúng vị trí vừa rồi'), ball: from };
  if (r.end.surface !== 'water' || !r.entry) return [replay];
  const out: Relief[] = [];
  const entry = r.entry;
  const dry = (p: Pt): Ball | null => {
    const surface = t.surfaceAt(p.x, p.y);
    return surface === 'water' || surface === 'ob' ? null : { ...p, surface };
  };
  // Trong hai chiều dài gậy tính từ điểm bóng cắt mép nước, không gần cờ hơn: chọn chỗ mặt cỏ tốt nhất, xa nước nhất
  const limit = dist(entry, hole.pin);
  const rank: Partial<Record<Surface, number>> = { fairway: 0, fringe: 0, rough: 1, bunker: 2, trees: 3 };
  let best: { ball: Ball; score: number } | null = null;
  for (let a = 0; a < 360; a += 10) {
    const d = dir(a);
    const b = dry({ x: entry.x + d.x * 2.4, y: entry.y + d.y * 2.4 });
    if (!b || dist(b, hole.pin) < limit) continue;
    const further = t.surfaceAt(entry.x + d.x * 5, entry.y + d.y * 5) === 'water' ? 0.5 : 0;
    const score = (rank[b.surface] ?? 1) + further;
    if (!best || score < best.score) best = { ball: b, score };
  }
  if (best) out.push({ id: 'lateral', label: tr('Thả bóng cạnh hồ'), note: tr('Cộng 1 gậy phạt, thả gần chỗ bóng qua mép nước'), ball: best.ball });
  const away = dir(bearing(hole.pin, entry));
  for (let s = 3; s < 220; s += 1) {
    const b = dry({ x: entry.x + away.x * s, y: entry.y + away.y * s });
    if (!b || b.surface === 'trees' || b.surface === 'bunker') continue;
    out.push({ id: 'back', label: tr('Lùi thẳng về sau'), note: tr('Cộng 1 gậy phạt, lùi theo đường nối cờ với chỗ bóng qua mép nước'), ball: b });
    break;
  }
  return [...out, replay];
}

export function drawWind(seed: number): Wind {
  const r = seeded(seed);
  return { speed: Math.round(SIM.windMin + r() * (SIM.windMax - SIM.windMin)), to: Math.round((r() * 360) / 15) * 15 };
}
