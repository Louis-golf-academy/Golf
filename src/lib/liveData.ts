import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NewsFeed, ResultFeed, TournamentFeed, VideoFeed } from '../content/live';
import { unpack, type PackedResults, type ScoreFeed, type TourKey } from './golfStats';

/** Nơi GitHub Actions phát hành các file dữ liệu */
const BASE = process.env.EXPO_PUBLIC_DATA_URL ?? 'https://louis-golf-academy.github.io/Golf/data';
export const LIVE_KEY = 'golf-louis/live/v1';
const TIMEOUT_MS = 12000;

export type LiveData = { news: NewsFeed; tournaments: TournamentFeed; videos: VideoFeed; results: ResultFeed; scores: ScoreFeed };
/** Phần dữ liệu mà thông báo cần */
export type AlertData = Pick<LiveData, 'news' | 'tournaments'>;

async function load<T>(file: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    // Tham số thời gian để không nhận bản cũ từ cache của CDN
    const res = await fetch(`${BASE}/${file}?t=${Math.floor(Date.now() / 60000)}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Tải bản mới và lưu lại để đọc khi mất mạng. Phần nào lỗi thì bỏ trống và giữ bản đã lưu */
export async function fetchLive(): Promise<Partial<LiveData>> {
  const [news, tournaments, videos, results, scores] = await Promise.allSettled([
    load<NewsFeed>('news.json'),
    load<TournamentFeed>('tournaments.json'),
    load<VideoFeed>('videos.json'),
    load<ResultFeed>('results.json'),
    load<ScoreFeed>('scores.json'),
  ]);
  const fresh: Partial<LiveData> = {};
  if (news.status === 'fulfilled' && Array.isArray(news.value.items)) fresh.news = news.value;
  if (tournaments.status === 'fulfilled' && Array.isArray(tournaments.value.tournaments)) fresh.tournaments = tournaments.value;
  if (videos.status === 'fulfilled' && Array.isArray(videos.value.items)) fresh.videos = videos.value;
  if (results.status === 'fulfilled' && Array.isArray(results.value.results)) fresh.results = results.value;
  if (scores.status === 'fulfilled' && Array.isArray(scores.value.tours)) fresh.scores = scores.value;
  if (Object.keys(fresh).length) await AsyncStorage.setItem(LIVE_KEY, JSON.stringify({ ...(await readCache()), ...fresh })).catch(() => {});
  return fresh;
}

/** Kết quả đầy đủ của một tour, khá nặng nên chỉ tải khi mở trang kết quả */
export const fetchResults = async (tour: TourKey) => unpack(await load<PackedResults>(`results-${tour}.json`));

export async function readCache(): Promise<Partial<LiveData>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(LIVE_KEY)) ?? '{}');
  } catch {
    return {};
  }
}
