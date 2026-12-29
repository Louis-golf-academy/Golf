// Danh sách tài khoản cho trang quản trị, hàm thuần (test: npm run test:auth).
import { USERNAME_DOMAIN } from './authRules.ts';
import { plain } from './text.ts';

export type AccountRow = { id: string; email: string | null; name: string | null; provider: string | null; created_at: string };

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

export function searchAccounts(rows: AccountRow[], q: string) {
  const nq = plain(q);
  return rows.filter((a) => {
    const { title, login } = accountLabel(a);
    return !nq || plain(`${title} ${login}`).includes(nq);
  });
}
