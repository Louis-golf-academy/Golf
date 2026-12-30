// Nội dung file Excel thống kê sử dụng, hàm thuần (test: npm run test:auth).
import { accountLabel, featureTimes, methodLabel, otherScreens, vnDateTime, type AccountRow } from './accountList.ts';
import { FEATURES, type FeatureKey } from './features.ts';
import { buildXlsx, type Cell, type Sheet } from './xlsx.ts';
import { tr } from '../i18n/core.ts';

export type SessionRow = { user_id: string; started_at: string; last_at: string; seconds: number };

const KEYS = Object.keys(FEATURES) as FeatureKey[];
const minutes = (s: number) => Math.round(s / 6) / 10;
const login = (a: AccountRow) => accountLabel(a).login || accountLabel(a).title;

export function usageSheets(rows: AccountRow[], sessions: SessionRow[]): Sheet[] {
  const users: Cell[][] = rows.map((a, i) => {
    const u = a.usage;
    const base = [i + 1, accountLabel(a).title, login(a), methodLabel(a), new Date(a.created_at)];
    if (!u) return [...base, null, null, 0, 0, 0, 0, 0, null, ...KEYS.map(() => 0), 0];
    const times = featureTimes([u]);
    const by = (k: string) => minutes(times.find((t) => t.key === k)?.seconds ?? 0);
    const used = times.filter((t) => t.key !== 'other' && t.seconds > 0);
    return [...base, new Date(u.last_started), minutes(u.last_seconds), minutes(u.seconds), u.sessions, u.month, u.days, used.length, used[0]?.name ?? null, ...KEYS.map(by), by('other')];
  });
  const names = new Map(rows.map((a) => [a.id, a]));
  const all = rows.flatMap((a) => (a.usage ? [a.usage] : []));
  const total = all.reduce((n, u) => n + u.seconds, 0);
  return [
    {
      name: tr('Từng user'),
      widths: [6, 24, 28, 12, 17, 17, 13, 13, 10, 12, 10, 12, 22, ...KEYS.map(() => 13), 15],
      rows: [
        ['STT', tr('Tên'), tr('Tài khoản hoặc email'), tr('Cách đăng ký'), tr('Ngày đăng ký'), tr('Phiên gần nhất'), tr('Phiên gần nhất (phút)'), tr('Lũy kế (phút)'), tr('Tổng số phiên'), tr('Số phiên tháng này'), tr('Số ngày dùng'), tr('Số tính năng đã dùng'), tr('Hay dùng nhất'), ...KEYS.map((k) => tr('{0} (phút)', FEATURES[k])), tr('{0} (phút)', otherScreens())],
        ...users,
      ],
    },
    {
      name: tr('Từng tính năng'),
      widths: [32, 16, 14, 14],
      rows: [
        [tr('Tính năng'), tr('Tổng thời gian (phút)'), tr('Tỷ lệ (%)'), tr('Số user đã dùng')],
        ...featureTimes(all).map((t): Cell[] => [t.name, minutes(t.seconds), total ? Math.round((t.seconds / total) * 1000) / 10 : 0, all.filter((u) => featureTimes([u]).some((x) => x.key === t.key && x.seconds > 0)).length]),
      ],
    },
    {
      name: tr('Từng phiên'),
      widths: [24, 28, 17, 17, 16],
      rows: [
        [tr('Tên'), tr('Tài khoản hoặc email'), tr('Bắt đầu'), tr('Lần dùng cuối'), tr('Thời gian dùng (phút)')],
        ...sessions.flatMap((s): Cell[][] => {
          const a = names.get(s.user_id);
          return a ? [[accountLabel(a).title, login(a), new Date(s.started_at), new Date(s.last_at), minutes(s.seconds)]] : [];
        }),
      ],
    },
  ];
}

export function usageWorkbook(rows: AccountRow[], sessions: SessionRow[], now = new Date().toISOString()) {
  const [d, m, y] = vnDateTime(now).slice(0, 10).split('/');
  return { name: `ALouisGolf-su-dung-${y}-${m}-${d}.xlsx`, data: buildXlsx(usageSheets(rows, sessions)) };
}
