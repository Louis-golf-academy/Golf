// Hồ sơ golfer và cách chọn bài tập trong ngày (test: npm run test:coach).
import { DRILLS, drillOf, lessonChecks, lessonDrills, type Drill } from '../content/drills.ts';
import type { Level } from '../sim/types.ts';
import type { Track } from './practiceRules.ts';
import type { KpiStatus, ProgressState, Score } from './progressState.ts';
import { decimal, tr } from '../i18n/core.ts';

export type Focus = 'score' | 'steady' | 'distance' | 'short';
export type Profile = {
  /** Cấp độ học đang theo. `level` là trình độ của phần mô phỏng, không có mức Expert */
  track?: Track;
  /** Handicap lấy từ đâu; ước lượng thì ghi rõ khi hiện */
  source?: 'whs' | 'estimate';
  hand?: 'right' | 'left';
  /** Số phút tập mỗi buổi */
  minutes?: number;
} & { level: Level; handicap: number | null; goal: number | null; focus: Focus; /** Lúc sửa gần nhất, để gộp hai máy */ at: string };

export const FOCUSES: { key: Focus; label: string; note: string }[] = [
  { key: 'score', get label() { return tr('Giảm điểm số'); }, get note() { return tr('Bớt putt thừa và giữ bóng trong sân'); } },
  { key: 'steady', get label() { return tr('Ổn định cú đánh'); }, get note() { return tr('Gậy sắt và phát bóng đều tay hơn'); } },
  { key: 'distance', get label() { return tr('Tăng khoảng cách'); }, get note() { return tr('Driver, gỗ và hybrid'); } },
  { key: 'short', get label() { return tr('Cải thiện short game'); }, get note() { return tr('Chip, pitch và putting'); } },
];

/** Bài tập theo từng ưu tiên, bài đứng trước được gợi ý trước */
const BY_FOCUS: Record<Focus, string[]> = {
  score: ['putt-1m', 'tee', 'chip-10', 'distance', 'lag-putt', 'pitch-20'],
  steady: ['distance', 'iron-7', 'tee', 'short-iron', 'hybrid'],
  distance: ['driver-finish', 'tee', 'wood', 'hybrid', 'iron-7'],
  short: ['chip-10', 'pitch-20', 'putt-1m', 'lag-putt'],
};
/** Người mới đi theo thứ tự giáo trình, chưa tập theo ưu tiên */
const BEGINNER = ['setup', 'half-swing', 'towel', 'putt-1m', 'short-iron', 'chip-10'];

/** Bài nên tập để đạt từng mốc điểm */
export const GOALS: { key: Exclude<Level, 'beginner'>; label: string; note: string; drills: string[] }[] = [
  { key: 'b100', label: 'Break 100', get note() { return tr('Đưa bóng vào cuộc và bớt putt thừa.'); }, drills: ['tee', 'short-iron', 'chip-10', 'putt-1m', 'lag-putt'] },
  { key: 'b90', label: 'Break 90', get note() { return tr('Tiếp cận green đều hơn và cứu par quanh green.'); }, drills: ['distance', 'iron-7', 'pitch-20', 'lag-putt', 'tee'] },
  { key: 'b80', label: 'Break 80', get note() { return tr('Kiểm soát khoảng cách và chắc tay ở putt ngắn.'); }, drills: ['distance', 'pitch-20', 'putt-1m', 'hybrid', 'tee'] },
];

const pick = (ids: string[]) => ids.map((id) => drillOf(id)!);
export const goalDrills = (key: string) => pick(GOALS.find((g) => g.key === key)?.drills ?? []);

const sameDay = (iso: string, now: Date) => new Date(iso).toDateString() === now.toDateString();
export const passedBy = (d: Drill, s: Score) => s.hit >= d.target;

/** Bài hôm nay: chưa tập lần nào, rồi tới bài lần gần nhất chưa đạt, rồi tới bài lâu chưa tập. Bài đã tập hôm nay xếp cuối */
export function todayDrill(profile: Profile | null, scores: ProgressState['scores'], now = new Date(), /** Chỉ gợi ý bài người học mở được */ open: (id: string) => boolean = () => true): { drill: Drill; reason: string; doneToday: boolean } {
  const ids = !profile || profile.level === 'beginner' ? BEGINNER : BY_FOCUS[profile.focus];
  const usable = ids.filter(open);
  const ranked = pick(usable.length ? usable : ids).map((drill, order) => {
    const last = scores[drill.id]?.[0];
    const doneToday = !!last && sameDay(last.date, now);
    return { drill, order, last, doneToday, group: doneToday ? 3 : !last ? 0 : passedBy(drill, last) ? 2 : 1 };
  });
  ranked.sort((a, b) => a.group - b.group || (a.last?.date ?? '').localeCompare(b.last?.date ?? '') || a.order - b.order);
  const { drill, last, doneToday } = ranked[0];
  const reason = !last ? tr('Bạn chưa ghi kết quả bài này') : `${doneToday ? tr('Hôm nay') : tr('Lần trước')} ${last.hit}/${last.of}, ${passedBy(drill, last) ? tr('đã đạt') : tr('cần {0}/{1}', drill.target, drill.of)}`;
  return { drill, reason, doneToday };
}

type KpiData = Pick<ProgressState, 'kpi' | 'scores' | 'checks'>;

/** KPI của buổi đạt khi mọi bài đo từng đạt mức và mọi mục tự tích đã xong. Kết quả tự luyện cũng được tính */
export function kpiStatus(lesson: number, { kpi, scores, checks }: KpiData): KpiStatus {
  const drills = lessonDrills(lesson);
  const boxes = lessonChecks(lesson);
  // Lần đạt ghi bằng bản app cũ vẫn giữ
  if (kpi[lesson]?.status === 'passed') return 'passed';
  if (drills.length && drills.every((d) => scores[d.id]?.some((s) => passedBy(d, s))) && boxes.every((c) => checks[c.id])) return 'passed';
  return kpi[lesson]?.logs.length || drills.some((d) => scores[d.id]?.length) || boxes.some((c) => checks[c.id]) ? 'trying' : 'none';
}

/** Buổi nên mở tiếp: buổi đang học dở, học xong rồi thì buổi kế tiếp chưa xong. Chưa học buổi nào thì theo trình độ */
export function nextLesson(last: ProgressState['last'], lessonProgress: (id: number) => number, profile: Profile | null, today: Drill, count = 12): { lesson: number; page: number; started: boolean } {
  if (last && last.lesson <= count && lessonProgress(last.lesson) < 1) return { ...last, started: true };
  if (last) {
    const ids = Array.from({ length: count }, (_, i) => ((last.lesson + i) % count) + 1);
    return { lesson: ids.find((id) => lessonProgress(id) < 1) ?? last.lesson, page: 0, started: true };
  }
  return { lesson: !profile || profile.level === 'beginner' ? 1 : Math.min(today.lesson, count), page: 0, started: false };
}

/** Đọc số handicap người dùng gõ: null khi để trống, undefined khi không hợp lệ */
export function parseHandicap(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 54 ? Math.round(n * 10) / 10 : undefined;
}
export const hcpText = (n: number) => decimal(n);

export const practiceDrills = DRILLS.filter((d) => d.skill);
