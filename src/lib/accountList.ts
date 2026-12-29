// Danh sách tài khoản cho trang quản trị, hàm thuần (test: npm run test:auth).
import { USERNAME_DOMAIN } from './authRules.ts';
import { FEATURES, type FeatureKey } from './features.ts';
import { plain } from './text.ts';

export type Usage = { sessions: number; month: number; days: number; features: Partial<Record<FeatureKey, number>>; seconds: number; last_started: string; last_seconds: number };
export type AccountRow = { id: string; email: string | null; name: string | null; provider: string | null; created_at: string; usage?: Usage | null };

const METHOD: Record<string, string> = { google: 'Google', apple: 'Apple', email: 'Mật khẩu' };
export const methodLabel = (a: AccountRow) => METHOD[a.provider ?? ''] ?? 'Khác';

/** Tên tài khoản tự đặt được lưu thành email giả, nên chỉ hiện phần tên */
export function accountLabel(a: AccountRow) {
  const suffix = `@${USERNAME_DOMAIN}`;
  const login = a.email?.endsWith(suffix) ? a.email.slice(0, -suffix.length) : (a.email ?? '');
  const title = a.name?.trim() || login || 'Không có tên';
  return { title, login: login === title ? '' : login };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Luôn theo giờ Việt Nam (UTC+7, không đổi giờ mùa hè), không phụ thuộc múi giờ của máy */
export function vnDateTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function durationText(seconds: number) {
  const m = Math.floor(seconds / 60);
  if (m < 1) return 'Dưới 1 phút';
  const h = Math.floor(m / 60);
  if (!h) return `${m} phút`;
  return m % 60 ? `${h} giờ ${m % 60} phút` : `${h} giờ`;
}

/** Mở lướt qua dưới 10 giây thì chưa tính là đã dùng tính năng */
const USED_SECONDS = 10;
const usedFeatures = (u: Usage) => (Object.keys(FEATURES) as FeatureKey[]).filter((k) => (u.features[k] ?? 0) >= USED_SECONDS);

/** Tính năng được dùng lâu nhất, của một người hoặc của tất cả */
function topFeature(list: Usage[]) {
  const total = (k: FeatureKey) => list.reduce((n, u) => n + (u.features[k] ?? 0), 0);
  const best = (Object.keys(FEATURES) as FeatureKey[]).map((k) => ({ k, n: total(k) })).sort((a, b) => b.n - a.n)[0];
  return best.n >= USED_SECONDS ? { name: FEATURES[best.k], time: durationText(best.n) } : null;
}

/** Tổng quan đầu trang; giờ trung bình chỉ chia cho những người đã có số liệu */
export function usageSummary(rows: AccountRow[]) {
  const list = rows.flatMap((a) => (a.usage ? [a.usage] : []));
  const top = topFeature(list);
  return {
    users: rows.length,
    active: list.length,
    average: list.length ? durationText(list.reduce((n, u) => n + u.seconds, 0) / list.length) : null,
    top,
  };
}

/** Các số liệu sử dụng trên thẻ tài khoản; null khi chưa ghi nhận phiên nào */
export function usageStats(a: AccountRow, now = Date.now()) {
  const u = a.usage;
  if (!u) return null;
  const top = topFeature([u]);
  const month = new Date(now + 7 * 3600 * 1000).getUTCMonth() + 1;
  return [
    { label: 'Phiên gần nhất', value: durationText(u.last_seconds), note: vnDateTime(u.last_started) },
    { label: 'Thời gian lũy kế', value: durationText(u.seconds) },
    { label: 'Tổng số phiên', value: `${u.sessions} phiên` },
    { label: `Trong tháng ${month}`, value: `${u.month} phiên` },
    { label: 'Số ngày đã dùng', value: `${u.days} ngày` },
    { label: 'Số tính năng đã dùng', value: `${usedFeatures(u).length}/${Object.keys(FEATURES).length}` },
    ...(top ? [{ label: 'Hay dùng nhất', value: top.name, note: top.time }] : []),
  ];
}

export function searchAccounts(rows: AccountRow[], q: string) {
  const nq = plain(q);
  return rows.filter((a) => {
    const { title, login } = accountLabel(a);
    return !nq || plain(`${title} ${login}`).includes(nq);
  });
}
