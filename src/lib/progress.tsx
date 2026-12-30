import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { lessons, pageKey } from '../content';
import type { SavedVideo } from '../content/live/videos';
import type { Profile } from './coach.ts';
import { emptyProgress as empty, mergeProgress, mergeScores, type Notes, type ProgressState as State } from './progressState';
import { mergeRounds, type RoundResult } from '../sim/round.ts';
import { supabase } from './supabase';

type Ctx = State & {
  ready: boolean;
  toggleDone: (lesson: number, page: number, value?: boolean) => void;
  setNotes: (lesson: number, notes: Notes) => void;
  setLast: (lesson: number, page: number) => void;
  saveQuiz: (lesson: number, score: number, total: number) => void;
  addScore: (drill: string, hit: number, of: number) => void;
  toggleCheck: (id: string) => void;
  setProfile: (profile: Omit<Profile, 'at'>) => void;
  toggleDrill: (lesson: number, index: number) => void;
  resetDrills: (lesson: number) => void;
  markWatched: (url: string, value?: boolean) => void;
  toggleSaved: (video: SavedVideo) => void;
  addRound: (round: RoundResult) => void;
  toggleMark: (id: string) => void;
  savePick: (id: string, choice: number) => void;
  /** Trang của giáo trình 5 cấp độ, ví dụ "B90-03:2" */
  readItem: (id: string, page: number) => void;
  setLastItem: (id: string, page: number) => void;
  lessonProgress: (lesson: number) => number;
  totalProgress: number;
  reset: () => void;
};

const KEY = 'golf-louis/progress/v1';
const PUSH_DELAY_MS = 2000;
/** 'edit': có thay đổi chưa gửi lên tài khoản. 'reset': vừa xóa hết, phải ghi đè bản trên tài khoản */
type Pending = 'edit' | 'reset' | null;
type Saved = { state: State; pending: Pending };

const ProgressContext = createContext<Ctx | null>(null);
const totalPages = lessons.reduce((n, l) => n + l.pages.length, 0);

/** Mỗi tài khoản một bản riêng trên máy. Tiến độ có từ trước khi có tài khoản thuộc về người đăng nhập đầu tiên */
async function readLocal(userId: string | null): Promise<Saved> {
  const old = await AsyncStorage.getItem(KEY);
  if (!userId) return { state: { ...empty, ...JSON.parse(old ?? '{}') }, pending: null };
  const own = await AsyncStorage.getItem(`${KEY}/${userId}`);
  if (own) {
    const saved = JSON.parse(own) as Saved;
    return { state: { ...empty, ...saved.state }, pending: saved.pending };
  }
  if (!old) return { state: empty, pending: null };
  const saved: Saved = { state: { ...empty, ...JSON.parse(old) }, pending: 'edit' };
  await AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify(saved));
  await AsyncStorage.removeItem(KEY);
  return saved;
}

/** Đặt key={userId} khi dùng, để đổi tài khoản thì nạp lại từ đầu */
export function ProgressProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [{ state, pending }, setSaved] = useState<Saved>({ state: empty, pending: null });
  const [ready, setReady] = useState(false);
  const latest = useRef<Saved>({ state: empty, pending: null });

  useEffect(() => {
    let live = true;
    readLocal(userId)
      .then((s) => live && setSaved(s))
      .catch(() => {})
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [userId]);

  useEffect(() => {
    latest.current = { state, pending };
    if (!ready) return;
    const [k, v] = userId ? [`${KEY}/${userId}`, { state, pending }] : [KEY, state];
    AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => {});
  }, [state, pending, ready, userId]);

  const push = useCallback(async () => {
    const sent = latest.current;
    if (!supabase || !userId || !sent.pending) return;
    const { error } = await supabase.from('progress').upsert({ user_id: userId, data: sent.state });
    if (!error) setSaved((s) => (s.state === sent.state ? { ...s, pending: null } : s));
  }, [userId]);

  const pull = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data, error } = await supabase.from('progress').select('data').eq('user_id', userId).maybeSingle();
    if (error || !data) return;
    const remote: State = { ...empty, ...(data.data as Partial<State>) };
    setSaved((s) => {
      if (s.pending === 'reset') return s;
      return s.pending ? { state: mergeProgress(s.state, remote), pending: 'edit' } : { state: remote, pending: null };
    });
  }, [userId]);

  // Tải bản trên tài khoản khi mở app và mỗi lần quay lại; gửi ngay khi rời app
  useEffect(() => {
    if (!ready) return;
    Promise.resolve().then(pull);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') pull();
      else push();
    });
    return () => sub.remove();
  }, [ready, pull, push]);

  useEffect(() => {
    if (!ready || !pending) return;
    const t = setTimeout(push, PUSH_DELAY_MS);
    return () => clearTimeout(t);
  }, [state, pending, ready, push]);

  const setState = useCallback((change: (s: State) => State) => {
    setSaved((s) => {
      const next = change(s.state);
      return next === s.state ? s : { state: next, pending: s.pending ?? 'edit' };
    });
  }, []);

  const toggleDone = useCallback((lesson: number, page: number, value?: boolean) => {
    setState((s) => {
      const k = pageKey(lesson, page);
      return { ...s, done: { ...s.done, [k]: value ?? !s.done[k] } };
    });
  }, [setState]);
  const setNotes = useCallback((lesson: number, notes: Notes) => {
    setState((s) => ({ ...s, notes: { ...s.notes, [lesson]: notes } }));
  }, [setState]);
  const setLast = useCallback((lesson: number, page: number) => {
    setState((s) => (s.last?.lesson === lesson && s.last?.page === page ? s : { ...s, last: { lesson, page } }));
  }, [setState]);
  const saveQuiz = useCallback((lesson: number, score: number, total: number) => {
    setState((s) => {
      const prev = s.quiz[lesson];
      const best = prev && prev.best >= score ? prev : { best: score, total, date: new Date().toISOString() };
      return { ...s, quiz: { ...s.quiz, [lesson]: { ...best, first: prev ? (prev.first ?? prev.best) : score, last: score } } };
    });
  }, [setState]);
  const addScore = useCallback((drill: string, hit: number, of: number) => {
    setState((s) => ({ ...s, scores: { ...s.scores, [drill]: mergeScores([{ date: new Date().toISOString(), hit, of }], s.scores[drill] ?? []) } }));
  }, [setState]);
  const toggleCheck = useCallback((id: string) => {
    setState((s) => ({ ...s, checks: { ...s.checks, [id]: !s.checks[id] } }));
  }, [setState]);
  const setProfile = useCallback((profile: Omit<Profile, 'at'>) => {
    setState((s) => ({ ...s, profile: { ...profile, at: new Date().toISOString() } }));
  }, [setState]);
  const toggleDrill = useCallback((lesson: number, index: number) => {
    setState((s) => {
      const k = `${lesson}-${index}`;
      return { ...s, drills: { ...s.drills, [k]: !s.drills[k] } };
    });
  }, [setState]);
  const resetDrills = useCallback((lesson: number) => {
    setState((s) => ({ ...s, drills: Object.fromEntries(Object.entries(s.drills).filter(([k]) => !k.startsWith(`${lesson}-`))) }));
  }, [setState]);
  const markWatched = useCallback((url: string, value = true) => {
    setState((s) => (s.watched[url] === value ? s : { ...s, watched: { ...s.watched, [url]: value } }));
  }, [setState]);
  const toggleSaved = useCallback(({ id, title, channel, lang, region, group, publishedAt, duration, short }: SavedVideo) => {
    setState((s) => ({ ...s, saved: { ...s.saved, [id]: s.saved[id] ? null : { id, title, channel, lang, region, group, publishedAt, duration, short } } }));
  }, [setState]);
  const addRound = useCallback((round: RoundResult) => {
    setState((s) => (s.rounds[round.id] ? s : { ...s, rounds: mergeRounds({ [round.id]: round }, s.rounds) }));
  }, [setState]);
  const toggleMark = useCallback((id: string) => {
    setState((s) => ({ ...s, marks: { ...s.marks, [id]: { on: !s.marks[id]?.on, at: new Date().toISOString() } } }));
  }, [setState]);
  const savePick = useCallback((id: string, choice: number) => {
    setState((s) => ({ ...s, picks: { ...s.picks, [id]: { first: s.picks[id]?.first ?? choice, last: choice, n: (s.picks[id]?.n ?? 0) + 1, at: new Date().toISOString() } } }));
  }, [setState]);
  const readItem = useCallback((id: string, page: number) => {
    setState((s) => (s.done[`${id}:${page}`] ? s : { ...s, done: { ...s.done, [`${id}:${page}`]: true } }));
  }, [setState]);
  const setLastItem = useCallback((id: string, page: number) => {
    setState((s) => (s.lastItem?.id === id && s.lastItem.page === page ? s : { ...s, lastItem: { id, page, at: new Date().toISOString() } }));
  }, [setState]);
  // Hồ sơ golfer không phải tiến độ nên giữ lại
  const reset = useCallback(() => setSaved((s) => ({ state: { ...empty, profile: s.state.profile }, pending: 'reset' })), []);

  const value = useMemo<Ctx>(() => {
    const lessonProgress = (id: number) => {
      const l = lessons.find((x) => x.id === id);
      if (!l) return 0;
      return l.pages.filter((_, i) => state.done[pageKey(id, i)]).length / l.pages.length;
    };
    const doneCount = Object.keys(state.done).filter((k) => state.done[k] && !k.includes(':')).length;
    return {
      ...state,
      ready,
      toggleDone,
      setNotes,
      setLast,
      saveQuiz,
      addScore,
      toggleCheck,
      setProfile,
      toggleDrill,
      resetDrills,
      markWatched,
      toggleSaved,
      addRound,
      toggleMark,
      savePick,
      readItem,
      setLastItem,
      reset,
      lessonProgress,
      totalProgress: doneCount / totalPages,
    };
  }, [state, ready, toggleDone, setNotes, setLast, saveQuiz, addScore, toggleCheck, setProfile, toggleDrill, resetDrills, markWatched, toggleSaved, addRound, toggleMark, savePick, readItem, setLastItem, reset]);

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}
