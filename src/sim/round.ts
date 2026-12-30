import type { Hole, Level, Shot } from './types.ts';
import { tr } from '../i18n/core.ts';

/** Bốn phần của trò chơi được chấm riêng, để chỉ ra điểm mạnh và điểm yếu */
export type Part = 'tee' | 'approach' | 'short' | 'putt';
export const PARTS: Part[] = ['tee', 'approach', 'short', 'putt'];
export const PART_LABEL: Record<Part, string> = { get tee() { return tr('Phát bóng'); }, get approach() { return tr('Đánh tiếp cận'); }, get short() { return tr('Quanh green'); }, putt: 'Putting' };
/** Buổi học hợp với từng phần, theo giáo trình 12 buổi */
export const PART_LESSON: Record<Part, { id: number; name: string }> = {
  tee: { id: 9, name: 'Driver' },
  approach: { id: 6, get name() { return tr('Gậy sắt trung và dài'); } },
  short: { id: 10, get name() { return tr('Chipping, pitching và bunker'); } },
  putt: { id: 11, name: 'Putting' },
};

/** Số cú, tổng Strategy IQ và số gậy mất vì quyết định */
type Tally = [shots: number, iq: number, loss: number];
export type HoleResult = {
  hole: string;
  strokes: number;
  putts: number;
  penalties: number;
  /** Cú phát bóng có nằm trên fairway không; null ở hố par 3 */
  fairway: boolean | null;
  /** Lên green đúng chuẩn: còn ít nhất hai putt để đạt par */
  gir: boolean;
  parts: Partial<Record<Part, Tally>>;
};
export type RoundResult = { id: string; date: string; tee: number; level: Level; holes: HoleResult[] };

const partOf = (hole: Hole, s: Shot): Part => (s.choice.kind === 'putt' ? 'putt' : s.choice.kind !== 'full' ? 'short' : s.from.surface === 'tee' && hole.par > 3 ? 'tee' : 'approach');

export function resultOf(hole: Hole, shots: Shot[]): HoleResult {
  const parts: HoleResult['parts'] = {};
  let strokes = 0;
  let gir = false;
  for (const s of shots) {
    strokes += s.penalty ? 2 : 1;
    if ((s.end.surface === 'green' || s.holed) && strokes <= hole.par - 2) gir = true;
    const p = partOf(hole, s);
    const [n, iq, loss] = parts[p] ?? [0, 0, 0];
    parts[p] = [n + 1, iq + (s.iq ?? 0), Math.round((loss + (s.loss ?? 0)) * 100) / 100];
  }
  const first = shots[0]?.end.surface;
  return {
    hole: hole.id,
    strokes,
    putts: shots.filter((s) => s.choice.kind === 'putt').length,
    penalties: shots.filter((s) => s.penalty).length,
    fairway: hole.par === 3 ? null : first === 'fairway' || first === 'fringe' || first === 'green',
    gir,
    parts,
  };
}

export type Totals = {
  strokes: number;
  par: number;
  putts: number;
  penalties: number;
  fairways: number;
  fairwayHoles: number;
  gir: number;
  iq: number;
  parts: { part: Part; shots: number; iq: number; loss: number }[];
  /** Phần có quyết định tốt nhất, và phần mất nhiều gậy nhất vì quyết định */
  strong: Part | null;
  weak: Part | null;
};

export function totalsOf(holes: HoleResult[], parOf: (id: string) => number): Totals {
  const sum = (f: (h: HoleResult) => number) => holes.reduce((n, h) => n + f(h), 0);
  const parts = PARTS.map((part) => {
    const shots = sum((h) => h.parts[part]?.[0] ?? 0);
    return { part, shots, iq: shots ? Math.round(sum((h) => h.parts[part]?.[1] ?? 0) / shots) : 0, loss: sum((h) => h.parts[part]?.[2] ?? 0) };
  }).filter((p) => p.shots > 0);
  const shots = parts.reduce((n, p) => n + p.shots, 0);
  const weak = parts.reduce<(typeof parts)[number] | null>((a, p) => (p.loss >= Math.max(0.3, a?.loss ?? 0) ? p : a), null);
  const strong = parts.reduce<(typeof parts)[number] | null>((a, p) => (p !== weak && p.iq >= Math.max(75, a?.iq ?? 0) ? p : a), null);
  return {
    strokes: sum((h) => h.strokes),
    par: sum((h) => parOf(h.hole)),
    putts: sum((h) => h.putts),
    penalties: sum((h) => h.penalties),
    fairways: sum((h) => (h.fairway ? 1 : 0)),
    fairwayHoles: sum((h) => (h.fairway === null ? 0 : 1)),
    gir: sum((h) => (h.gir ? 1 : 0)),
    iq: shots ? Math.round(sum((h) => PARTS.reduce((n, p) => n + (h.parts[p]?.[1] ?? 0), 0)) / shots) : 0,
    parts,
    strong: strong?.part ?? null,
    weak: weak?.part ?? null,
  };
}

/** +3, −1, hoặc E khi đúng par */
export const vsPar = (d: number) => (d === 0 ? 'E' : d > 0 ? `+${d}` : `−${-d}`);

const KEEP = 40;
/** Gộp kết quả từ hai nơi, giữ những vòng mới nhất. Vòng 9 hố và hố lẻ tính riêng để hố lẻ không đẩy mất vòng */
export function mergeRounds(a: Record<string, RoundResult>, b: Record<string, RoundResult>): Record<string, RoundResult> {
  const all = Object.values({ ...b, ...a }).sort((x, y) => y.date.localeCompare(x.date));
  const kept = [...all.filter((r) => r.holes.length > 1).slice(0, KEEP), ...all.filter((r) => r.holes.length === 1).slice(0, KEEP)];
  return Object.fromEntries(kept.map((r) => [r.id, r]));
}
