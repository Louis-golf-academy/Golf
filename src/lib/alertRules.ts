// Quy tắc thông báo, hàm thuần (test: npm run test:alerts).
import type { NewsItem, Tournament } from '../content/live';
import { tr } from '../i18n/core.ts';

const HOUR = 3600000;
const FRESH_MS = 48 * HOUR;
export const REMIND_HOUR = 9;

/** Không báo tin từ 22 giờ đến 7 giờ; tin sẽ được báo ở lần kiểm tra sau */
export const isQuiet = (now: Date) => now.getHours() >= 22 || now.getHours() < 7;

/** Chọn một tin để báo (ưu tiên trong nước, rồi mới nhất) và số tin mới còn lại */
export function pickNews(items: NewsItem[], seen: string[], now: Date, local: (i: NewsItem) => boolean = (i) => i.region === 'vn') {
  const known = new Set(seen);
  const fresh = items
    .filter((i) => !known.has(i.id) && !!i.publishedAt && now.getTime() - Date.parse(i.publishedAt) < FRESH_MS)
    .sort((a, b) => Number(local(b)) - Number(local(a)) || Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));
  return fresh.length ? { item: fresh[0], others: fresh.length - 1 } : null;
}

/** Lời nhắc lúc 9 giờ sáng hôm trước ngày khai mạc. Giải mới có tháng thì chưa nhắc */
export function reminders(tournaments: Tournament[], now: Date) {
  return tournaments.flatMap((t) => {
    if (!t.start) return [];
    const [y, m, d] = t.start.split('-').map(Number);
    const at = new Date(y, m - 1, d - 1, REMIND_HOUR);
    return at > now ? [{ id: `tour-${t.id}`, at, title: tr('Ngày mai: {0}', t.name), body: [t.tour, t.venue].filter(Boolean).join(' · ') }] : [];
  });
}
