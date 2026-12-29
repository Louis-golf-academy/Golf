import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { SocialError, rpc, socialEnabled } from './socialApi';
import { errorText, type Golfer, type SocialMe } from './socialRules.ts';

type Ctx = {
  /** null: chưa tải xong. `off`: tính năng đang tắt hoặc chưa đăng nhập */
  me: SocialMe | null;
  off: boolean;
  profile: Golfer | null;
  /** Số việc chờ xử lý: lời mời kết bạn và lời mời thử thách */
  waiting: number;
  unseen: number;
  refresh: () => Promise<void>;
  setMe: (me: SocialMe) => void;
};
const SocialContext = createContext<Ctx | null>(null);
const EVERY_MS = 60_000;

/** Số lời mời hiện ở nhiều nơi, nên tải một lần và làm mới khi mở lại app */
export function SocialProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const on = socialEnabled && signedIn;
  const [me, setMe] = useState<SocialMe | null>(null);
  const refresh = useCallback(async () => {
    if (!on) return;
    try {
      setMe(await rpc<SocialMe>('social_me'));
    } catch (e) {
      // Mất mạng thì giữ số cũ; máy chủ chưa có tính năng này thì ẩn đi
      if ((e as SocialError).code === 'OFF') setMe({ off: true });
    }
  }, [on]);
  useEffect(() => {
    if (!on) return;
    Promise.resolve().then(refresh);
    const timer = setInterval(() => AppState.currentState === 'active' && refresh(), EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [on, refresh]);
  const value = useMemo<Ctx>(() => {
    const off = !on || !!me?.off;
    return { me, off, profile: me?.profile ?? null, waiting: off ? 0 : (me?.requests ?? 0) + (me?.invites ?? 0), unseen: off ? 0 : (me?.unseen ?? 0), refresh, setMe };
  }, [me, on, refresh]);
  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}
export function useSocial() {
  const ctx = useContext(SocialContext);
  if (!ctx) throw new Error('useSocial must be used inside SocialProvider');
  return ctx;
}

export type Loaded<T> = { data: T | null; error: string | null; code: string | null; loading: boolean; reload: () => Promise<void>; set: (data: T) => void };
/** Tải khi màn hình được mở lại. Lỗi mạng thì giữ dữ liệu cũ và báo lỗi, không thay bằng danh sách rỗng */
export function useLoad<T>(load: () => Promise<T>, every?: number): Loaded<T> {
  const [s, setS] = useState<{ data: T | null; code: string | null; loading: boolean }>({ data: null, code: null, loading: true });
  const turn = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    setS((x) => ({ ...x, loading: true }));
    try {
      const data = await load();
      if (mine === turn.current) setS({ data, code: null, loading: false });
    } catch (e) {
      if (mine === turn.current) setS((x) => ({ ...x, code: e instanceof SocialError ? e.code : 'NETWORK', loading: false }));
    }
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      reload();
      if (!every) return;
      const timer = setInterval(() => AppState.currentState === 'active' && reload(), every);
      return () => clearInterval(timer);
    }, [reload, every]),
  );
  const set = useCallback((data: T) => {
    turn.current++;
    setS({ data, code: null, loading: false });
  }, []);
  return { ...s, error: s.code && errorText(s.code), reload, set };
}

/** Chạy một thao tác: khóa nút trong lúc chờ, và đổi lỗi thành câu tiếng Việt */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const run = useCallback(async (job: () => Promise<unknown>) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await job();
      return true;
    } catch (e) {
      setError(errorText(e instanceof SocialError ? e.code : 'NETWORK'));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}
