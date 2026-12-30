import type { SavedVideo } from '../content/live/videos';
import type { Profile } from './coach.ts';
import { mergeRounds, type RoundResult } from '../sim/round.ts';

// Dữ liệu tiến độ và cách gộp hai bản (test: npm run test:auth).
export type Notes = { result: string; review: string };
export type KpiStatus = 'none' | 'trying' | 'passed';
export type KpiLog = { date: string; passed: boolean; note: string };

/** Một lần ghi kết quả bài tập: được `hit` trong `of` lần */
export type Score = { date: string; hit: number; of: number };

export type ProgressState = {
  done: Record<string, boolean>;
  notes: Record<number, Notes>;
  last?: { lesson: number; page: number };
  quiz: Record<number, { best: number; total: number; date: string; /** Lần làm đầu và lần gần nhất; kết quả cũ không có */ first?: number; last?: number }>;
  kpi: Record<number, { status: KpiStatus; logs: KpiLog[] }>; // ghi bằng bản app cũ; bản mới dùng scores và checks
  drills: Record<string, boolean>; // "lesson-index"
  watched: Record<string, boolean>; // url
  saved: Record<string, SavedVideo | null>; // mã video bản tin; null là đã bỏ lưu
  rounds: Record<string, RoundResult>; // kết quả chơi mô phỏng
  scores: Record<string, Score[]>; // kết quả theo mã bài tập, mới nhất trước
  checks: Record<string, boolean>; // mục KPI tự tích
  profile: Profile | null;
  marks: Record<string, Mark>; // tip và bài đã lưu, theo mã mục
  picks: Record<string, Pick>; // lựa chọn ở từng tình huống
  lastItem?: { id: string; page: number; at: string }; // bài giáo trình 5 cấp độ đang đọc
};
/** Lần bấm mới nhất thắng, nên bỏ lưu ở máy này không bị máy khác lưu lại */
export type Mark = { on: boolean; at: string };
export type Pick = { first: number; last: number; n: number; at: string };
export const emptyProgress: ProgressState = { done: {}, notes: {}, quiz: {}, kpi: {}, drills: {}, watched: {}, saved: {}, rounds: {}, scores: {}, checks: {}, profile: null, marks: {}, picks: {} };

const KEEP_SCORES = 50;
/** Gộp các lần ghi của một bài, bỏ trùng theo thời điểm */
export const mergeScores = (a: Score[], b: Score[]) =>
  [...new Map([...b, ...a].map((s) => [s.date, s])).values()].sort((x, y) => y.date.localeCompare(x.date)).slice(0, KEEP_SCORES);

const RANK: KpiStatus[] = ['none', 'trying', 'passed'];
const either = (a: Record<string, boolean>, b: Record<string, boolean>) => {
  const out = { ...b };
  for (const k in a) out[k] = a[k] || !!b[k];
  return out;
};

const newer = <T extends { at: string }>(a: Record<string, T>, b: Record<string, T>) => {
  const out = { ...b };
  for (const k in a) if (!b[k] || a[k].at >= b[k].at) out[k] = a[k];
  return out;
};

/** Gộp bản trên máy với bản trên tài khoản mà không làm mất kết quả nào; ghi chú ưu tiên bản trên máy */
export function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  const quiz = { ...remote.quiz };
  for (const k in local.quiz) if (!quiz[k] || local.quiz[k].best > quiz[k].best) quiz[k] = local.quiz[k];

  const notes = { ...remote.notes };
  for (const k in local.notes) notes[k] = { result: local.notes[k].result || notes[k]?.result || '', review: local.notes[k].review || notes[k]?.review || '' };

  const kpi = { ...remote.kpi };
  for (const k in local.kpi) {
    const a = local.kpi[k];
    const b = kpi[k] ?? { status: 'none' as KpiStatus, logs: [] };
    const logs = [...new Map([...b.logs, ...a.logs].map((l) => [l.date, l])).values()].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 30);
    kpi[k] = { status: RANK.indexOf(a.status) >= RANK.indexOf(b.status) ? a.status : b.status, logs };
  }
  const scores = { ...remote.scores };
  for (const k in local.scores) scores[k] = mergeScores(local.scores[k], scores[k] ?? []);
  const profile = (local.profile?.at ?? '') >= (remote.profile?.at ?? '') ? local.profile : remote.profile;
  const lastItem = (local.lastItem?.at ?? '') >= (remote.lastItem?.at ?? '') ? local.lastItem : remote.lastItem;
  return { marks: newer(local.marks, remote.marks), picks: newer(local.picks, remote.picks), lastItem, scores, checks: either(local.checks, remote.checks), profile, done: either(local.done, remote.done), drills: either(local.drills, remote.drills), watched: either(local.watched, remote.watched), saved: { ...remote.saved, ...local.saved }, rounds: mergeRounds(local.rounds, remote.rounds), quiz, notes, kpi, last: local.last ?? remote.last };
}
