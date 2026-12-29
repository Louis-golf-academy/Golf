import { defaultBag, playable } from './bag.ts';
import { SIM } from './config.ts';
import { drawLuck, hit, kindsAt, reliefs, seeded, type Relief, type Result, type World } from './engine.ts';
import { NINE } from './holes.ts';
import type { Ball, Choice, Hole, Pt, Wind } from './types.ts';

/**
 * Luật một lượt thi đấu 2D. Máy chủ (supabase/functions/play) tính bằng file này; app dùng lại để vẽ bản đồ
 * và diễn lại đường bóng. Mọi người chơi cùng túi gậy chuẩn, cùng gió, và cùng vận may ở mỗi cú.
 *
 * Đổi luật chơi hoặc dữ liệu sân (engine.ts, config.ts, longbien.ts) thì tăng số này và `engine` trong
 * supabase/social.sql, rồi đăng lại hàm play: trận đang dở sẽ báo không chơi tiếp được thay vì tính sai.
 */
export const ENGINE = 1;
export const CONTEST_LEVEL = 'b90';
export const CONTEST_BAG = defaultBag(CONTEST_LEVEL);
/** Ba hố liền nhau để chọn */
export const TRIPLES = [0, 3, 6].map((i) => NINE.slice(i, i + 3).map((h) => h.id));

export type ContestConfig = { holes: string[]; tee: number; engine: number; bar: boolean; winds: Wind[] };
/** `pickup`: đã chạm giới hạn 2 × par nên nhặt bóng */
export type ContestHole = { hole: string; strokes: number; putts: number; penalties: number; pickup: boolean };
export type ContestState = {
  ball: Ball;
  strokes: number;
  putts: number;
  penalties: number;
  /** Số cú đã đánh ở hố này, cũng là số thứ tự của hạt giống */
  shots: number;
  relief: Relief[] | null;
  trail: { from: Pt; to: Pt }[];
  done: ContestHole[];
};
export type Command = { type: 'shot'; choice: Choice; release: number } | { type: 'drop'; relief: Relief['id'] };
export type Outcome = { type: 'shot'; from: Ball; choice: Choice; release: number; result: Result; hole: ContestHole | null } | { type: 'drop' };

export const capOf = (hole: Hole) => hole.par * 2;
export const contestHole = (c: ContestConfig, index: number) => NINE.find((h) => h.id === c.holes[index])!;
export const contestWorld = (c: ContestConfig, index: number): World => ({ hole: contestHole(c, index), bag: CONTEST_BAG, level: CONTEST_LEVEL, wind: c.winds[index] });

const fresh = (c: ContestConfig, done: ContestHole[]): ContestState => ({
  ball: { ...contestHole(c, Math.min(done.length, c.holes.length - 1)).tees[c.tee].at, surface: 'tee' },
  strokes: 0, putts: 0, penalties: 0, shots: 0, relief: null, trail: [], done,
});
export const startState = (c: ContestConfig) => fresh(c, []);
export const isOver = (c: ContestConfig, s: ContestState) => s.done.length >= c.holes.length;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Chỉ nhận lựa chọn mà màn hình cho phép; trả về null khi lệnh sai hoặc bị sửa */
function cleanChoice(hole: Hole, ball: Ball, raw: unknown): Choice | null {
  const c = raw as Choice | null;
  if (!c || !kindsAt(hole, ball).includes(c.kind) || !num(c.aim) || Math.abs(c.aim) > 1e4 || !num(c.power)) return null;
  if (c.kind === 'full') return playable(CONTEST_BAG).some((b) => b.id === c.club) ? { kind: 'full', club: c.club, power: 1, aim: c.aim } : null;
  if (c.power <= 0 || c.power > 1) return null;
  return { kind: c.kind, club: { putt: 'PT', pitch: 'SW', chip: 'PW' }[c.kind], power: c.power, aim: c.aim };
}

/** Tính một lệnh. Cùng đầu vào luôn ra cùng kết quả; null là lệnh không hợp lệ */
export function apply(c: ContestConfig, s: ContestState, raw: unknown, seed: number): { state: ContestState; outcome: Outcome } | null {
  const cmd = raw as Command | null;
  if (!cmd || isOver(c, s)) return null;
  const world = contestWorld(c, s.done.length);
  const { hole } = world;

  if (cmd.type === 'drop') {
    const r = s.relief?.find((x) => x.id === cmd.relief);
    return r ? { state: { ...s, ball: r.ball, relief: null, strokes: s.strokes + 1, penalties: s.penalties + 1 }, outcome: { type: 'drop' } } : null;
  }
  if (cmd.type !== 'shot' || s.relief) return null;
  const choice = cleanChoice(hole, s.ball, cmd.choice);
  if (!choice || (c.bar && !(num(cmd.release) && cmd.release >= SIM.bar.ignore && cmd.release <= 1))) return null;
  const release = c.bar ? cmd.release : SIM.bar.target;

  const result = hit(world, s.ball, choice, drawLuck(seeded(seed)), true, release);
  const penalty = result.end.surface === 'water' || result.end.surface === 'ob';
  const strokes = s.strokes + 1;
  const putts = s.putts + (choice.kind === 'putt' ? 1 : 0);
  // Cú vào nước hoặc OB chắc chắn mất thêm một gậy, nên tính luôn khi xét giới hạn
  const pickup = !result.holed && strokes + (penalty ? 1 : 0) >= capOf(hole);
  const hole_ = result.holed || pickup
    ? { hole: hole.id, strokes: pickup ? capOf(hole) : strokes, putts, penalties: s.penalties + (pickup && penalty ? 1 : 0), pickup }
    : null;
  const outcome: Outcome = { type: 'shot', from: s.ball, choice, release, result, hole: hole_ };
  if (hole_) return { state: fresh(c, [...s.done, hole_]), outcome };
  return {
    state: { ...s, strokes, putts, shots: s.shots + 1, ball: penalty ? s.ball : result.end, relief: penalty ? reliefs(hole, s.ball, result) : null, trail: [...s.trail, { from: { x: s.ball.x, y: s.ball.y }, to: { x: result.end.x, y: result.end.y } }] },
    outcome,
  };
}

export const scoreOf = (s: ContestState) => s.done.reduce((n, h) => n + h.strokes, 0);
