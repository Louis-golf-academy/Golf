import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { seedNews, seedResults, seedTournaments, seedVideos, type NewsFeed, type ResultFeed, type TournamentFeed, type Turn, type VideoFeed } from '../content/live';
import { useLang } from '../i18n/useLang';
import { onLiveData } from './alerts';
import type { ScoreFeed } from './golfStats';
import { fetchLive, nextTurn, readCache, type LiveData } from './liveData';
import { useProgress } from './progress';

const STALE_MS = 15 * 60 * 1000;
const CHECK_MS = 60 * 1000;

type Ctx = LiveData & {
  loading: boolean;
  failed: boolean;
  /** Lượt xem hiện tại, quyết định cách sắp xếp video nổi bật, tin tức và highlights */
  turn: Turn;
  /** Tải bản mới và sang lượt xem mới */
  refresh: () => Promise<void>;
};
const LiveContext = createContext<Ctx | null>(null);

/** Chọn bản mới hơn, để dữ liệu cache cũ không đè lên bản kèm theo app vừa cập nhật */
const newerNews = (a: NewsFeed, b?: NewsFeed) => (b && Array.isArray(b.items) && b.items.length > 0 && b.generatedAt >= a.generatedAt ? b : a);
const newerTournaments = (a: TournamentFeed, b?: TournamentFeed) => (b && Array.isArray(b.tournaments) && b.updatedAt >= a.updatedAt ? b : a);
const newerVideos = (a: VideoFeed, b?: VideoFeed) => (b && Array.isArray(b.items) && b.items.length > 0 && b.generatedAt >= a.generatedAt ? b : a);
const newerResults = (a: ResultFeed, b?: ResultFeed) => (b && Array.isArray(b.results) && b.updatedAt >= a.updatedAt ? b : a);
const newerScores = (a: ScoreFeed, b?: ScoreFeed) => (b && Array.isArray(b.tours) && (b.generatedAt ?? '') >= (a.generatedAt ?? '') ? b : a);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LiveData>({ news: seedNews, tournaments: seedTournaments, videos: seedVideos, results: seedResults, scores: { generatedAt: null, tours: [] } });
  const lang = useLang();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const lastTry = useRef(0);
  const { ready, watched } = useProgress();
  const seen = useRef(watched);
  const [turn, setTurn] = useState<Turn>({ seed: 0, n: 0, at: 0, seen: {} });

  useEffect(() => {
    seen.current = watched;
  }, [watched]);
  // Tiến độ đọc xong sau khi mở app thì mới biết video nào đã xem
  useEffect(() => {
    if (ready) setTurn((t) => ({ ...t, seen: seen.current }));
  }, [ready]);

  const merge = useCallback((d: Partial<LiveData>) => {
    setData((s) => ({
      news: newerNews(s.news, d.news),
      tournaments: newerTournaments(s.tournaments, d.tournaments),
      videos: newerVideos(s.videos, d.videos),
      results: newerResults(s.results, d.results),
      scores: newerScores(s.scores, d.scores),
    }));
  }, []);

  /** open: lần tải đầu của phiên; next: sang lượt mới; quiet: tự cập nhật khi đang xem, không xáo thứ tự */
  const load = useCallback(async (mode: 'open' | 'next' | 'quiet') => {
    lastTry.current = Date.now();
    setLoading(true);
    const [fresh, next] = await Promise.all([fetchLive(), mode === 'next' ? nextTurn() : null]);
    merge(fresh);
    const at = fresh.videos ? Date.parse(fresh.videos.generatedAt) : 0;
    if (mode !== 'quiet') setTurn((t) => ({ ...t, ...next, at: at || t.at, seen: seen.current }));
    setFailed(!fresh.news);
    setLoading(false);
  }, [merge]);
  const refresh = useCallback(() => load('next'), [load]);

  useEffect(() => {
    Promise.all([readCache(), nextTurn()])
      .then(([cache, next]) => {
        merge(cache);
        setTurn((t) => ({ ...t, ...next, at: cache.videos ? Date.parse(cache.videos.generatedAt) : t.at }));
      })
      .finally(() => load('open'));
    const check = (mode: 'next' | 'quiet') => {
      if (AppState.currentState === 'active' && Date.now() - lastTry.current > STALE_MS) load(mode);
    };
    const sub = AppState.addEventListener('change', () => check('next'));
    // App để mở trên màn hình cũng phải tự có bản mới
    const timer = setInterval(() => check('quiet'), CHECK_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [merge, load]);

  // Tin đã hiện trong app thì không báo lại; ngày giải đổi thì đặt lại lời nhắc
  useEffect(() => {
    onLiveData(data);
    // Đổi ngôn ngữ thì soạn lại lời nhắc đã đặt; cùng mã nên không có lời nhắc thứ hai
  }, [data, lang]);

  const value = useMemo(() => ({ ...data, loading, failed, turn, refresh }), [data, loading, failed, turn, refresh]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive() {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('useLive must be used inside LiveProvider');
  return ctx;
}
