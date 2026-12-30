// Lựa chọn quốc gia và ngôn ngữ, hàm thuần (test: npm run test:l10n)
import { COUNTRIES, LANGS, type Country, type Lang } from './core.ts';

export type Prefs = { country: Country; lang: Lang; /** Ưu tiên bật phụ đề khi video có */ captions: boolean };
/** set: người dùng đã tự chọn. pending: chưa lưu được lên tài khoản */
export type SavedPrefs = Prefs & { set: boolean; pending?: boolean };
export const DEFAULT_PREFS: SavedPrefs = { country: 'VN', lang: 'vi', captions: true, set: false };

/** Gợi ý cho lần mở đầu, theo ngôn ngữ và múi giờ của máy, không hỏi vị trí. Máy cài tiếng Anh ở Việt Nam vẫn là quốc gia Việt Nam */
export function suggest(tag: string | undefined, zone: string | undefined): SavedPrefs {
  const [language, ...rest] = (tag ?? '').split(/[-_]/);
  if (language.toLowerCase() !== 'en') return DEFAULT_PREFS;
  return { ...DEFAULT_PREFS, lang: 'en', country: rest.includes('US') && /^(America|US|Pacific\/Honolulu)/.test(zone ?? '') ? 'US' : 'VN' };
}

/** Dữ liệu đọc từ máy hoặc máy chủ có thể cũ hoặc hỏng: thiếu gì thì dùng mặc định */
export function cleanPrefs(x: Partial<SavedPrefs> | null | undefined): SavedPrefs | null {
  if (!x || typeof x !== 'object') return null;
  return {
    country: COUNTRIES.some((c) => c.key === x.country) ? x.country! : 'VN',
    lang: LANGS.some((l) => l.key === x.lang) ? x.lang! : 'vi',
    captions: x.captions !== false,
    set: x.set !== false,
    ...(x.pending ? { pending: true } : {}),
  };
}

/** Ngôn ngữ bị tắt từ máy chủ thì hiện tiếng Việt, lựa chọn vẫn giữ để mở lại là có */
export const shownLang = (want: Lang, open: readonly string[]): Lang => (open.includes(want) ? want : 'vi');

/**
 * Sau khi đăng nhập: thay đổi chưa gửi trên máy đứng trước, rồi đến lựa chọn của tài khoản,
 * rồi đến lựa chọn lúc chưa đăng nhập. `send` là cần ghi lên tài khoản
 */
export function reconcile(own: SavedPrefs | null, remote: SavedPrefs | null, guest: SavedPrefs): { prefs: SavedPrefs; send: boolean } {
  if (own?.pending) return { prefs: own, send: true };
  if (remote) return { prefs: { ...remote, set: true }, send: false };
  const prefs = own?.set ? own : guest;
  return { prefs, send: prefs.set };
}
