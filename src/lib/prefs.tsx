import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { LANGS, lang } from '../i18n/core.ts';
import { changeLang } from '../i18n/load';
import { cleanPrefs, DEFAULT_PREFS, reconcile, shownLang, suggest, type Prefs, type SavedPrefs } from '../i18n/prefsRules.ts';
import { useAuth } from './auth';
import { rpc, socialEnabled } from './socialApi';
import { NOW_KEY } from './storedLang';
import { track, trackContext } from './track';

/** Lựa chọn lúc chưa đăng nhập; mỗi tài khoản có bản riêng ở KEY/<mã tài khoản> */
const KEY = 'golf-louis/prefs/v1';
const OPEN_KEY = `${KEY}:open`;
const ALL = LANGS.map((l) => l.key as string);

const read = async <T,>(key: string): Promise<T | null> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});

async function readGuest(): Promise<SavedPrefs> {
  const saved = cleanPrefs(await read<SavedPrefs>(KEY));
  if (saved) return saved;
  // Máy đã dùng app từ trước khi có tính năng này thì giữ nguyên tiếng Việt
  const old = (await AsyncStorage.getAllKeys().catch(() => [] as readonly string[])).some((k) => k.startsWith('golf-louis/') && !k.startsWith(KEY));
  let first = DEFAULT_PREFS;
  if (!old)
    try {
      const o = Intl.DateTimeFormat().resolvedOptions();
      first = suggest(Platform.OS === 'web' ? navigator.language : o.locale, o.timeZone);
    } catch {
      // Máy không cho biết thì dùng mặc định
    }
  await write(KEY, first);
  return first;
}

type Ctx = SavedPrefs & {
  /** Ngôn ngữ đang mở trên máy chủ */
  open: readonly string[];
  /** Hiện ngay trên máy, rồi lưu lên tài khoản. false: chưa lưu được, app sẽ tự gửi lại */
  apply: (next: Prefs) => Promise<boolean>;
};
const PrefsContext = createContext<Ctx | null>(null);

export function PrefsProvider({ children, loading }: { children: ReactNode; loading: ReactNode }) {
  const { status, user } = useAuth();
  const uid = user?.id ?? null;
  const [prefs, setPrefs] = useState<SavedPrefs | null>(null);
  const [open, setOpen] = useState<readonly string[]>(ALL);

  /** false: chưa tải được chữ của ngôn ngữ này */
  const show = useCallback(async (p: SavedPrefs, languages: readonly string[], owner: string | null) => {
    const got = await changeLang(shownLang(p.lang, languages));
    if (got === 'old') return true;
    const now = lang();
    write(NOW_KEY, { lang: now, country: p.country });
    if (Platform.OS === 'web') document.documentElement.lang = now;
    trackContext({ country: p.country, locale_requested: p.lang, locale_resolved: now }, !!owner);
    setPrefs(p);
    return got === 'done';
  }, []);

  const send = useCallback(async (owner: string, p: SavedPrefs) => {
    try {
      await rpc('prefs_set', { p_country: p.country, p_lang: p.lang, p_captions: p.captions });
      const done = { ...p, pending: false };
      await write(`${KEY}/${owner}`, done);
      setPrefs((x) => (x === p ? done : x));
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    let live = true;
    const sync = async (first: boolean) => {
      const languages = (await read<string[]>(OPEN_KEY)) ?? ALL;
      const guest = await readGuest();
      const own = uid ? cleanPrefs(await read<SavedPrefs>(`${KEY}/${uid}`)) : null;
      if (!live) return;
      if (first) {
        setOpen(languages);
        show(own ?? guest, languages, uid);
      }
      if (!socialEnabled) return;
      const config = await rpc<{ locales: string[] }>('l10n_config').catch(() => null);
      const now = config?.locales ?? languages;
      if (config) write(OPEN_KEY, now);
      const remote = uid ? await rpc<SavedPrefs | null>('prefs_get').then(cleanPrefs, () => undefined) : undefined;
      if (!live) return;
      setOpen(now);
      if (!uid || remote === undefined) {
        // Không đọc được tài khoản thì giữ lựa chọn đang hiện
        setPrefs((p) => {
          if (p && now !== languages) setTimeout(() => live && show(p, now, uid));
          return p;
        });
        return;
      }
      // Người dùng có thể vừa bấm Áp dụng trong lúc đang hỏi máy chủ
      const { prefs: next, send: must } = reconcile(cleanPrefs(await read<SavedPrefs>(`${KEY}/${uid}`)), remote, guest);
      if (!live) return;
      await show(next, now, uid);
      if (must) await send(uid, next);
      else await write(`${KEY}/${uid}`, next);
    };
    sync(true);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync(false);
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [status, uid, show, send]);

  const apply = useCallback(
    async (next: Prefs) => {
      const p: SavedPrefs = { country: next.country, lang: next.lang, captions: next.captions, set: true, ...(uid ? { pending: true } : {}) };
      await write(uid ? `${KEY}/${uid}` : KEY, p);
      const shown = await show(p, open, uid);
      track('preferences_changed', { category: `${next.country}/${next.lang}` });
      return (uid ? await send(uid, p) : true) && shown;
    },
    [uid, open, show, send],
  );

  const value = useMemo(() => prefs && { ...prefs, open, apply }, [prefs, open, apply]);
  return value ? <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider> : <>{loading}</>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
