// Chữ của giao diện. Khóa là câu tiếng Việt gốc; bản tiếng Anh ở en.ts (test: npm run test:l10n).
// File này không phụ thuộc React để máy chủ và test dùng chung được.
export type Lang = 'vi' | 'en';
export const LANGS: { key: Lang; label: string }[] = [
  { key: 'vi', label: 'Tiếng Việt' },
  { key: 'en', label: 'English' },
];
export type Country = 'VN' | 'US';
export const COUNTRIES: { key: Country; label: Record<Lang, string>; flag: string }[] = [
  { key: 'VN', label: { vi: 'Việt Nam', en: 'Vietnam' }, flag: '🇻🇳' },
  { key: 'US', label: { vi: 'Hoa Kỳ', en: 'United States' }, flag: '🇺🇸' },
];

let current: Lang = 'vi';
const dicts: Partial<Record<Lang, Record<string, string>>> = {};
const listeners = new Set<() => void>();
const loaders: ((lang: Lang) => void)[] = [];
/** Câu chưa có bản dịch đã gặp trong lần mở app này */
export const missing = new Set<string>();

export const lang = () => current;
export const addDict = (l: Lang, d: Record<string, string>) => {
  dicts[l] = { ...dicts[l], ...d };
};
/** Chữ của 12 buổi Newbie theo đường dẫn trong content.json, nạp cùng từ điển */
export const contentTexts: Partial<Record<Lang, Record<string, string>>> = {};
export const setContentTexts = (l: Lang, texts: Record<string, string>) => {
  contentTexts[l] = texts;
};
/** Dữ liệu cần dựng lại khi đổi ngôn ngữ; chạy ngay một lần */
export function onLang(run: (lang: Lang) => void) {
  loaders.push(run);
  run(current);
}
export function setLang(next: Lang) {
  if (next === current) return;
  current = next;
  loaders.forEach((run) => run(next));
  listeners.forEach((l) => l());
}
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** `{0}`, `{1}` là chỗ điền. Bản tiếng Anh dạng "{0} shot|{0} shots" chọn vế theo số đầu tiên. Thiếu bản dịch thì hiện câu gốc */
export function tr(key: string, ...args: unknown[]): string {
  let text = key;
  if (current !== 'vi') {
    const found = dicts[current]?.[key];
    if (found === undefined) missing.add(key);
    else text = found;
    if (text.includes('|') && found !== undefined) {
      const n = args.map((a) => (typeof a === 'number' ? a : typeof a === 'string' && /^-?\d+([.,]\d+)?$/.test(a) ? Number(a.replace(',', '.')) : NaN)).find((x) => !Number.isNaN(x));
      const [one, many] = text.split('|');
      text = n === 1 ? one : many;
    }
  }
  return args.length ? text.replace(/\{(\d+)\}/g, (m, i) => (args[+i] === undefined || args[+i] === null || args[+i] === false ? '' : String(args[+i]))) : text;
}

/** Số thập phân: 12,5 trong tiếng Việt, 12.5 trong tiếng Anh */
export const decimal = (n: number | string) => (current === 'vi' ? String(n).replace('.', ',') : String(n));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m: number) => MONTHS[m - 1];
/** 27/12/2026 trong tiếng Việt; Dec 27, 2026 trong tiếng Anh, để ngày và tháng không bị đọc nhầm */
export const dayOf = (y: number, m: number, d: number) => (current === 'vi' ? `${d}/${m}/${y}` : `${MONTHS[m - 1]} ${d}, ${y}`);
export const dateOf = (d: Date) => dayOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const localeTag = () => (current === 'vi' ? 'vi-VN' : 'en-US');
