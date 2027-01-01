import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import type { Page } from '../content';
import type { Question } from '../content/quizzes';
import { applyReply, editSession, localize, mergeSessions, newSession, type CaseOption, type Catalog, type Item, type Overlay, type Session, type Sessions } from './academyRules.ts';
import { useLang } from '../i18n/useLang';
import { withTexts, type Texts } from './l10nTexts.ts';
import { fullAccess, isNewbieItem } from './premiumRules.ts';
import type { Protocol, SessionData } from './practiceRules.ts';
import type { Sim, ThumbSim } from './simScene.ts';
import { SocialError, rpc, socialEnabled } from './socialApi';
import { track } from './track';

/** Hình mô phỏng, lời diễn giải và video chọn thêm cho một mục */
export type Guide = { sim: Sim; see: string; plain: string; videos: { title: string; url: string; note?: string }[]; thumb?: ThumbSim };
/** Phần thêm cho từng bài con. Bài đã có hình trong giáo trình thì không có `sim` */
export type PageGuide = Omit<Guide, 'sim' | 'see' | 'thumb'> & { sim?: Sim; see?: string };
export type ItemBody = { pages?: (Page & { guide?: PageGuide })[]; case?: { q: string; options: CaseOption[] }; protocol?: Protocol; guide?: Guide; /** Câu hỏi cuối buổi Newbie */ quiz?: Question[] };
export type FullItem = Omit<Item, 'pages' | 'protocol' | 'clubs' | 'locked'> & { body: ItemBody; /** Đang hiện bản gốc vì chưa có bản dịch dùng được */ source?: boolean; log?: { v: number; action: 'approve' | 'withdraw'; reason: string; at: string }[] };

type Ctx = {
  /** Máy chủ chưa có giáo trình, hoặc chưa duyệt mục nào: app chạy như trước khi có tính năng này */
  off: boolean;
  catalog: Catalog | null;
  /** Được xem toàn bộ. null: chưa biết, đang hỏi máy chủ */
  full: boolean | null;
  items: Item[];
  byId: Map<string, Item>;
  refresh: () => Promise<void>;
  loadItem: (id: string) => Promise<FullItem>;
  sessions: Sessions;
  ready: boolean;
  start: (d: Item, unit: 'm' | 'yd') => string;
  edit: (id: string, data: SessionData, status?: Session['status']) => void;
  retry: (id: string) => void;
  clearSessions: () => Promise<void>;
};
const AcademyContext = createContext<Ctx | null>(null);
const KEY = 'golf-louis/academy/v1';
const SEND_DELAY_MS = 1200;
const RETRY_MS = 30_000;
const read = async <T,>(key: string): Promise<T | null> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as T | null;
  } catch {
    return null;
  }
};

/** Giáo trình 5 cấp độ và phiên tập. Phiên tập luôn ghi trên máy trước nên mất mạng ở sân vẫn tập được */
export function AcademyProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const on = socialEnabled;
  const lang = useLang();
  const own = `${KEY}/${userId ?? 'x'}`;
  const [over, setOver] = useState<{ lang: string; texts: Overlay | null }>({ lang: 'vi', texts: null });
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [sessions, setSessions] = useState<Sessions>({});
  const [ready, setReady] = useState(false);
  const [asked, setAsked] = useState(false);
  const latest = useRef<Sessions>({});
  const sending = useRef(false);
  const pull = useRef<(() => void) | null>(null);

  const change = useCallback((f: (s: Sessions) => Sessions) => {
    latest.current = f(latest.current);
    setSessions(latest.current);
  }, []);

  const refresh = useCallback(async () => {
    if (!on) return;
    try {
      const next = await rpc<Catalog>('academy_catalog');
      setCatalog(next);
      AsyncStorage.setItem(`${own}/catalog`, JSON.stringify(next)).catch(() => {});
    } catch {
      // Mất mạng thì dùng danh mục đã lưu; máy chủ chưa có thì giữ trống
    }
    setAsked(true);
  }, [on, own]);

  /** Bản dịch của danh mục, tải riêng nên đổi ngôn ngữ không tải lại giáo trình */
  useEffect(() => {
    if (!on || lang === 'vi' || !catalog?.items.length) return;
    let live = true;
    const key = `${own}/l10n/${lang}`;
    (async () => {
      const old = await read<Overlay>(key);
      if (live && old) setOver({ lang, texts: old });
      try {
        const texts = await rpc<Overlay>('l10n_catalog', { p_locale: lang });
        if (live) setOver({ lang, texts });
        AsyncStorage.setItem(key, JSON.stringify(texts)).catch(() => {});
      } catch {
        // Giữ bản đã lưu; chưa có thì hiện bản gốc kèm nhãn
        if (live && !old) setOver({ lang, texts: null });
      }
    })();
    return () => {
      live = false;
    };
  }, [on, own, lang, catalog]);

  /** Gửi lần lượt từng phiên còn chờ */
  const send = useCallback(async () => {
    if (!on || sending.current) return;
    sending.current = true;
    let clash = false;
    try {
      for (;;) {
        const s = Object.values(latest.current).find((x) => x.pending && !x.error);
        if (!s) break;
        let reply: { ok: Session } | { code: string };
        try {
          reply = { ok: await rpc<Session>('practice_save', { p_id: s.id, p_drill: s.drill, p_version: s.v, p_rev: s.rev, p_status: s.status, p_data: s.data, p_started: s.started }) };
        } catch (e) {
          reply = { code: e instanceof SocialError ? e.code : 'NETWORK' };
        }
        change((all) => applyReply(all, s, reply, () => Crypto.randomUUID()));
        if ('code' in reply && reply.code === 'CONFLICT') clash = true;
        if ('code' in reply && ['NETWORK', 'OFF', 'SIGN_IN'].includes(reply.code)) break;
      }
    } finally {
      sending.current = false;
    }
    if (clash) pull.current?.();
  }, [on, change]);

  const pullNow = useCallback(async () => {
    if (!on) return;
    try {
      const list = await rpc<Session[]>('practice_list', { p_before: null });
      change((s) => mergeSessions(s, list));
    } catch {
      // Giữ bản trên máy
    }
  }, [on, change]);

  useEffect(() => {
    pull.current = pullNow;
  }, [pullNow]);
  useEffect(() => {
    let live = true;
    Promise.all([read<Catalog>(`${own}/catalog`), read<Sessions>(`${own}/sessions`)]).then(([c, s]) => {
      if (!live) return;
      if (c) setCatalog((x) => x ?? c);
      change((x) => ({ ...s, ...x }));
      setReady(true);
      refresh();
      send().then(pullNow);
    });
    return () => {
      live = false;
    };
  }, [own, change, refresh, send, pullNow]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(`${own}/sessions`, JSON.stringify(sessions)).catch(() => {});
    if (!Object.values(sessions).some((s) => s.pending && !s.error)) return;
    const soon = setTimeout(send, SEND_DELAY_MS);
    const later = setInterval(send, RETRY_MS);
    return () => {
      clearTimeout(soon);
      clearInterval(later);
    };
  }, [sessions, ready, own, send]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
      send();
    });
    return () => sub.remove();
  }, [refresh, send]);

  const loadItem = useCallback(
    async (id: string) => {
      const key = `${own}/item/${id}`;
      const textKey = `${own}/item-${lang}/${id}`;
      const translated = async (it: FullItem, saved: boolean): Promise<FullItem> => {
        if (lang === 'vi') return it;
        let t = await (saved ? read<{ sv: number; texts: Texts }>(textKey) : texts);
        if (t === undefined) t = await read<{ sv: number; texts: Texts }>(textKey);
        else if (!saved) AsyncStorage.setItem(textKey, JSON.stringify(t)).catch(() => {});
        if (!t || t.sv !== it.v) {
          track('translation_fallback', { entity_id: id, version: it.v, category: t ? 'stale' : 'missing' }, `${id}:${lang}`);
          return { ...it, source: true };
        }
        const { title, summary, ...body } = withTexts({ title: it.title, summary: it.summary, ...it.body }, t.texts);
        return { ...it, title, summary, body };
      };
      const texts = lang === 'vi' ? null : rpc<{ sv: number; texts: Texts } | null>('l10n_item', { p_id: id, p_locale: lang }).catch(() => undefined);
      try {
        const it = await rpc<FullItem>('academy_item', { p_id: id });
        AsyncStorage.setItem(key, JSON.stringify(it)).catch(() => {});
        return await translated(it, false);
      } catch (e) {
        // Bài đã mở trước đó vẫn đọc được khi mất mạng. Hết hạn hoặc bị gỡ thì không
        const old = e instanceof SocialError && e.code === 'NETWORK' ? await read<FullItem>(key) : null;
        if (old) return translated(old, true);
        AsyncStorage.removeItem(key).catch(() => {});
        throw e;
      }
    },
    [own, lang],
  );

  /** Tải sẵn các buổi Newbie khi có quyền, để ra sân mất mạng vẫn đọc được như khi bài còn nằm trong app */
  const full = !on ? true : catalog ? fullAccess(catalog) : asked ? false : null;
  useEffect(() => {
    if (!on || !full || Platform.OS === 'web') return;
    let live = true;
    (async () => {
      for (const i of catalog?.items.filter((x) => isNewbieItem(x.id)) ?? []) {
        const [old, texts] = await Promise.all([read<FullItem>(`${own}/item/${i.id}`), lang === 'vi' ? null : read<{ sv: number }>(`${own}/item-${lang}/${i.id}`)]);
        if (!live) return;
        if (old?.v === i.v && (lang === 'vi' || texts?.sv === i.v)) continue;
        try {
          await loadItem(i.id);
        } catch {
          return; // Mất mạng: lần mở app sau tải tiếp
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [on, full, catalog, own, lang, loadItem]);

  const start = useCallback(
    (shown: Item, unit: 'm' | 'yd') => {
      const id = Crypto.randomUUID();
      // Phiên luôn cất theo bản gốc, để đổi ngôn ngữ vẫn là cùng một bài
      const d = catalog?.items.find((i) => i.id === shown.id) ?? shown;
      change((s) => ({ ...s, [id]: newSession(id, { ...d, protocol: d.protocol! }, unit) }));
      return id;
    },
    [change, catalog],
  );
  const edit = useCallback((id: string, data: SessionData, status?: Session['status']) => change((s) => (s[id] ? { ...s, [id]: editSession(s[id], data, status) } : s)), [change]);
  const retry = useCallback((id: string) => change((s) => ({ ...s, [id]: { ...s[id], error: undefined, pending: true } })), [change]);
  const clearSessions = useCallback(async () => {
    if (on) await rpc('practice_delete', { p_id: null });
    change(() => ({}));
  }, [on, change]);

  const value = useMemo<Ctx>(() => {
    const raw = (catalog?.items ?? []).filter((i) => !isNewbieItem(i.id));
    const items = lang === 'vi' ? raw : localize(raw, over.lang === lang ? over.texts : null);
    const byId = new Map(items.map((i) => [i.id, i]));
    const shown: Sessions = lang === 'vi' ? sessions : Object.fromEntries(Object.entries(sessions).map(([k, s]) => {
      const i = byId.get(s.drill);
      return [k, i && !i.source && i.v === s.v && i.protocol ? { ...s, title: i.title, protocol: i.protocol } : s];
    }));
    return { off: !items.length, catalog, full, items, byId, refresh, loadItem, sessions: shown, ready, start, edit, retry, clearSessions };
  }, [full, catalog, over, lang, sessions, ready, refresh, loadItem, start, edit, retry, clearSessions]);
  return <AcademyContext.Provider value={value}>{children}</AcademyContext.Provider>;
}
export function useAcademy() {
  const ctx = useContext(AcademyContext);
  if (!ctx) throw new Error('useAcademy must be used inside AcademyProvider');
  return ctx;
}
