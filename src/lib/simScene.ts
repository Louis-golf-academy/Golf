// Hình mô phỏng của Học và Tập: từ vài con số trong giáo trình dựng thành cảnh vẽ, đường bóng và nhãn.
// Chỉ tính toán, không dùng React, để kiểm thử được bằng node (npm run test:academy).
import { decimal, tr } from '../i18n/core.ts';

export type Tone = 'good' | 'ok' | 'bad' | 'info';
export type Hazard = { t: 'water' | 'bunker' | 'ob' | 'trees' | 'rough'; d: number; x: number; l: number; w: number; label?: string };
export type HoleShot = { a: [number, number]; b: [number, number]; bow?: number; tone?: Tone; label?: string };
export type Dots = { n: number; d: number; x: number; sd: number; sx: number; seed?: number; tail?: [number, number][]; /** nửa bề rộng và nửa chiều dài vùng đạt */ box?: [number, number] };
export type HoleSim = { k: 'hole'; u?: string; d0?: number; d1: number; w?: number; fw?: [number, number, number][]; green?: { d: number; x: number; w: number; l: number }; pin?: [number, number]; haz?: Hazard[]; shots?: HoleShot[]; zone?: { d: number; x: number; w: number; l: number; tone?: Tone; label?: string }[]; marks?: { d: number; text: string }[]; dots?: Dots; ball?: [number, number] };
export type FlightShot = { from?: number; carry: number; apex: number; roll?: number; tone?: Tone; label?: string };
export type FlightSim = { k: 'flight'; u?: string; max: number; green?: [number, number]; pin?: number; rise?: number; haz?: { t: 'water' | 'bunker' | 'tree' | 'rough' | 'fringe'; a: number; b: number; h?: number }[]; shots: FlightShot[]; wind?: number; marks?: { d: number; text: string }[] };
export type PuttSim = { k: 'putt'; u?: string; dist: number; ring?: number; gate?: boolean; slope?: 'left' | 'right' | 'up' | 'down'; tier?: number; fringe?: number; putts: { from?: number; ang?: number; brk?: number; over?: number; side?: number; tone?: Tone; label?: string }[] };
export type FaceSim = { k: 'face'; cases: { face: number; path: number; name: string; tone?: Tone }[] };
export type StrikeSim = { k: 'strike'; club: 'driver' | 'iron' | 'putter'; dots: [number, number, Tone?][] };
export type LowSim = { k: 'low'; cases: { name: string; low: number; deep?: number; tee?: boolean; sand?: boolean; club?: 'iron' | 'driver' | 'wood'; tone?: Tone }[] };
export type BarsSim = { k: 'bars'; rows: { name: string; v: number; text?: string; tone?: Tone }[]; max?: number; line?: number };
export type StepsSim = { k: 'steps'; items: string[] };
export type FigSim = { k: 'fig'; src: string };
export type Sim = HoleSim | FlightSim | PuttSim | FaceSim | StrikeSim | LowSim | BarsSim | StepsSim | FigSim;

export type Label = { x: number; y: number; text: string; tone?: Tone | 'dark' | 'plain'; size?: number; align?: 'left' | 'center' | 'right'; pill?: boolean };
export type Mover = { kind: 'ball' | 'club'; pts: [number, number][]; ms: number; delay: number; /** cỡ bóng to lên khi bay cao */ lift?: number[]; rot?: number[]; r?: number };
export type Scene = { w: number; h: number; svg: string; labels: Label[]; movers: Mover[]; total: number };

export const TONES: Record<Tone, string> = { good: '#FFD75A', ok: '#8FD0FF', bad: '#FF7A66', info: '#FFFFFF' };
const W = 360;
const n1 = (v: number) => Math.round(v * 10) / 10;
const DEFS =
  '<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4F9A50"/><stop offset="1" stop-color="#2F7A3F"/></linearGradient>' +
  '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE0F4"/><stop offset="1" stop-color="#F1F8F2"/></linearGradient>' +
  '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3E1B0"/><stop offset="1" stop-color="#DDBF7E"/></linearGradient>' +
  '<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6FBCE6"/><stop offset="1" stop-color="#3C8FC4"/></linearGradient>' +
  '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9DC8C"/><stop offset="1" stop-color="#7CC267"/></linearGradient>' +
  '<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EEF1F2"/><stop offset="1" stop-color="#8E9AA0"/></linearGradient>' +
  '<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3A454D"/><stop offset="1" stop-color="#11161A"/></linearGradient></defs>';
const doc = (h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${h * 2}" viewBox="0 0 ${W} ${h}">${DEFS}${body}</svg>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" fill="${fill}" ${extra}/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, extra = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx <= 6 ? rx * bold : rx)}" ry="${n1(rx <= 6 ? ry * bold : ry)}" fill="${fill}" ${extra}/>`;
// Ảnh nhỏ trong danh sách vẽ cùng cảnh nhưng nét, cờ và bóng to hơn để còn nhìn ra
let bold = 1;
const poly = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join('');
const line = (p: [number, number][], stroke: string, w = 3, dash = '') => `<path d="${poly(p)}" fill="none" stroke="${stroke}" stroke-width="${n1(w * bold)}" stroke-linecap="round" stroke-linejoin="round" ${dash && bold === 1 ? `stroke-dasharray="${dash}"` : ''}/>`;
const tree = (x: number, y: number, r: number) => oval(x + r * 0.25, y + r * 0.3, r, r * 0.9, '#0b2a18', 'opacity="0.28"') + oval(x, y, r, r, '#2E6E3A') + oval(x - r * 0.25, y - r * 0.25, r * 0.6, r * 0.6, '#418C4D');
const flag = (x: number, y: number, tall: number, h = tall * (bold > 1 ? 2.3 : 1)) => `<path d="M${n1(x)} ${n1(y)}V${n1(y - h)}" stroke="#fff" stroke-width="${n1(2.4 * bold)}"/><path d="M${n1(x + 1)} ${n1(y - h)}l${n1(h * 0.5)} ${n1(h * 0.18)}l${n1(-h * 0.5)} ${n1(h * 0.18)}z" fill="#E5432F"/>` + oval(x, y, 3.4, 1.8, '#12301F');
/** Số giả ngẫu nhiên cố định theo hạt giống, để mỗi lần mở hình vẫn giống nhau */
export function randoms(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (Math.imul(a ^ (a >>> 15), 1 | a) + 0x6d2b79f5) >>> 0;
    const t = Math.imul(a ^ (a >>> 7), 61 | a) ^ a;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function scatter(o: Dots): { d: number; x: number; hit: boolean }[] {
  const r = randoms(o.seed ?? 7);
  const g = () => Math.sqrt(-2 * Math.log(1 - r() * 0.98)) * Math.cos(2 * Math.PI * r());
  const tail = o.tail ?? [];
  return Array.from({ length: o.n }, (_, i) => {
    const t = tail[i];
    const d = t ? t[0] : o.d + Math.max(-2, Math.min(2, g())) * o.sd;
    const x = t ? t[1] : o.x + Math.max(-2, Math.min(2, g())) * o.sx;
    return { d, x, hit: !o.box || (Math.abs(x) <= o.box[0] && Math.abs(d - (o.box[1] < 0 ? d : o.d)) <= Math.abs(o.box[1])) };
  });
}
const curve = (a: [number, number], b: [number, number], bow: number, n = 22): [number, number][] => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1;
  const c: [number, number] = [(a[0] + b[0]) / 2 + (-dy / len) * bow, (a[1] + b[1]) / 2 + (dx / len) * bow];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]] as [number, number];
  });
};
const lifts = (n: number) => Array.from({ length: n }, (_, i) => 1 + 0.7 * Math.sin((Math.PI * i) / (n - 1)));

function hole(s: HoleSim): Scene {
  const h = 400;
  const d0 = s.d0 ?? 0;
  const span = s.d1 - d0;
  const wide = s.w ?? 110;
  const Y = (d: number) => h - 34 - ((d - d0) / span) * (h - 74);
  const X = (x: number) => W / 2 + (x / wide) * W;
  const ky = (h - 74) / span;
  const kx = W / wide;
  let g = rect(0, 0, W, h, '#3F8447');
  for (let i = 0; i < 10; i += 2) g += rect(0, (i * h) / 10, W, h / 10, '#fff', 'opacity="0.04"');
  const labels: Label[] = [];
  const movers: Mover[] = [];
  if (s.fw?.length) {
    // Bo cong đường fairway bằng cách nội suy giữa các mốc
    const f = s.fw;
    const at = (d: number) => {
      const up = f.findIndex((q) => q[0] > d);
      const i = up < 0 ? Math.max(0, f.length - 2) : Math.max(0, up - 1);
      const [p, q] = [f[i], f[Math.min(i + 1, f.length - 1)]];
      const u = q[0] === p[0] ? 0 : Math.max(0, Math.min(1, (d - p[0]) / (q[0] - p[0])));
      const v = u * u * (3 - 2 * u);
      return [p[1] + (q[1] - p[1]) * v, p[2] + (q[2] - p[2]) * v];
    };
    const ds = Array.from({ length: 25 }, (_, i) => f[0][0] + ((f[f.length - 1][0] - f[0][0]) * i) / 24);
    const l = ds.map((d) => [X(at(d)[0] - at(d)[1] / 2), Y(d)] as [number, number]);
    const r = ds.map((d) => [X(at(d)[0] + at(d)[1] / 2), Y(d)] as [number, number]);
    const p = poly([...l, ...r.reverse()]);
    g += `<path d="${p}z" fill="#74C262" stroke="#74C262" stroke-width="10" stroke-linejoin="round"/>`;
  }
  for (const z of s.haz ?? []) {
    const [x, y, w, l] = [X(z.x), Y(z.d), z.w * kx, z.l * ky];
    if (z.t === 'water') g += `<rect x="${n1(x - w / 2)}" y="${n1(y - l / 2)}" width="${n1(w)}" height="${n1(l)}" rx="${n1(Math.min(w, l, 60) * 0.42)}" fill="url(#a)" stroke="#D6402F" stroke-width="2" stroke-dasharray="6 4"/>`;
    else if (z.t === 'bunker') g += oval(x, y, w / 2, l / 2, 'url(#d)', 'stroke="#C9A960" stroke-width="1.5"');
    else if (z.t === 'rough') g += oval(x, y, w / 2, l / 2, '#2B6B36');
    else if (z.t === 'ob') g += rect(x - w / 2, y - l / 2, w, l, '#8C2F24', 'opacity="0.42"') + line([[z.x > 0 ? x - w / 2 : x + w / 2, y - l / 2], [z.x > 0 ? x - w / 2 : x + w / 2, y + l / 2]], '#fff', 2.4, '1 9');
    else {
      const r = randoms(Math.round(z.d + z.x * 7 + 99));
      const n = Math.max(2, Math.min(16, Math.round((w * l) / 700)));
      for (let i = 0; i < n; i++) g += tree(x + (r() - 0.5) * w, y - l / 2 + ((i + 0.5) / n) * l, 9 + r() * 5);
    }
    if (z.label) labels.push({ x: Math.max(34, Math.min(W - 34, x)), y: z.t === 'ob' ? Math.max(14, y - l / 2 - 11) : z.t === 'rough' ? y + l / 2 - 10 : y, text: z.label, tone: 'dark', size: 11, pill: true });
  }
  if (s.green) g += oval(X(s.green.x), Y(s.green.d), (s.green.w / 2) * kx, (s.green.l / 2) * ky, 'url(#g)', 'stroke="#5FAE50" stroke-width="3"');
  const start = s.shots?.[0]?.a ?? s.ball;
  const tee = start ? start[0] === 0 && start[1] === 0 : d0 === 0 && s.d1 >= 200;
  if (tee) g += rect(X(0) - 13, Y(0) - 6, 26, 14, '#93D67F', 'rx="3" stroke="#fff" stroke-width="1.5"');
  for (const z of s.zone ?? []) {
    const c = TONES[z.tone ?? 'good'];
    g += oval(X(z.x), Y(z.d), (z.w / 2) * kx, (z.l / 2) * ky, c, 'opacity="0.28"') + oval(X(z.x), Y(z.d), (z.w / 2) * kx, (z.l / 2) * ky, 'none', `stroke="${c}" stroke-width="2" stroke-dasharray="6 4"`);
    if (z.label) labels.push({ x: X(z.x), y: Y(z.d) + (z.l / 2) * ky + 10, text: z.label, tone: z.tone ?? 'good', size: 11, pill: true });
  }
  for (const m of s.marks ?? []) {
    g += line([[18, Y(m.d)], [W - 18, Y(m.d)]], '#fff', 1.2, '3 6');
    labels.push({ x: 10, y: Y(m.d) - 9, text: m.text, tone: 'info', size: 11, align: 'left' });
  }
  if (s.pin) g += flag(X(s.pin[1]), Y(s.pin[0]), 30);
  if (s.ball) {
    const [x, y] = [X(s.ball[1]), Y(s.ball[0])];
    g += oval(x, y, 6, 6, '#fff', 'stroke="#12301F" stroke-width="1.5"');
    labels.push({ x: Math.max(8, Math.min(W - 8, x + (x > W * 0.7 ? -12 : 12))), y: y - 2, text: tr('Bóng của bạn'), tone: 'plain', size: 12, align: x > W * 0.7 ? 'right' : 'left', pill: true });
  }
  let t = 0;
  const paths = (s.shots ?? []).map((q) => curve([X(q.a[1]), Y(q.a[0])], [X(q.b[1]), Y(q.b[0])], q.bow ?? 14));
  (s.shots ?? []).forEach((q, qi) => {
    const p = paths[qi];
    const c = TONES[q.tone ?? 'good'];
    g += line(p, '#12301F', 5) + line(p, c, 2.8, '9 6') + oval(p[p.length - 1][0], p[p.length - 1][1], 5, 5, c, 'stroke="#12301F" stroke-width="1.5"');
    if (q.label) {
      const at = Math.round(p.length * 0.62);
      const m = p[at];
      // Hai đường cùng xuất phát thì mỗi nhãn nằm phía ngoài đường của nó
      const near = paths.filter((o, j) => j !== qi && Math.hypot(o[0][0] - p[0][0], o[0][1] - p[0][1]) < 12);
      const wide = q.label.length * 7.6 + 24;
      let right = near.length ? m[0] >= near.reduce((n, o) => n + o[at][0], 0) / near.length : m[0] < W / 2;
      if (right ? m[0] + wide > W : m[0] < wide) right = !right;
      labels.push({ x: Math.max(8, Math.min(W - 8, m[0] + (right ? 10 : -10))), y: m[1], text: q.label, tone: q.tone ?? 'good', size: 12, align: right ? 'left' : 'right', pill: true });
    }
    movers.push({ kind: 'ball', pts: p, ms: 1100, delay: t, lift: lifts(p.length), r: 5 });
    t += 1250;
  });
  if (s.dots) {
    if (s.dots.box) {
      const [bw, bl] = s.dots.box;
      if (bl < 0) g += rect(X(-bw), 0, X(bw) - X(-bw), h, '#FFD75A', 'opacity="0.16"') + line([[X(-bw), 0], [X(-bw), h]], '#FFD75A', 2, '7 5') + line([[X(bw), 0], [X(bw), h]], '#FFD75A', 2, '7 5');
      else g += rect(X(-bw), Y(s.dots.d + bl), X(bw) - X(-bw), bl * 2 * ky, '#FFD75A', 'opacity="0.18" rx="8" stroke="#FFD75A" stroke-width="2"');
    }
    for (const p of scatter(s.dots)) g += oval(X(p.x), Y(p.d), 4.2, 4.2, p.hit ? '#fff' : TONES.bad, 'stroke="#12301F" stroke-width="1.2"');
  }
  // Cắt bớt phần cỏ trống trên dưới
  const ys = [
    ...paths.flat().map((q) => q[1]),
    ...(s.haz ?? []).flatMap((z) => [Y(z.d + z.l / 2), Y(z.d - z.l / 2)]),
    ...(s.zone ?? []).flatMap((z) => [Y(z.d + z.l / 2), Y(z.d - z.l / 2) + (z.label ? 14 : 0)]),
    ...(s.green ? [Y(s.green.d + s.green.l / 2), Y(s.green.d - s.green.l / 2)] : []),
    ...(s.dots ? scatter(s.dots).map((q) => Y(q.d)) : []),
    ...(s.marks ?? []).map((m) => Y(m.d)),
    ...(s.fw ?? []).map((q) => Y(q[0])),
    ...(s.pin ? [Y(s.pin[0]) - 32] : []),
    ...(s.ball ? [Y(s.ball[0])] : []),
    ...(tee ? [Y(0)] : []),
  ];
  let top = Math.max(0, Math.min(...ys) - 24);
  let end = Math.min(h, Math.max(...ys) + 26);
  const lack = Math.max(0, 220 - (end - top)) / 2;
  top = Math.max(0, top - lack);
  end = Math.min(h, end + lack);
  const ch = Math.round(end - top);
  const lift = (q: [number, number]): [number, number] => [q[0], q[1] - top];
  const svg = doc(ch, `<g transform="translate(0 ${n1(-top)})">${g}</g>`);
  return { w: W, h: ch, svg, labels: labels.map((l) => ({ ...l, y: l.y - top })), movers: movers.map((m) => ({ ...m, pts: m.pts.map(lift) })), total: t };
}

function flight(s: FlightSim): Scene {
  const h = 230;
  const gy = 176;
  const X = (d: number) => 26 + (d / s.max) * (W - 52);
  const top = Math.max(...s.shots.map((q) => q.apex), ...(s.haz ?? []).map((q) => (q.t === 'tree' ? (q.h ?? 10) * 1.08 : 0)), 1);
  const ky = 122 / top;
  // Mặt đất dốc đều từ chân tới green khi có chênh cao
  const rise = s.rise ?? 0;
  const G = (d: number) => gy - rise * Math.max(0, Math.min(1, d / (s.green?.[0] ?? s.max))) * 34;
  const ground = Array.from({ length: 21 }, (_, i) => [(i / 20) * W, G(((i / 20) * W - 26) / ((W - 52) / s.max))] as [number, number]);
  let g = rect(0, 0, W, h, 'url(#s)') + `<path d="${poly(ground)}L${W} ${h}L0 ${h}z" fill="url(#t)"/>`;
  const labels: Label[] = [];
  if (s.green) {
    const p = Array.from({ length: 9 }, (_, i) => s.green![0] + ((s.green![1] - s.green![0]) * i) / 8);
    g += line(p.map((d) => [X(d), G(d) + 2] as [number, number]), '#A9DC8C', 7);
    if (!s.marks?.some((m) => m.d >= s.green![0] && m.d <= s.green![1])) labels.push({ x: (X(s.green[0]) + X(s.green[1])) / 2, y: G(s.green[0]) + 20, text: 'Green', tone: 'info', size: 11 });
  }
  for (const z of s.haz ?? []) {
    const [a, b, y] = [X(z.a), X(z.b), G((z.a + z.b) / 2)];
    if (z.t === 'water') g += `<path d="M${n1(a)} ${n1(y - 1)}Q${n1((a + b) / 2)} ${n1(y + 26)} ${n1(b)} ${n1(y - 1)}z" fill="url(#a)"/>`;
    else if (z.t === 'bunker') g += `<path d="M${n1(a)} ${n1(y - 1)}Q${n1((a + b) / 2)} ${n1(y + 24)} ${n1(b)} ${n1(y - 5)}z" fill="url(#d)" stroke="#C9A960"/>`;
    else if (z.t === 'tree') {
      const r = Math.max(13, (b - a) / 2);
      const ty = y - (z.h ?? 10) * ky;
      g += rect((a + b) / 2 - 3, ty + r, 6, y - ty - r, '#7A5230') + oval((a + b) / 2, ty + r * 1.05, r, r * 1.1, '#2E6E3A') + oval((a + b) / 2 - r * 0.25, ty + r * 0.8, r * 0.55, r * 0.55, '#418C4D');
    } else for (let x = a; x < b; x += 5) g += line([[x, y + 1], [x + 2, y - (z.t === 'rough' ? 11 : 5)]], '#2B6B36', 2);
    if (z.t !== 'tree' && z.t !== 'fringe') labels.push({ x: (a + b) / 2, y: y + 34, text: z.t === 'water' ? tr('Nước') : z.t === 'bunker' ? 'Bunker' : tr('Cỏ rough'), tone: 'info', size: 11 });
  }
  if (s.pin !== undefined) g += flag(X(s.pin), G(s.pin), 42);
  for (const m of s.marks ?? []) {
    g += line([[X(m.d), G(m.d)], [X(m.d), G(m.d) + 14]], '#fff', 1.6);
    labels.push({ x: Math.max(28, Math.min(W - 28, X(m.d))), y: G(m.d) + 21, text: m.text, tone: 'info', size: 11 });
  }
  if (s.wind) {
    const [a, b] = s.wind > 0 ? [18, 58] : [70, 30];
    g += line([[a, 20], [b, 20]], '#5B86A5', 3) + `<path d="M${b} 13l${s.wind > 0 ? 12 : -12} 7l${s.wind > 0 ? -12 : 12} 7z" fill="#5B86A5"/>`;
    labels.push({ x: 44, y: 36, text: s.wind > 0 ? tr('Gió xuôi') : tr('Gió ngược'), tone: 'plain', size: 11 });
  }
  const movers: Mover[] = [];
  let t = 0;
  const INK: Record<Tone, string> = { good: '#C98A00', ok: '#1F6FD6', bad: '#D6321F', info: '#41584A' };
  s.shots.forEach((q, i) => {
    const a = q.from ?? 0;
    const land = a + q.carry;
    const pts: [number, number][] = Array.from({ length: 19 }, (_, j) => {
      const u = j / 18;
      // Đường bay lệch về cuối: lên thoải, xuống gắt
      const v = u ** 1.18;
      return [X(a + q.carry * u), G(a) + (G(land) - G(a)) * u - Math.sin(Math.PI * v) * q.apex * ky - 3];
    });
    const roll: [number, number][] = [];
    // Rơi vào nước hay cát thì nằm lại đó, đang lăn mà gặp cũng dừng
    const trap = (s.haz ?? []).filter((z) => (z.t === 'water' || z.t === 'bunker') && z.b > land).sort((x, y) => x.a - y.a)[0];
    const run = trap ? Math.max(0, Math.min(q.roll ?? 0, (trap.a + trap.b) / 2 - land)) : (q.roll ?? 0);
    if (run) for (let j = 1; j <= 6; j++) roll.push([X(land + run * (1 - (1 - j / 6) ** 2)), G(land + (run * j) / 6) - 3]);
    g += line(pts, INK[q.tone ?? 'good'], 2.8, '8 5');
    if (roll.length) g += line([pts[pts.length - 1], ...roll], INK[q.tone ?? 'good'], 3.4, '1 6');
    const end = roll[roll.length - 1] ?? pts[pts.length - 1];
    g += oval(end[0], end[1], 4, 4, '#fff', `stroke="${INK[q.tone ?? 'good']}" stroke-width="2"`);
    if (q.label) {
      const hi = pts.reduce((m, p) => (p[1] < m[1] ? p : m), pts[0]);
      labels.push({ x: Math.max(60, Math.min(W - 60, hi[0] + (i - (s.shots.length - 1) / 2) * 46)), y: Math.max(12, hi[1] - 12), text: q.label, tone: q.tone ?? 'good', size: 12, pill: true });
    }
    movers.push({ kind: 'ball', pts: [...pts, ...roll], ms: 1300 + roll.length * 60, delay: t, r: 4.5 });
    t += 1700;
  });
  return { w: W, h, svg: doc(h, g), labels, movers, total: t };
}

function putt(s: PuttSim): Scene {
  const h = 330;
  const u = s.u ?? 'yd';
  const rad = (p: { ang?: number }) => ((p.ang ?? 0) * Math.PI) / 180;
  const past = Math.max(1, s.dist * 0.24, (s.ring ?? 0) * 1.05, ...s.putts.map((p) => Math.max((p.over ?? 0) * 1.15, -Math.cos(rad(p)) * (p.from ?? s.dist))));
  const wide = Math.max(...s.putts.map((p) => Math.abs(Math.sin(rad(p))) * (p.from ?? s.dist)));
  const k = Math.min((h - 70) / (s.dist + past), wide ? (W / 2 - 28) / wide : Infinity);
  const [hx, hy] = [W / 2, 34 + past * k];
  let g = rect(0, 0, W, h, '#3F8447') + `<rect x="10" y="8" width="${W - 20}" height="${h - 16}" rx="70" fill="url(#g)"/>`;
  const labels: Label[] = [];
  if (s.fringe) g += `<rect x="10" y="${n1(h - 8 - s.fringe * k)}" width="${W - 20}" height="${n1(s.fringe * k)}" fill="#4F9A50"/>`;
  if (s.tier) g += rect(10, hy + s.tier * k - 9, W - 20, 18, '#5FAE50', 'opacity="0.8"');
  if (s.tier) labels.push({ x: 52, y: hy + s.tier * k - 20, text: tr('Bậc green'), tone: 'plain', size: 11 });
  if (s.slope) {
    const v = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }[s.slope];
    for (const [x, y] of [[62, 130], [W - 62, 130], [62, 226], [W - 62, 226]]) {
      const [ex, ey] = [x + v[0] * 22, y + v[1] * 22];
      g += line([[x - v[0] * 8, y - v[1] * 8], [ex, ey]], '#1F6FD6', 3) + `<path d="M${ex + v[0] * 9} ${ey + v[1] * 9}L${ex - v[1] * 6} ${ey + v[0] * 6}L${ex + v[1] * 6} ${ey - v[0] * 6}z" fill="#1F6FD6"/>`;
    }
    labels.push({ x: W - 62, y: v[1] > 0 ? 278 : v[1] < 0 ? 84 : 106, text: tr('Chỗ thấp'), tone: 'plain', size: 11 });
  }
  if (s.ring) {
    g += oval(hx, hy, s.ring * k, s.ring * k, '#FFF6D0', 'opacity="0.75"') + oval(hx, hy, s.ring * k, s.ring * k, 'none', 'stroke="#C98A00" stroke-width="2" stroke-dasharray="6 4"');
    labels.push({ x: Math.min(W - 40, hx + s.ring * k + 6), y: hy - s.ring * k * 0.6, text: tr('Vòng {0} {1}', decimal(s.ring), u), tone: 'plain', size: 11, align: 'left' });
  }
  g += flag(hx, hy, 34) + oval(hx, hy, 5.5, 5.5, '#12301F');
  const INK: Record<Tone, string> = { good: '#0E7A3E', ok: '#1F6FD6', bad: '#D6321F', info: '#41584A' };
  const movers: Mover[] = [];
  let t = 0;
  s.putts.forEach((p) => {
    const d = p.from ?? s.dist;
    const an = rad(p);
    const a: [number, number] = [hx + Math.sin(an) * d * k, hy + Math.cos(an) * d * k];
    const e: [number, number] = [hx - Math.sin(an) * (p.over ?? 0) * k + (p.side ?? 0) * k * Math.cos(an), hy - Math.cos(an) * (p.over ?? 0) * k];
    // Bóng xuất phát lên phía cao rồi mới cong về chỗ thấp
    const pts = curve(a, e, (p.brk ?? 0) * k * 2 * (s.slope === 'left' ? 1 : -1), 20);
    g += line(pts, INK[p.tone ?? 'good'], 2.6, '7 5') + oval(a[0], a[1], 4.5, 4.5, '#fff', 'stroke="#41584A" stroke-width="1.5"') + (p.over || p.side ? oval(e[0], e[1], 4.5, 4.5, INK[p.tone ?? 'good']) : '');
    if (p.label) {
      const m = pts[Math.round(pts.length * 0.42)];
      const right = m[0] <= W / 2 + 1 && (p.side ?? 0) <= 0;
      labels.push({ x: m[0] + (right ? -12 : 12), y: m[1], text: p.label, tone: p.tone ?? 'good', size: 12, align: right ? 'right' : 'left', pill: true });
    }
    // Bóng lăn chậm dần
    movers.push({ kind: 'ball', pts: pts.map((_, i) => pts[Math.round((1 - (1 - i / (pts.length - 1)) ** 1.7) * (pts.length - 1))]), ms: 1500, delay: t, r: 5 });
    t += s.putts.length > 4 ? 500 : 1600;
  });
  if (s.gate) {
    const y = hy + s.dist * k - 46;
    for (const x of [hx - 13, hx + 13]) g += rect(x - 2, y - 9, 4, 13, '#E5432F', 'rx="1.5"') + oval(x, y - 9, 5, 2.4, '#fff');
    labels.push({ x: hx + 26, y, text: tr('Cổng hai tee'), tone: 'plain', size: 11, align: 'left' });
  }
  if (!s.fringe && !s.putts.some((p) => p.ang)) labels.push({ x: hx, y: h - 13, text: `${decimal(s.dist)} ${u}`, tone: 'plain', size: 12 });
  const total = Math.max(0, ...movers.map((m) => m.delay + m.ms));
  return { w: W, h, svg: doc(h, g), labels, movers, total };
}

/** Bóng xuất phát chủ yếu theo mặt gậy, cong theo hiệu mặt gậy trừ đường gậy. Tỉ lệ vẽ phóng to cho dễ thấy */
export const flightOf = (face: number, path: number) => ({ start: face * 0.8 + path * 0.2, curve: face - path });
function face(s: FaceSim): Scene {
  const h = 320;
  const n = s.cases.length;
  const cw = W / n;
  let g = rect(0, 0, W, h, 'url(#t)');
  const labels: Label[] = [];
  const movers: Mover[] = [];
  s.cases.forEach((c, i) => {
    const cx = cw * (i + 0.5);
    const by = 206;
    if (i) g += line([[cw * i, 8], [cw * i, h - 8]], '#fff', 1, '3 6');
    g += line([[cx, by - 12], [cx, 56]], '#fff', 1.6, '5 6') + flag(cx, 58, 24);
    const f = flightOf(c.face, c.path);
    const rad = (v: number) => (Math.min(28, Math.max(-28, v * 2.4)) * Math.PI) / 180;
    const pts = Array.from({ length: 20 }, (_, j) => {
      const u = j / 19;
      const r = u * 142;
      return [cx + Math.sin(rad(f.start)) * r + f.curve * 3.4 * u * u * Math.min(1, cw / 150), by - r * Math.cos(rad(f.start) * 0.6)] as [number, number];
    }).map(([x, y]) => [Math.max(cw * i + 7, Math.min(cw * (i + 1) - 7, x)), y] as [number, number]);
    g += line(pts, '#12301F', 5) + line(pts, TONES[c.tone ?? 'good'], 3, '8 5');
    const pa = rad(c.path);
    const p0: [number, number] = [cx - Math.sin(pa) * 62, by + 16 + Math.cos(pa) * 62];
    g += line([p0, [cx - Math.sin(pa) * 10, by + 16 + Math.cos(pa) * 10]], '#8FD0FF', 4, '2 7');
    const deg = Math.min(28, Math.max(-28, c.face * 2.4));
    g += `<g transform="translate(${n1(cx)} ${by + 11}) rotate(${n1(deg)})"><path d="M-25 0H25C27 12 17 25 0 25S-27 12-25 0z" fill="url(#b)" stroke="#fff" stroke-width="1"/><path d="M-25 0H25" stroke="#FFD75A" stroke-width="3.4"/><path d="M0-2V-26" stroke="#FFD75A" stroke-width="1.6" stroke-dasharray="3 3"/></g>`;
    labels.push({ x: cx, y: 18, text: c.name, tone: c.tone ?? 'good', size: 12, pill: true });
    const say = (v: number) => (v === 0 ? tr('thẳng') : `${v > 0 ? tr('phải') : tr('trái')} ${decimal(Math.abs(v))}°`);
    labels.push({ x: cx, y: h - 20, text: `${n > 2 ? tr('Mặt') : tr('Mặt gậy')} ${say(c.face)}\n${n > 2 ? tr('Đường') : tr('Đường gậy')} ${say(c.path)}`, tone: 'info', size: n > 2 ? 10.5 : 11 });
    movers.push({ kind: 'ball', pts, ms: 1400, delay: i * 1500, lift: lifts(pts.length), r: 4.5 });
  });
  return { w: W, h, svg: doc(h, g), labels, movers, total: n * 1500 };
}

function strike(s: StrikeSim): Scene {
  const h = 230;
  const [cx, cy] = [W / 2, 118];
  let g = rect(0, 0, W, h, '#EAF2E6');
  const d = s.club === 'driver';
  const at = (x: number, y: number): [number, number] => (d ? [cx - x * 82, cy - y * 44] : s.club === 'iron' ? [cx - x * 74, cy + 8 - y * 34] : [cx - x * 84, cy - y * 20]);
  // Nhìn thẳng vào mặt gậy của người thuận tay phải: mũi gậy bên trái, gót bên phải
  if (d) g += `<path d="M${cx + 108} ${cy + 10}L${cx + 146} 14" stroke="#9BA6AC" stroke-width="9" stroke-linecap="round"/><path d="M70 122C66 72 118 50 186 52C250 54 294 82 294 122C292 160 246 178 182 178C116 178 74 160 70 122Z" fill="url(#b)"/><path d="M92 120C92 86 130 70 182 70C236 70 270 90 270 120C268 148 232 160 180 160C130 160 94 146 92 120Z" fill="#6D7A82" stroke="#B9C4CA" stroke-width="2"/>`;
  else if (s.club === 'iron') g += `<path d="M${cx + 102} ${cy + 34}L${cx + 146} 14" stroke="#9BA6AC" stroke-width="11" stroke-linecap="round"/><path d="M76 74C82 62 98 58 112 64L286 128C300 136 300 158 284 162L112 172C82 172 68 120 76 74Z" fill="url(#m)" stroke="#6B777D" stroke-width="2"/>`;
  else g += `<path d="M${cx + 62} ${cy - 24}V12" stroke="#9BA6AC" stroke-width="8"/><rect x="78" y="${cy - 28}" width="204" height="56" rx="9" fill="url(#m)" stroke="#6B777D" stroke-width="2"/><path d="M${cx} ${cy - 28}V${cy - 14}" stroke="#D6321F" stroke-width="4"/>`;
  if (s.club !== 'putter') for (let i = 0; i < 6; i++) g += line([[at(0.62, 0)[0], cy + (d ? -30 : -12) + i * (d ? 13 : 9)], [at(-0.62, 0)[0], cy + (d ? -30 : -12) + i * (d ? 13 : 9)]], d ? '#8F9CA4' : '#7D898F', 1.2);
  const [sx, sy] = at(0, 0);
  g += oval(sx, sy, d ? 30 : 24, d ? 22 : 17, 'none', 'stroke="#17A05A" stroke-width="2.4" stroke-dasharray="6 4"');
  for (const [x, y, t] of s.dots) {
    const [a, b] = at(x, y);
    g += oval(a, b, 9, 9, t === 'bad' ? '#E2572B' : '#FFD75A', 'opacity="0.9" stroke="#fff" stroke-width="1.6"');
  }
  const ly = 206;
  const labels: Label[] = [
    { x: 74, y: ly, text: tr('Mũi gậy (toe)'), tone: 'plain', size: 12 },
    { x: cx, y: ly, text: tr('Tâm'), tone: 'plain', size: 12 },
    { x: W - 70, y: ly, text: tr('Gót gậy (heel)'), tone: 'plain', size: 12 },
  ];
  return { w: W, h, svg: doc(h, g), labels, movers: [], total: 0 };
}

function low(s: LowSim): Scene {
  const ph = 168;
  const h = ph * s.cases.length;
  let g = '';
  const labels: Label[] = [];
  const movers: Mover[] = [];
  s.cases.forEach((c, i) => {
    const y0 = i * ph;
    const gy = y0 + 118;
    const bx = 178;
    g += rect(0, y0, W, ph, 'url(#s)') + rect(0, gy, W, ph - 118, c.sand ? 'url(#d)' : 'url(#t)') + (c.sand ? '' : rect(0, gy + 13, W, ph - 131, '#8A5E34'));
    if (i) g += rect(0, y0, W, 3, '#fff');
    const by = gy - 11 - (c.tee ? 20 : 0);
    if (c.tee) g += line([[bx, gy + 4], [bx, by + 11]], '#F2C14E', 4) + line([[bx - 5, by + 11], [bx + 5, by + 11]], '#F2C14E', 3);
    const lx = bx + c.low * 4;
    const ly = gy + (c.deep ?? 4) - 3;
    // Cung đầu gậy: đi xuống từ trái, chạm điểm thấp nhất rồi đi lên về phía đích
    const pts = Array.from({ length: 23 }, (_, j) => {
      const x = lx - 152 + j * 13.4;
      const u = (x - lx) / 150;
      return [x, ly - (Math.abs(u) ** 1.9) * 104] as [number, number];
    }).filter(([x, y]) => x > 8 && x < W - 8 && y > y0 + 20);
    if ((c.deep ?? 4) > 5) g += `<path d="M${n1(lx - 40)} ${gy}Q${n1(lx)} ${n1(gy + (c.deep ?? 4) * 1.7)} ${n1(lx + 40)} ${gy}z" fill="${c.sand ? '#C9A960' : '#6E4826'}"/>`;
    g += line(pts, '#EE7D10', 2.8, '8 5') + oval(bx, by, 11, 11, '#fff', 'stroke="#AEB8B1" stroke-width="1.5"');
    g += line([[lx, ly], [lx, gy + 24]], '#fff', 1.6, '3 3') + oval(lx, ly, 4, 4, '#fff', 'stroke="#EE7D10" stroke-width="2.4"');
    labels.push({ x: 10, y: y0 + 15, text: c.name, tone: c.tone ?? 'good', size: 12, align: 'left', pill: true });
    labels.push({ x: lx, y: gy + 33, text: tr('Điểm thấp nhất'), tone: 'info', size: 11 });
    labels.push({ x: W - 10, y: y0 + 15, text: tr('Đích ▶'), tone: 'plain', size: 11, align: 'right' });
    movers.push({ kind: 'club', pts, ms: 1300, delay: i * 1500, rot: pts.map(([x]) => ((x - lx) / 150) * -38), r: c.club === 'driver' ? 15 : c.club === 'wood' ? 12 : 9 });
    // Bóng rời đi đúng lúc đầu gậy tới
    const hit = pts.findIndex(([x]) => x >= bx - 12);
    const up = c.tone === 'bad' ? 0.12 : c.tee ? 0.42 : 0.62;
    movers.push({ kind: 'ball', pts: [[bx, by], ...Array.from({ length: 8 }, (_, j) => [bx + (j + 1) * 24, by - (j + 1) * 24 * up] as [number, number])].filter(([x, y]) => x < W + 20 && y > y0 + 2) as [number, number][], ms: 520, delay: i * 1500 + (1300 * Math.max(0, hit)) / pts.length, r: 11 });
  });
  return { w: W, h, svg: doc(h, g), labels, movers, total: s.cases.length * 1500 };
}

/** Nhãn đè lên nhau thì đẩy tách ra theo chiều dọc. Bề rộng chữ là ước lượng, hơi dư */
function settle(c: Scene): Scene {
  const box = (l: Label) => {
    const z = Math.max(13.7, l.size ?? 12); // máy nhỏ vẫn giữ chữ 11, nên tính theo cỡ lớn nhất so với hình
    const rows = l.text.split('\n');
    const w = Math.max(...rows.map((t) => t.length)) * z * 0.58 + (l.pill ? 14 : 2);
    const x0 = l.align === 'left' ? l.x : l.align === 'right' ? l.x - w : l.x - w / 2;
    return { x0, x1: x0 + w, hh: (rows.length * z * 1.35 + (l.pill ? 5 : 0)) / 2 };
  };
  for (const l of c.labels) {
    const b = box(l);
    if (b.x0 < 4) l.x += 4 - b.x0;
    if (b.x1 > c.w - 4) l.x -= b.x1 - c.w + 4;
  }
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    c.labels.forEach((a, i) =>
      c.labels.slice(i + 1).forEach((b) => {
        const [p, q] = [box(a), box(b)];
        const lap = p.hh + q.hh + 1 - Math.abs(a.y - b.y);
        if (p.x0 >= q.x1 || q.x0 >= p.x1 || lap <= 0.1) return;
        moved = true;
        const down = b.y >= a.y ? 1 : -1;
        // Chữ in trên cảnh (không có nền) giữ chỗ, nhãn đường bóng nhường
        const share = a.pill === b.pill ? 0.5 : a.pill ? 1 : 0;
        a.y -= down * lap * share;
        b.y += down * lap * (1 - share);
        for (const [l, v] of [[a, p], [b, q]] as const) l.y = Math.max(v.hh + 2, Math.min(c.h - v.hh - 2, l.y));
      }),
    );
    if (!moved) break;
  }
  return c;
}

/** Dựng cảnh. Bảng, các bước và ảnh có sẵn không cần vẽ nên trả null */
export function buildScene(s: Sim): Scene | null {
  const c = draw(s);
  return c && settle(c);
}
function draw(s: Sim): Scene | null {
  switch (s.k) {
    case 'hole':
      return hole(s);
    case 'flight':
      return flight(s);
    case 'putt':
      return putt(s);
    case 'face':
      return face(s);
    case 'strike':
      return strike(s);
    case 'low':
      return low(s);
    default:
      return null;
  }
}

/** Sơ đồ trước khi trả lời tình huống: bỏ đường bóng, vùng ngắm và chấm bóng để không lộ đáp án */
export function quietScene(s: Sim): Sim | null {
  if (s.k !== 'hole' || !(s.haz?.length || s.green)) return null;
  const from = s.shots?.[0]?.a;
  return { ...s, shots: undefined, zone: undefined, dots: undefined, ball: from };
}

/** Ảnh nhỏ của một mục: hình mô phỏng rút gọn, ảnh golfer cắt sẵn (content/thumbs.ts) hoặc biểu tượng theo chủ đề */
export type ThumbSim = Sim | { k: 'icon'; n: string } | { k: 'pic'; n: string };
const GROUND: Partial<Record<Sim['k'], [string, string]>> = { hole: ['#3F8447', '#3F8447'], putt: ['#3F8447', '#3F8447'], flight: ['#BFE0F4', '#2F7A3F'], face: ['#4F9A50', '#2F7A3F'], strike: ['#EAF2E6', '#EAF2E6'], low: ['#BFE0F4', '#8A5E34'] };
/** Cảnh vẽ vuông, không chữ, cho danh sách. Loại không vẽ được trả null */
export function thumbSvg(s: Sim): string | null {
  bold = 3;
  try {
    const c = draw(s);
    const g = GROUND[s.k];
    if (!c || !g) return null;
    const x0 = s.k === 'low' ? 60 : s.k === 'strike' ? 44 : s.k === 'face' ? 60 : 0;
    const side = Math.max(W - 2 * x0, s.k === 'hole' || s.k === 'putt' ? c.h : 0);
    const [x, y] = [(W - side) / 2, (c.h - side) / 2];
    const body = c.svg.slice(c.svg.indexOf('</defs>') + 7, -6);
    const sand = s.k === 'low' && s.cases[0].sand;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="${n1(x)} ${n1(y)} ${side} ${side}">${DEFS}${rect(x, y, side, side / 2, g[0])}${rect(x, y + side / 2, side, side / 2, sand ? '#DDBF7E' : g[1])}${body}</svg>`;
  } finally {
    bold = 1;
  }
}
