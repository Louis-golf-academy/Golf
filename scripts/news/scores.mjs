// Bảng điểm và thống kê mùa giải từ bảng điểm công khai của ESPN (test: npm run test:news).
// Đây là dữ liệu ESPN dùng cho trang của họ, không phải API có cam kết. Muốn đổi nhà cung cấp thì chỉ cần sửa file này.
const API = 'https://site.api.espn.com/apis/site/v2/sports/golf/';
const DAY = 86400000;
/** Mỗi lần chạy chỉ nạp bù vài giải cũ để không gọi dồn dập */
const BACKFILL = 15;

export const TOURS = [
  { key: 'pga', name: 'PGA Tour' },
  { key: 'eur', name: 'DP World Tour' },
  { key: 'lpga', name: 'LPGA' },
];

/** Điểm so với par: "E" → 0, "-14" → -14, không có điểm → null */
export const toPar = (s) => (s === 'E' ? 0 : /^[+-]?\d+$/.test(s ?? '') ? Number(s) : null);

function state(e, now) {
  const type = (e.status ?? e.competitions?.[0]?.status)?.type;
  if (/CANCEL/.test(type?.name ?? '')) return 'canceled';
  if (type?.state) return type.state;
  if (now < Date.parse(e.date)) return 'pre';
  return now > Date.parse(e.endDate ?? e.date) + 2 * DAY ? 'post' : 'in';
}

/** Vòng đấu thật. Khi giải đã xong, "vòng" dưới 50 gậy là các hố play-off hoặc vòng bỏ dở */
const isRound = (r, st) => !(r.period > 4) && (st !== 'post' || r.value >= 50);

/** Một giải của ESPN → bảng điểm gọn, thứ hạng tính cả đồng hạng và bị loại */
export function parseEvent(e, now = Date.now()) {
  const st = state(e, now);
  const field = (e.competitions?.[0]?.competitors ?? [])
    .map((c) => {
      const played = (c.linescores ?? []).filter((r) => r.value > 0 && r.displayValue && r.displayValue !== '-');
      const rounds = played.filter((r) => isRound(r, st));
      // ESPN cộng cả gậy play-off vào tổng điểm, nên khi có play-off phải cộng lại từ các vòng chính
      const score = rounds.length && rounds.length < played.length ? rounds.reduce((n, r) => n + (toPar(r.displayValue) ?? 0), 0) : toPar(c.score);
      return {
        id: String(c.id),
        name: c.athlete?.displayName ?? c.team?.displayName ?? '',
        country: c.athlete?.flag?.alt ?? '',
        team: c.type === 'team',
        order: c.order ?? 999,
        score,
        rounds: rounds.map((r) => r.value),
      };
    })
    .filter((p) => p.name && p.score !== null && p.rounds.length)
    .sort((a, b) => a.order - b.order);

  const most = Math.max(0, ...field.map((p) => p.rounds.length));
  const made = (p) => st !== 'post' || p.rounds.length === most;
  const ranked = field.filter(made);
  const rows = field.map((p) => {
    const base = { id: p.id, name: p.name, country: p.country, team: p.team, score: p.score, rounds: p.rounds };
    if (!made(p)) return { ...base, pos: null, tied: false };
    // Thắng play-off: người đứng đầu một mình hạng 1 dù bằng điểm
    if (st === 'post' && p === ranked[0]) return { ...base, pos: 1, tied: false };
    const same = ranked.filter((o) => o.score === p.score && !(st === 'post' && o === ranked[0]));
    return { ...base, pos: ranked.indexOf(same[0]) + 1, tied: same.length > 1 };
  });
  return {
    id: String(e.id),
    name: e.name,
    start: e.date,
    end: e.endDate ?? e.date,
    season: e.season?.year ?? new Date(e.date).getUTCFullYear(),
    state: st,
    rows,
  };
}

const day = (iso) => iso.slice(0, 10).replaceAll('-', '');

/**
 * Cập nhật một tour. `previous` là kết quả đang phát hành, đã unpack.
 * Trả về { calendar, events }: lịch mùa hiện tại và mọi giải đã có kết quả.
 */
export async function fetchTour({ tour, previous, get, now = Date.now(), warn = console.log }) {
  const board = `${API}${tour.key}/scoreboard`;
  const events = new Map((previous?.events ?? []).map((e) => [e.id, e]));
  const add = (data) => {
    for (const raw of data.events ?? []) {
      const e = parseEvent(raw, now);
      const old = events.get(e.id);
      // Dữ liệu rỗng tạm thời không được xóa kết quả đã có
      if (e.rows.length || !old) events.set(e.id, e);
    }
  };

  const live = await get(board);
  add(live);
  const league = live.leagues?.[0];
  const calendar = (league?.calendar ?? [])
    .filter((c) => c?.id && c.startDate)
    .map((c) => ({ id: String(c.id), name: c.label ?? c.name, start: c.startDate, end: c.endDate ?? c.startDate }));

  // Giải đã xong mà chưa có kết quả cuối; giải mới nhất trước
  const missing = calendar.filter((c) => now > Date.parse(c.end) + DAY && events.get(c.id)?.state !== 'post' && events.get(c.id)?.state !== 'canceled').reverse();
  for (const c of missing.slice(0, BACKFILL)) {
    try {
      add(await get(`${board}?dates=${day(c.end)}`));
      // Không có dữ liệu: ghi lại để lần sau không hỏi mãi
      if (!events.has(c.id)) events.set(c.id, { ...c, season: league.season?.year, state: 'post', rows: [] });
    } catch (e) {
      warn(`::warning::${tour.name}, giải ${c.name} lỗi: ${e.message}`);
    }
  }

  const seasons = [...new Set([...events.values()].map((e) => e.season))].sort((a, b) => b - a).slice(0, 2);
  return {
    calendar: calendar.length ? calendar : (previous?.calendar ?? []),
    events: [...events.values()].filter((e) => seasons.includes(e.season)).sort((a, b) => b.start.localeCompare(a.start)),
  };
}

/** Phần tóm tắt cho trang chủ: giải đang đấu hoặc vừa xong, lịch sắp tới */
export function summarize(tour, { calendar, events }, now = Date.now()) {
  const current = events.find((e) => e.state === 'in' && e.rows.length) ?? events.find((e) => e.state === 'post' && e.rows.length);
  return {
    key: tour.key,
    name: tour.name,
    current: current ? { ...current, rows: current.rows.slice(0, 10) } : null,
    upcoming: calendar.filter((c) => Date.parse(c.start) > now).slice(0, 5),
  };
}

/** Dạng gọn để phát hành: tên golfer chỉ ghi một lần, mỗi dòng là [id, hạng, đồng hạng, điểm, các vòng]. App giải nén trong src/lib/golfStats.ts */
export function pack({ calendar, events }) {
  const players = {};
  for (const e of events) for (const r of e.rows) players[r.id] = [r.name, r.country, r.team ? 1 : 0];
  return { calendar, players, events: events.map((e) => ({ ...e, rows: e.rows.map((r) => [r.id, r.pos, r.tied ? 1 : 0, r.score, r.rounds]) })) };
}

export function unpack({ calendar, players, events }) {
  return {
    calendar,
    events: events.map((e) => ({
      ...e,
      rows: e.rows.map(([id, pos, tied, score, rounds]) => ({ id, name: players[id][0], country: players[id][1], team: !!players[id][2], pos, tied: !!tied, score, rounds })),
    })),
  };
}
