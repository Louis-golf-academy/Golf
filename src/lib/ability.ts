// Lục giác năng lực trong tab Tiến độ (test: npm run test:coach). Mỗi trục 0–100, null là chưa đo.
import { DRILLS, type Skill } from '../content/drills.ts';
import { totalsOf, type RoundResult } from '../sim/round.ts';
import { passedBy } from './coach.ts';
import type { ProgressState, Score } from './progressState.ts';
import { tr } from '../i18n/core.ts';

/** Phiên tập có mức đạt của giáo trình 5 cấp độ. `skill` theo danh mục của giáo trình */
export type Measured = { drill: string; skill: string; date: string; hit: number; of: number; ok: boolean };
export type AxisKey = 'driver' | 'approach' | 'short' | 'putt' | 'steady' | 'tactics';
export type Axis = { key: AxisKey; label: string; value: number | null };

const LAST = 3; // số lần ghi gần nhất của mỗi bài được tính vào điểm
const STEADY_LAST = 10; // số lượt tập gần nhất để tính Ổn định
export const STEADY_MIN = 5;
const HOLES = 9; // số hố gần nhất để tính Chiến thuật
const DAY = 86_400_000;
export const BEFORE_DAYS = 30;

const COURSE_SKILLS: Partial<Record<AxisKey, string[]>> = { driver: ['driver'], approach: ['approach', 'iron', 'wood'], short: ['short'], putt: ['putt'] };
const SKILL_AXES: { key: AxisKey; label: string; skills: Skill[] }[] = [
  { key: 'driver', label: 'Driver', skills: ['driver'] },
  { key: 'approach', label: 'Approach', skills: ['iron', 'wood'] },
  { key: 'short', label: 'Short game', skills: ['short'] },
  { key: 'putt', label: 'Putting', skills: ['putt'] },
];
export const axisDrills = (key: AxisKey) => {
  const skills = SKILL_AXES.find((a) => a.key === key)?.skills ?? [];
  return DRILLS.filter((d) => d.skill && skills.includes(d.skill));
};

const mean = (list: number[]) => (list.length ? Math.round(list.reduce((n, v) => n + v, 0) / list.length) : null);
const newest = <T extends { date: string }>(list: T[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/** Các hố 2D gần nhất dùng để tính Strategy IQ */
export const recentHoles = (rounds: Record<string, RoundResult>, limit = new Date().toISOString()) =>
  newest(Object.values(rounds).filter((r) => r.date <= limit)).flatMap((r) => r.holes).slice(0, HOLES);

/** Năng lực tính tới thời điểm `until` */
export function abilities(scores: ProgressState['scores'], rounds: Record<string, RoundResult>, until = new Date(), measured: Measured[] = []): Axis[] {
  const limit = until.toISOString();
  const logs = (id: string): Score[] => newest((scores[id] ?? []).filter((s) => s.date <= limit));

  const course = newest(measured.filter((m) => m.date <= limit));

  const skill = SKILL_AXES.map(({ key, label }) => {
    const perDrill = axisDrills(key).flatMap((d) => {
      const last = logs(d.id).slice(0, LAST);
      return last.length ? [(100 * last.reduce((n, s) => n + s.hit / s.of, 0)) / last.length] : [];
    });
    const mine = course.filter((m) => COURSE_SKILLS[key]?.includes(m.skill));
    const perCourse = [...new Set(mine.map((m) => m.drill))].map((id) => {
      const last = mine.filter((m) => m.drill === id).slice(0, LAST);
      return (100 * last.reduce((n, m) => n + m.hit / m.of, 0)) / last.length;
    });
    return { key, label, value: mean([...perDrill, ...perCourse]) };
  });

  const sessions = newest(DRILLS.filter((d) => d.skill).flatMap((d) => logs(d.id).map((s) => ({ date: s.date, ok: passedBy(d, s) }))).concat(course.map((m) => ({ date: m.date, ok: m.ok })))).slice(0, STEADY_LAST);
  const steady = sessions.length < STEADY_MIN ? null : mean(sessions.map((s) => (s.ok ? 100 : 0)));

  const holes = recentHoles(rounds, limit);
  const tactics = holes.length ? totalsOf(holes, () => 0).iq : null;

  return [...skill, { key: 'steady', label: tr('Ổn định'), value: steady }, { key: 'tactics', label: tr('Chiến thuật'), value: tactics }];
}

export const abilitiesBefore = (scores: ProgressState['scores'], rounds: Record<string, RoundResult>, now = new Date(), measured: Measured[] = []) => abilities(scores, rounds, new Date(now.getTime() - BEFORE_DAYS * DAY), measured);

/** Việc nên làm tiếp: đo trục kỹ năng còn trống, đủ cả thì tập trục thấp nhất */
export function nextAxis(axes: Axis[]): { axis: Axis; measured: boolean } {
  const skill = axes.filter((a) => axisDrills(a.key).length);
  const empty = skill.find((a) => a.value === null);
  if (empty) return { axis: empty, measured: false };
  return { axis: skill.reduce((a, b) => (b.value! < a.value! ? b : a)), measured: true };
}
