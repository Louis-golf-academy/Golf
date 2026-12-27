// Bảng điểm và thành tích theo mùa. File results-<tour>.json do scripts/news/scores.mjs tạo (test: npm run test:news).
import type { Result, ResultFeed, TourName } from '../content/live';

export type TourKey = 'pga' | 'eur' | 'lpga';
export type Row = { id: string; name: string; country: string; team: boolean; pos: number | null; tied: boolean; score: number; rounds: number[] };
export type GolfEvent = { id: string; name: string; start: string; end: string; season: number; state: 'pre' | 'in' | 'post' | 'canceled'; rows: Row[] };
export type CalendarEntry = { id: string; name: string; start: string; end: string };
export type TourSummary = { key: TourKey; name: string; current: GolfEvent | null; upcoming: CalendarEntry[] };
export type ScoreFeed = { generatedAt: string | null; tours: TourSummary[] };

type PackedRow = [id: string, pos: number | null, tied: 0 | 1, score: number, rounds: number[]];
export type PackedResults = {
  calendar: CalendarEntry[];
  players: Record<string, [name: string, country: string, team: 0 | 1]>;
  events: (Omit<GolfEvent, 'rows'> & { rows: PackedRow[] })[];
};
export type Results = { calendar: CalendarEntry[]; events: GolfEvent[] };
export type SeasonPlayer = { id: string; name: string; country: string; events: number; wins: number; top10: number; cuts: number; best: number | null };

export function unpack({ calendar, players, events }: PackedResults): Results {
  return {
    calendar,
    events: events.map((e) => ({
      ...e,
      rows: e.rows.map(([id, pos, tied, score, rounds]) => ({ id, name: players[id][0], country: players[id][1], team: !!players[id][2], pos, tied: !!tied, score, rounds })),
    })),
  };
}

export const seasonsOf = (events: GolfEvent[]) => [...new Set(events.map((e) => e.season))].sort((a, b) => b - a);

/** Thống kê từng golfer trong một mùa; không tính giải đồng đội và vòng loại lấy thẻ (Q-School) */
export function seasonStats(events: GolfEvent[], season: number): SeasonPlayer[] {
  const players = new Map<string, SeasonPlayer>();
  for (const e of events) {
    if (e.season !== season || e.state !== 'post' || /q-school/i.test(e.name)) continue;
    for (const r of e.rows) {
      if (r.team) continue;
      const p = players.get(r.id) ?? { id: r.id, name: r.name, country: r.country, events: 0, wins: 0, top10: 0, cuts: 0, best: null };
      p.events++;
      if (r.pos) {
        p.cuts++;
        if (r.pos === 1) p.wins++;
        if (r.pos <= 10) p.top10++;
        p.best = Math.min(p.best ?? r.pos, r.pos);
      }
      players.set(r.id, p);
    }
  }
  return [...players.values()].sort((a, b) => b.wins - a.wins || b.top10 - a.top10 || b.cuts - a.cuts || a.events - b.events || a.name.localeCompare(b.name));
}

/** Mọi giải một golfer đã dự trong mùa, mới nhất trước */
export const playerResults = (events: GolfEvent[], id: string, season: number) =>
  events.filter((e) => e.season === season).flatMap((event) => event.rows.filter((r) => r.id === id).map((row) => ({ event, row })));

export const parText = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : String(n));
/** Đồng hạng ghi T như bảng điểm quốc tế; không qua cắt loại hoặc bỏ cuộc ghi gạch ngang */
export const posText = (r: Row) => (r.pos ? `${r.tied ? 'T' : ''}${r.pos}` : '–');

/** "9–12/4/2026" theo ngày thi đấu; giờ trong dữ liệu là nửa đêm ở Mỹ nên lấy ngày UTC */
export function eventDates(e: { start: string; end: string }) {
  const [y, m, d] = e.start.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = e.end.slice(0, 10).split('-').map(Number);
  if (y === ey && m === em) return d === ed ? `${d}/${m}/${y}` : `${d}–${ed}/${m}/${y}`;
  return `${d}/${m}–${ed}/${em}/${ey}`;
}

const NAMES: Record<TourKey, TourName> = { pga: 'PGA Tour', eur: 'DP World Tour', lpga: 'LPGA' };
const ROWS = 10;
const DAY = 86400000;

export type BoardResult = Result & { live?: boolean };

/** Giải đang đấu hoặc vừa xong của từng tour. Giải nào báo chí đã có kết quả chung cuộc thì dùng bản đó vì có thêm sân và ghi chú */
export function boardResults({ results }: ResultFeed, { tours }: ScoreFeed): BoardResult[] {
  const out: BoardResult[] = [...results];
  for (const { key, current } of tours) {
    if (!current?.rows.length) continue;
    const start = Date.parse(current.start.slice(0, 10));
    const end = Date.parse(current.end.slice(0, 10));
    const sameWeek = (r: Result) => r.tour === NAMES[key] && Date.parse(r.end) >= start && Date.parse(r.end) <= end + DAY;
    if (out.some(sameWeek)) continue;
    const live = current.state === 'in';
    out.push({
      id: current.id,
      tour: NAMES[key],
      event: current.name,
      start: current.start.slice(0, 10),
      end: current.end.slice(0, 10),
      live,
      rows: current.rows.slice(0, ROWS).map((r) => ({
        pos: posText(r),
        name: r.name,
        score: parText(r.score),
        // Đang đấu thì vòng dở dang làm tổng gậy sai lệch
        ...(live ? {} : { total: r.rounds.reduce((a, b) => a + b, 0) }),
      })),
      source: 'ESPN',
      url: `https://www.espn.com/golf/leaderboard?tournamentId=${current.id}`,
    });
  }
  return out.sort((a, b) => Number(!!b.live) - Number(!!a.live) || b.end.localeCompare(a.end));
}
