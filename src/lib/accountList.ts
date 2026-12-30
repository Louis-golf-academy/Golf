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

/** Tính năng cần thấy cả thời gian ngắn, nên dưới một phút thì ghi giây */
export const featureText = (seconds: number) => (seconds < 1 ? 'Chưa dùng' : seconds < 60 ? `${Math.floor(seconds)} giây` : durationText(seconds));

export const OTHER_SCREENS = 'Trang Hôm nay và trang khác';
export type FeatureTime = { key: FeatureKey | 'other'; name: string; seconds: number };

/** Thời gian của mọi tính năng, lâu nhất trước; dòng cuối là phần còn lại nên cộng lại đúng bằng tổng */
export function featureTimes(list: Usage[]): FeatureTime[] {
  const times = (Object.keys(FEATURES) as FeatureKey[]).map((key) => ({ key, name: FEATURES[key] as string, seconds: list.reduce((n, u) => n + (u.features[key] ?? 0), 0) }));
  const other = list.reduce((n, u) => n + u.seconds, 0) - times.reduce((n, t) => n + t.seconds, 0);
  return [...times.sort((a, b) => b.seconds - a.seconds), { key: 'other', name: OTHER_SCREENS, seconds: Math.max(0, other) }];
}

/** Tổng quan đầu trang; giờ trung bình chỉ chia cho những người đã có số liệu */
export function usageSummary(rows: AccountRow[]) {
  const list = rows.flatMap((a) => (a.usage ? [a.usage] : []));
  const features = featureTimes(list);
  return {
    users: rows.length,
    active: list.length,
    average: list.length ? durationText(list.reduce((n, u) => n + u.seconds, 0) / list.length) : null,
    top: features[0].seconds > 0 ? features[0] : null,
    features,
  };
}

/** Các số liệu sử dụng trên thẻ tài khoản; null khi chưa ghi nhận phiên nào */
export function usageStats(a: AccountRow, now = Date.now()) {
  const u = a.usage;
  if (!u) return null;
  const features = featureTimes([u]);
  const used = features.filter((t) => t.key !== 'other' && t.seconds > 0).length;
  const month = new Date(now + 7 * 3600 * 1000).getUTCMonth() + 1;
  const stats: { label: string; value: string; note?: string }[] = [
    { label: 'Phiên gần nhất', value: durationText(u.last_seconds), note: vnDateTime(u.last_started) },
    { label: 'Thời gian lũy kế', value: durationText(u.seconds) },
    { label: 'Tổng số phiên', value: `${u.sessions} phiên` },
    { label: `Trong tháng ${month}`, value: `${u.month} phiên` },
    { label: 'Số ngày đã dùng', value: `${u.days} ngày` },
    { label: 'Số tính năng đã dùng', value: `${used}/${Object.keys(FEATURES).length}` },
  ];
  return { stats, features };
}

export function searchAccounts(rows: AccountRow[], q: string) {
  const nq = plain(q);
  return rows.filter((a) => {
    const { title, login } = accountLabel(a);
    return !nq || plain(`${title} ${login}`).includes(nq);
  });
}
