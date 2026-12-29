import { apply, ENGINE, isOver, scoreOf, startState, type ContestConfig, type ContestState } from '../../../src/sim/contest.ts';

type Loaded = { config: ContestConfig; state: ContestState | null; version: number; status: string; repeat: unknown; seed: number };
/** Gọi một hàm của cơ sở dữ liệu bằng quyền máy chủ; lỗi thì ném ra mã lỗi */
export type Rpc = (name: 'play_load' | 'play_commit', args: Record<string, unknown>) => Promise<unknown>;

export class PlayError extends Error {}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Một yêu cầu của người chơi `user` (đã xác thực). Không có `command` thì chỉ xem lượt đang chơi tới đâu.
 * App chỉ gửi lựa chọn; vị trí bóng, số gậy và kết quả đều do hàm này tính.
 */
export async function play(user: string, body: { challenge?: unknown; id?: unknown; version?: unknown; command?: unknown }, rpc: Rpc) {
  const { challenge, id, version, command } = body;
  if (typeof challenge !== 'string' || !UUID.test(challenge)) throw new PlayError('BAD_INPUT');
  if (command && (typeof id !== 'string' || !UUID.test(id) || !Number.isInteger(version))) throw new PlayError('BAD_INPUT');
  const now = (await rpc('play_load', { p_user: user, p_challenge: challenge, p_command: command ? id : null })) as Loaded;
  const state = now.state ?? startState(now.config);
  const view = { config: now.config, state, version: now.version, status: now.status };
  // Lệnh này đã tính rồi (mất mạng lúc nhận trả lời, hoặc bấm hai lần): trả lại đúng kết quả cũ
  if (!command || now.repeat) return { ...view, output: now.repeat ?? null };
  if (now.config.engine !== ENGINE) throw new PlayError('COURSE_UNAVAILABLE');
  if (now.version !== version) throw new PlayError('STALE');

  const next = apply(now.config, state, command, now.seed);
  if (!next) throw new PlayError('BAD_INPUT');
  const over = isOver(now.config, next.state);
  const saved = (await rpc('play_commit', {
    p_user: user, p_challenge: challenge, p_command: id, p_version: version, p_input: command, p_output: next.outcome,
    p_state: next.state, p_score: scoreOf(next.state), p_result: over ? { holes: next.state.done } : null,
  })) as { output: unknown; state: ContestState; version: number; status: string };
  return { config: now.config, ...saved };
}
