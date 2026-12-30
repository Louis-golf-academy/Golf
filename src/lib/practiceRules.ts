// Chấm phiên tập và gợi ý lộ trình, hàm thuần (test: npm run test:academy).
// practiceResult phải khớp private.practice_result trong supabase/academy.sql; máy chủ là bản quyết định.
import type { RealRound } from './socialRules.ts';
import { decimal, tr } from '../i18n/core.ts';

export type Unit = 'm' | 'yd';
export type PSet = { label: string; of: number; target?: number };
export type Protocol = {
  mode: 'count' | 'decide' | 'shots' | 'measure' | 'log';
  sets: PSet[];
  need?: number;
  /** Mỗi lượt đều phải đạt từng này */
  each?: number;
  unit?: string;
  tol?: number;
  how: string[];
  minutes: number;
  gear: string;
  place: string;
  /** Nơi tập theo chữ gốc, chỉ có khi `place` là bản dịch */
  placeRaw?: string;
  safety?: string;
  note?: string;
  base?: boolean;
};
export const STRIKES = ['Tâm', 'Mũi gậy', 'Gót gậy', 'Dày', 'Mỏng'] as const;
export type Shot = { set: number; carry: number; side?: number; strike?: string; club?: string; valid?: boolean; why?: string; source: 'measured' | 'estimated' };
export type SessionData = { unit?: Unit; marks?: (0 | 1)[][]; values?: number[][]; shots?: Shot[]; notes?: string };
export type Verdict = 'pass' | 'fail' | 'insufficient' | 'estimated' | 'recorded';
export type SetResult = { hit?: number; n: number; mid?: number | null; side?: number | null; min?: number | null; max?: number | null };
export type Result = { verdict: Verdict; n?: number; hit?: number; sets?: SetResult[] };

export const YARD = 0.9144;
export const convert = (v: number, from: string | undefined, to: string | undefined) => (from === to || !from || !to ? v : from === 'yd' ? v * YARD : v / YARD);
export const median = (list: number[]) => {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const round1 = (v: number | null) => (v === null ? null : (Math.sign(v) * Math.round(Math.abs(v) * 10 + 1e-9)) / 10);

export function practiceResult(p: Protocol, d: SessionData): Result {
  if (p.mode === 'log') return { verdict: (d.notes ?? '').trim().length >= 10 ? 'recorded' : 'insufficient' };
  const fix = (v: number) => convert(v, d.unit ?? p.unit, p.unit);
  let est = false;
  const sets = p.sets.map((s, k): SetResult => {
    if (p.mode === 'count' || p.mode === 'decide') {
      const marks = (d.marks?.[k] ?? []).slice(0, s.of);
      return { hit: marks.filter((m) => m === 1).length, n: marks.length };
    }
    if (p.mode === 'measure') {
      const v = (d.values?.[k] ?? []).slice(0, s.of).map(fix);
      return { n: v.length, mid: round1(median(v)), min: v.length ? round1(Math.min(...v)) : null, max: v.length ? round1(Math.max(...v)) : null };
    }
    const shots = (d.shots ?? []).filter((x) => x.set === k && x.valid !== false).slice(0, s.of);
    if (shots.some((x) => x.source === 'estimated')) est = true;
    const carry = shots.map((x) => fix(x.carry));
    const goal = s.target ?? 0;
    return { hit: carry.filter((c) => Math.abs(c - goal) <= goal * (p.tol ?? 0) + 0.000001).length, n: shots.length, mid: round1(median(carry)), side: round1(median(shots.flatMap((x) => (x.side === undefined ? [] : [fix(x.side)])))) };
  });
  const hit = sets.reduce((n, s) => n + (s.hit ?? 0), 0);
  const n = sets.reduce((a, s) => a + s.n, 0);
  const full = sets.every((s, k) => s.n >= p.sets[k].of);
  const goal = p.need !== undefined || p.each !== undefined;
  const ok = hit >= (p.need ?? 0) && sets.every((s) => p.each === undefined || (s.hit ?? 0) >= p.each);
  const verdict: Verdict = !full ? 'insufficient' : est ? 'estimated' : !goal ? 'recorded' : ok ? 'pass' : 'fail';
  return { verdict, n, sets, ...(p.mode !== 'measure' && { hit }) };
}

export const VERDICT: Record<Verdict, { label: string; note: string }> = {
  pass: { get label() { return tr('Đạt'); }, get note() { return tr('Bạn đạt mức của bài này.'); } },
  fail: { get label() { return tr('Chưa đạt'); }, get note() { return tr('Tập lại bài này vào buổi khác rồi so kết quả.'); } },
  insufficient: { get label() { return tr('Chưa đủ dữ liệu'); }, get note() { return tr('Bài này chưa đủ số lượt nên chưa kết luận đạt hay không.'); } },
  estimated: { get label() { return tr('Kết quả ước lượng'); }, get note() { return tr('Có cú nhập bằng mắt ước lượng nên không tính là đạt mức đo.'); } },
  recorded: { get label() { return tr('Đã ghi'); }, get note() { return tr('Bài này dùng để làm mốc so sánh, không chấm đạt hay chưa.'); } },
};
export const dec = (n: number) => decimal(Math.round(n * 10) / 10);
export const needText = (p: Protocol) => {
  const of = p.sets.reduce((n, s) => n + s.of, 0);
  if (p.mode === 'log') return tr('Ghi lại kết luận');
  if (p.each !== undefined) return tr('Đạt từ {0}/{1} ở mỗi lượt', p.each, p.sets[0].of);
  if (p.need === undefined) return tr('{0} lượt, lấy mốc so sánh', of);
  return tr('Đạt từ {0}/{1}{2}', p.need, of, p.mode === 'shots' ? tr(' cú sai carry không quá {0}%', Math.round((p.tol ?? 0) * 100)) : p.unit ? ` ${p.unit}` : '');
};

// ---------------------------------------------------------------- Lộ trình

export type Track = 'newbie' | 'b100' | 'b90' | 'b80' | 'expert';
export const TRACKS: { key: Track; label: string; sub: string; target: number | null }[] = [
  { key: 'newbie', label: 'Newbie', get sub() { return tr('Golf cho người mới, 12 buổi nền tảng'); }, target: null },
  { key: 'b100', label: 'Break 100', get sub() { return tr('Giữ bóng trong cuộc, bớt hố vỡ'); }, target: 99 },
  { key: 'b90', label: 'Break 90', get sub() { return tr('Đều carry, chọn mục tiêu theo vùng lệch'); }, target: 89 },
  { key: 'b80', label: 'Break 80', get sub() { return tr('Tìm nhóm mất gậy và tập có đo lường'); }, target: 79 },
  { key: 'expert', label: 'Expert', get sub() { return tr('24 chuyên đề mở theo vấn đề của bạn'); }, target: null },
];
export const trackLabel = (k: string) => TRACKS.find((t) => t.key === k)?.label ?? k;

/** Cấp độ gợi ý theo handicap. Chưa có handicap thì không đoán */
export const trackByHandicap = (h: number | null): Track | null => (h === null ? null : h >= 25 ? 'b100' : h >= 15 ? 'b90' : h >= 5 ? 'b80' : 'expert');

/** Mốc 2 trong 3 vòng thật 18 hố gần nhất. Vòng mô phỏng và vòng 9 hố không tính */
export function breakTarget(rounds: RealRound[], target: number) {
  const last = rounds.filter((r) => r.holes === 18).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const hit = last.filter((r) => r.total <= target).length;
  return { last, hit, reached: hit >= 2 };
}
