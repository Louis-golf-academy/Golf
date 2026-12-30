// Danh mục giáo trình 5 cấp độ, đồng bộ phiên tập và gợi ý học tiếp, hàm thuần (test: npm run test:academy).
import { practiceResult, trackLabel, type Protocol, type Result, type SessionData, type Track } from './practiceRules.ts';
import type { Measured } from './ability.ts';
import type { Mark } from './progressState.ts';
import type { ThumbSim } from './simScene.ts';
import { plain } from './text.ts';

export type ItemType = 'session' | 'workshop' | 'mechanism' | 'expert' | 'diagnostic' | 'tip' | 'case' | 'drill';
export type Item = {
  id: string;
  v: number;
  type: ItemType;
  levels: Track[];
  skill: string;
  clubs: string[];
  title: string;
  summary: string;
  parent: string | null;
  rel: string[];
  locked: boolean;
  pages: number;
  protocol: Protocol | null;
  thumb?: ThumbSim | null;
  /** Chỉ có ở trang duyệt */
  live?: number | null;
  suggested?: string[];
};
export type Catalog = { admin: boolean; membersOnly: boolean; until: string | null; items: Item[] };
export type CaseOption = { v: 'good' | 'ok' | 'bad'; text: string; why: string };

export const SKILL_NAMES: { key: string; label: string }[] = [
  { key: 'setup', label: 'Setup và grip' },
  { key: 'swing', label: 'Swing' },
  { key: 'iron', label: 'Gậy sắt' },
  { key: 'wood', label: 'Gỗ và hybrid' },
  { key: 'driver', label: 'Driver' },
  { key: 'approach', label: 'Approach và wedge' },
  { key: 'short', label: 'Short game' },
  { key: 'putt', label: 'Putting' },
  { key: 'tactics', label: 'Chiến thuật và luật' },
  { key: 'data', label: 'Dữ liệu và cách tập' },
];
export const skillLabel = (k: string) => SKILL_NAMES.find((s) => s.key === k)?.label ?? k;
/** Buổi Newbie dùng để lấy ảnh cho từng kỹ năng */
export const SKILL_LESSON: Record<string, number> = { setup: 2, swing: 3, iron: 6, wood: 8, driver: 9, approach: 5, short: 10, putt: 11, tactics: 12, data: 1 };

export const TYPE_NAMES: Record<ItemType, string> = {
  session: 'Bài học',
  workshop: 'Xưởng thực hành',
  mechanism: 'Chuyên luận',
  expert: 'Chuyên đề Expert',
  diagnostic: 'Sửa lỗi',
  tip: 'Tip',
  case: 'Tình huống',
  drill: 'Bài tập',
};
/** Mã ngắn để người dùng nhắc lại với HLV, ví dụ "Buổi 3" thay cho B90-03 */
export const itemLabel = (i: Pick<Item, 'id' | 'type' | 'levels'>) => {
  const n = Number(/(\d+)$/.exec(i.id)?.[1] ?? 0);
  if (i.type === 'session') return `${trackLabel(i.levels[0])} · Buổi ${n}`;
  if (i.type === 'drill') return `${trackLabel(i.levels[0])} · Bài tập`;
  if (i.type === 'workshop') return `${trackLabel(i.levels[0])} · Xưởng buổi ${n}`;
  return `${TYPE_NAMES[i.type]} ${n}`;
};

export type Filter = { types: ItemType[] | null; level: string; skill: string; q: string; saved: boolean };
/** Mọi từ gõ vào phải có trong tên, tóm tắt hoặc mã; `full` là các mục máy chủ tìm thấy trong toàn văn */
export function filterItems(items: Item[], f: Filter, marks: Record<string, Mark>, full: ReadonlySet<string> = new Set()) {
  const words = plain(f.q).split(/\s+/).filter(Boolean);
  return items.filter((i) => {
    if (f.types && !f.types.includes(i.type)) return false;
    if (f.level !== 'all' && !i.levels.includes(f.level as Track)) return false;
    if (f.skill !== 'all' && i.skill !== f.skill) return false;
    if (f.saved && !marks[i.id]?.on) return false;
    if (!words.length || full.has(i.id)) return true;
    const text = plain(`${i.id} ${i.title} ${i.summary} ${i.clubs.join(' ')}`);
    return words.every((w) => text.includes(w));
  });
}

export const itemKey = (id: string, page: number) => `${id}:${page}`;
export const itemProgress = (i: Pick<Item, 'id' | 'pages'>, done: Record<string, boolean>) => (i.pages ? Array.from({ length: i.pages }, (_, p) => done[itemKey(i.id, p)]).filter(Boolean).length / i.pages : 0);
export const drillsFor = (items: Item[], id: string) => items.filter((i) => i.type === 'drill' && (i.parent === id || i.rel.includes(id)));

// ---------------------------------------------------------------- Phiên tập

export type Session = {
  id: string;
  drill: string;
  v: number;
  title: string;
  skill: string;
  protocol: Protocol;
  status: 'in_progress' | 'completed' | 'abandoned';
  data: SessionData;
  result: Result | null;
  /** Bản máy chủ đang giữ mà máy này biết. 0 là chưa gửi lần nào */
  rev: number;
  started: string;
  updated: string;
  finished: string | null;
  /** Có thay đổi chưa gửi lên tài khoản */
  pending?: boolean;
  /** Máy chủ từ chối, thử lại cũng không qua */
  error?: string;
  /** Tách ra vì máy khác đã ghi tiếp phiên gốc */
  split?: boolean;
};
export type Sessions = Record<string, Session>;

export const newSession = (id: string, d: Pick<Item, 'id' | 'v' | 'title' | 'skill'> & { protocol: Protocol }, unit: 'm' | 'yd', now = new Date().toISOString()): Session => ({
  id,
  drill: d.id,
  v: d.v,
  title: d.title,
  skill: d.skill,
  protocol: d.protocol,
  status: 'in_progress',
  data: d.protocol.mode === 'shots' || d.protocol.mode === 'measure' ? { unit } : {},
  result: null,
  rev: 0,
  started: now,
  updated: now,
  finished: null,
  pending: true,
});
/** Sửa trên máy trước, gửi sau */
export const editSession = (s: Session, data: SessionData, status: Session['status'] = 'in_progress', now = new Date().toISOString()): Session => ({
  ...s,
  data,
  status,
  result: status === 'completed' ? practiceResult(s.protocol, data) : null,
  updated: now,
  finished: status === 'in_progress' ? null : now,
  pending: true,
  error: undefined,
});

/** Áp trả lời của máy chủ cho bản `sent`. Không trả lời nào được làm mất dữ liệu trên máy */
export function applyReply(all: Sessions, sent: Session, reply: { ok: Session } | { code: string }, newId: () => string): Sessions {
  const now = all[sent.id];
  if (!now) return all; // đã xóa trong lúc chờ
  if ('ok' in reply) {
    // Người dùng ghi tiếp trong lúc đang gửi: giữ bản mới, chỉ nhận số bản
    if (now !== sent) return { ...all, [sent.id]: { ...now, rev: reply.ok.rev } };
    if (sent.status === 'abandoned') return Object.fromEntries(Object.entries(all).filter(([k]) => k !== sent.id));
    return { ...all, [sent.id]: { ...reply.ok, split: sent.split } };
  }
  if (reply.code === 'CONFLICT') {
    const id = newId();
    return { ...Object.fromEntries(Object.entries(all).filter(([k]) => k !== sent.id)), [id]: { ...now, id, rev: 0, pending: true, split: true } };
  }
  if (['NETWORK', 'OFF', 'SIGN_IN'].includes(reply.code)) return all;
  return { ...all, [sent.id]: { ...now, error: reply.code } };
}
/** Lấy danh sách trên tài khoản, giữ các phiên máy này chưa gửi */
export function mergeSessions(local: Sessions, remote: Session[]): Sessions {
  const out: Sessions = Object.fromEntries(remote.map((s) => [s.id, s]));
  for (const s of Object.values(local)) if (s.pending) out[s.id] = s;
  return out;
}
export const byNewest = (all: Sessions) => Object.values(all).filter((s) => s.status !== 'abandoned').sort((a, b) => b.started.localeCompare(a.started));

/** Chỉ phiên đủ số lượt và có mức đạt mới tính vào hồ sơ năng lực */
export const measuredOf = (all: Sessions): Measured[] =>
  byNewest(all).flatMap((s) => (s.result?.hit !== undefined && s.result.n && (s.result.verdict === 'pass' || s.result.verdict === 'fail') ? [{ drill: s.drill, skill: s.skill, date: s.finished ?? s.started, hit: s.result.hit, of: s.result.n, ok: s.result.verdict === 'pass' }] : []));

// ---------------------------------------------------------------- Gợi ý

export type Step = { key: string; kind: 'session' | 'exercise' | 'study'; id: string; page?: number; title: string; reason: string };
/** Tối đa ba việc, mỗi việc kèm lý do. Không có dữ liệu thì nói đúng là chưa có */
export function nextSteps(items: Item[], track: Track, done: Record<string, boolean>, sessions: Sessions, last?: { id: string; page: number }): Step[] {
  const out: Step[] = [];
  const list = byNewest(sessions);
  const open = list.find((s) => s.status === 'in_progress');
  if (open) out.push({ key: 'open', kind: 'session', id: open.id, title: open.title, reason: 'Phiên này đang ghi dở' });
  const byId = new Map(items.map((i) => [i.id, i]));
  const reading = last && byId.get(last.id);
  if (reading && !reading.locked && itemProgress(reading, done) < 1) out.push({ key: 'reading', kind: 'study', id: reading.id, page: last.page, title: reading.title, reason: `Bạn đang đọc dở, đã xong ${Math.round(itemProgress(reading, done) * 100)}%` });
  const lesson = items.find((i) => (i.type === 'session' || i.type === 'expert') && i.levels[0] === track && !i.locked && i !== reading && itemProgress(i, done) < 1);
  // Lần gần nhất của từng bài: chưa đạt thì nên tập lại
  const latest = [...new Map([...list].reverse().filter((s) => s.status === 'completed').map((s) => [s.drill, s])).values()];
  const failed = latest.find((s) => s.result?.verdict === 'fail' && byId.has(s.drill));
  if (failed) out.push({ key: 'failed', kind: 'exercise', id: failed.drill, title: failed.title, reason: `Lần trước được ${failed.result!.hit}/${failed.result!.n}, chưa đạt mức của bài` });
  if (lesson) out.push({ key: 'lesson', kind: 'study', id: lesson.id, title: lesson.title, reason: `Bài chưa học kế tiếp của ${trackLabel(track)}` });
  const drill = items.find((i) => i.type === 'drill' && i.levels[0] === track && !i.locked && !latest.some((s) => s.drill === i.id) && i.protocol?.mode !== 'log' && open?.drill !== i.id);
  if (drill) out.push({ key: 'drill', kind: 'exercise', id: drill.id, title: drill.title, reason: `Chưa có kết quả nào cho bài này ở cấp độ ${trackLabel(track)}` });
  return out.slice(0, 3);
}
