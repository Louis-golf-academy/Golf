import newsSeed from './news-seed.json';
import resultSeed from './results.json';
import tournamentSeed from './tournaments.json';
import type { VideoFeed } from './videos';
import { dateOf, lang, monthName, tr, type Country } from '../../i18n/core.ts';

export * from './remix';
export * from './videos';

export type Region = 'vn' | 'intl';
export type NewsItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  region: Region;
  lang: 'vi' | 'en';
  publishedAt: string | null;
  image?: string;
};
const US_SOURCES = new Set(['ESPN', 'CBS Sports']);
export const isLocalNews = (i: Pick<NewsItem, 'region' | 'source'>, country: Country) => (country === 'VN' ? i.region === 'vn' : US_SOURCES.has(i.source));

/** Tiêu đề giữ nguyên ngôn ngữ của nguồn, nên báo trước khi khác ngôn ngữ app */
export const foreignLabel = (of: 'vi' | 'en') => (of === lang() ? '' : of === 'en' ? tr('Tiếng Anh') : tr('Tiếng Việt'));

export type NewsFeed = { generatedAt: string; items: NewsItem[] };

/** Có ngày chính thức thì dùng start/end (YYYY-MM-DD), chưa có thì chỉ dùng month (YYYY-MM) */
export type Tournament = {
  id: string;
  name: string;
  tour: string;
  region: Region;
  start?: string;
  end?: string;
  month?: string;
  venue?: string;
  prize?: string;
  note?: string;
};
export type TournamentFeed = { updatedAt: string; tournaments: Tournament[] };

/** Kết quả lấy từ báo chí, luôn kèm nguồn. Tổng gậy bỏ trống khi báo không nêu */
export type TourName = 'PGA Tour' | 'DP World Tour' | 'LPGA' | 'VGA';
export type Result = {
  id: string;
  tour: TourName;
  event: string;
  venue?: string;
  start?: string;
  end: string;
  note?: string;
  rows: { pos: string; name: string; score: string; total?: number }[];
  source: string;
  url: string;
};
export type Standing = { id: string; tour: TourName; title: string; asOf: string; rows: { name: string; points: number }[]; source: string; url: string };
export type ResultFeed = { updatedAt: string; results: Result[]; standings: Standing[] };

/** Bản lưu sẵn trong app, dùng khi chưa từng có mạng */
export const seedNews = newsSeed as NewsFeed;
export const seedTournaments = tournamentSeed as TournamentFeed;
export const seedResults = resultSeed as ResultFeed;
/** Không lưu sẵn video: YouTube không cho giữ dữ liệu quá 30 ngày */
export const seedVideos: VideoFeed = { generatedAt: new Date(0).toISOString(), featured: null, items: [] };

const localDate = (s: string, dayOffset = 0) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d + dayOffset);
};

/** Khoảng thời gian [from, to) theo giờ máy */
export function tournamentRange(t: Tournament) {
  if (t.start) return { from: localDate(t.start), to: localDate(t.end ?? t.start, 1) };
  const [y, m] = (t.month ?? '').split('-').map(Number);
  return { from: new Date(y, m - 1, 1), to: new Date(y, m, 1) };
}

export function tournamentStatus(t: Tournament, now = new Date()): 'live' | 'upcoming' | 'past' {
  const { from, to } = tournamentRange(t);
  if (now >= to) return 'past';
  return t.start && now >= from ? 'live' : 'upcoming';
}

export function tournamentDate(t: Pick<Tournament, 'start' | 'end' | 'month'>) {
  if (!t.start) {
    const [y, m] = (t.month ?? '').split('-');
    return lang() === 'en' ? `${monthName(Number(m))} ${y}` : tr('Tháng {0}/{1}', Number(m), y);
  }
  const [y, m, d] = t.start.split('-').map(Number);
  const [, em, ed] = (t.end ?? t.start).split('-').map(Number);
  if (lang() === 'en') {
    const from = `${monthName(m)} ${d}`;
    return m === em ? (d === ed ? `${from}, ${y}` : `${from}–${ed}, ${y}`) : `${from} – ${monthName(em)} ${ed}, ${y}`;
  }
  if (m === em) return d === ed ? `${d}/${m}/${y}` : `${d}–${ed}/${m}/${y}`;
  return `${d}/${m}–${ed}/${em}/${y}`;
}

const TOUR_ORDER = ['VGA Tour', 'VGA Development Tour', 'VGA Junior Tour'];

/** Sắp theo thời gian; trong cùng tháng, giải đã có ngày đứng trước, rồi đến cấp độ giải */
export const byDate = (a: Tournament, b: Tournament) =>
  (a.start ?? `${a.month}-99`).localeCompare(b.start ?? `${b.month}-99`) || TOUR_ORDER.indexOf(a.tour) - TOUR_ORDER.indexOf(b.tour);

export function timeAgo(iso: string, now = Date.now()) {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (min < 1) return tr('Vừa xong');
  if (min < 60) return tr('{0} phút trước', min);
  if (min < 1440) return tr('{0} giờ trước', Math.floor(min / 60));
  if (min < 10080) return tr('{0} ngày trước', Math.floor(min / 1440));
  return dateOf(new Date(iso));
}
