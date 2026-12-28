import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { seedNews, seedResults, seedTournaments, seedVideos, type NewsFeed, type ResultFeed, type TournamentFeed, type VideoFeed } from '../content/live';
import { onLiveData } from './alerts';
import type { ScoreFeed } from './golfStats';
import { fetchLive, readCache, type LiveData } from './liveData';

const STALE_MS = 15 * 60 * 1000;
const CHECK_MS = 60 * 1000;

type Ctx = LiveData & { loading: boolean; failed: boolean; refresh: () => Promise<void> };
const LiveContext = createContext<Ctx | null>(null);

/** Chọn bản mới hơn, để dữ liệu cache cũ không đè lên bản kèm theo app vừa cập nhật */
const newerNews = (a: NewsFeed, b?: NewsFeed) => (b && Array.isArray(b.items) && b.items.length > 0 && b.generatedAt >= a.generatedAt ? b : a);
const newerTournaments = (a: TournamentFeed, b?: TournamentFeed) => (b && Array.isArray(b.tournaments) && b.updatedAt >= a.updatedAt ? b : a);
const newerVideos = (a: VideoFeed, b?: VideoFeed) => (b && Array.isArray(b.items) && b.items.length > 0 && b.generatedAt >= a.generatedAt ? b : a);
const newerResults = (a: ResultFeed, b?: ResultFeed) => (b && Array.isArray(b.results) && b.updatedAt >= a.updatedAt ? b : a);
const newerScores = (a: ScoreFeed, b?: ScoreFeed) => (b && Array.isArray(b.tours) && (b.generatedAt ?? '') >= (a.generatedAt ?? '') ? b : a);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LiveData>({ news: seedNews, tournaments: seedTournaments, videos: seedVideos, results: seedResults, scores: { generatedAt: null, tours: [] } });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const lastTry = useRef(0);

  const merge = useCallback((d: Partial<LiveData>) => {
    setData((s) => ({
      news: newerNews(s.news, d.news),
      tournaments: newerTournaments(s.tournaments, d.tournaments),
      videos: newerVideos(s.videos, d.videos),
      results: newerResults(s.results, d.results),
      scores: newerScores(s.scores, d.scores),
    }));
  }, []);

  const refresh = useCallback(async () => {
    lastTry.current = Date.now();
    setLoading(true);
    const fresh = await fetchLive();
    merge(fresh);
    setFailed(!fresh.news);
    setLoading(false);
  }, [merge]);

  useEffect(() => {
    readCache().then(merge).finally(refresh);
    const check = () => {
      if (AppState.currentState === 'active' && Date.now() - lastTry.current > STALE_MS) refresh();
    };
    const sub = AppState.addEventListener('change', check);
    // App để mở trên màn hình cũng phải tự có bản mới
    const timer = setInterval(check, CHECK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [merge, refresh]);

  // Tin đã hiện trong app thì không báo lại; ngày giải đổi thì đặt lại lời nhắc
  useEffect(() => {
    onLiveData(data);
  }, [data]);

  const value = useMemo(() => ({ ...data, loading, failed, refresh }), [data, loading, failed, refresh]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive() {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('useLive must be used inside LiveProvider');
  return ctx;
}
