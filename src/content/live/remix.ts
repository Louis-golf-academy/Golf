// Cách sắp xếp thay đổi theo từng lượt xem (test: npm run test:videos). "Video mới nhất" không đi qua đây, luôn xếp theo giờ đăng.
import type { Country } from '../../i18n/core.ts';
import { isLocalVideo, watchUrl, type NewsVideo, type VideoFeed } from './videos.ts';

/** Một lượt xem: mở app, đăng nhập, bấm làm mới hoặc quay lại app sau một lúc. Trong cùng một lượt thứ tự đứng yên */
export type Turn = {
  /** Riêng từng máy, để mỗi người thấy một thứ tự khác nhau */
  seed: number;
  /** Tăng một sau mỗi lượt */
  n: number;
  /** Giờ của bản dữ liệu lúc bắt đầu lượt (ms). Mục đăng sau đó không chen vào làm xáo thứ tự đang xem */
  at: number;
  /** Video đã xem tính đến đầu lượt */
  seen: Record<string, boolean>;
};
type Item = { id: string; publishedAt: string | null };

const DAY = 86400000;
const VIDEO_DAYS = 3;
const NEWS_DAYS = 7;
/** Cứ 5 chỗ thì 1 chỗ là video nữ golfer (khoảng 20%) */
const WOMEN_EVERY = 5;
/** Giải nữ ít hơn giải nam nên 3 ngày thường không đủ video: khi đó lấy chừng này video nữ mới nhất */
const WOMEN_MIN = 10;
/** Mỗi kênh góp tối đa chừng này, để một giải đăng dồn không chiếm hết chỗ của nữ golfer */
const WOMEN_PER_CHANNEL = 4;
/** Độ xáo: mục cũ hơn vẫn có thể đứng trước mục mới hơn chừng này ngày */
const SPREAD_DAYS = 2;

/** Số 0..1 cố định theo máy và mục */
function chance(seed: number, id: string) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Mỗi lượt bước tới cả một nhóm để màn hình đầu thay hẳn; bước không chia hết độ dài thì đi đủ mọi mục rồi mới lặp */
function rotate<T>(list: T[], n: number): T[] {
  if (list.length < 2) return list;
  const step = [5, 3, 7, 1].find((s) => s === 1 || list.length % s !== 0) ?? 1;
  const from = (n * step) % list.length;
  return [...list.slice(from), ...list.slice(0, from)];
}

/** Phần mới của danh sách (đã xếp mới nhất trước) đổi thứ tự theo lượt, mục chưa xem trước; phần cũ giữ nguyên. Không có gì mới thì lấy 3 mục mới nhất */
function split<T extends Item>(items: T[], turn: Turn, days: number): { fresh: T[]; rest: T[] } {
  const age = (i: T) => (i.publishedAt ? (turn.at - Date.parse(i.publishedAt)) / DAY : Infinity);
  let pool = items.filter((i) => age(i) >= 0 && age(i) < days);
  if (!pool.length) pool = items.slice(0, 3);
  const rank = new Map(pool.map((i) => [i.id, Math.min(age(i), 1000) + chance(turn.seed, i.id) * SPREAD_DAYS]));
  const sorted = [...pool].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  const seen = (i: T) => !!turn.seen[watchUrl(i.id)];
  return {
    fresh: [...rotate(sorted.filter((i) => !seen(i)), turn.n), ...rotate(sorted.filter(seen), turn.n)],
    rest: items.filter((i) => !rank.has(i.id)),
  };
}

/** Các video nữ golfer được chọn cho lượt này. Mục chỉ có một hai video nữ cũ thì không kéo chúng lên */
function womenPool(items: NewsVideo[], turn: Turn) {
  const women = items.filter((v) => v.women && Date.parse(v.publishedAt) <= turn.at);
  const recent = women.filter((v) => turn.at - Date.parse(v.publishedAt) < VIDEO_DAYS * DAY);
  if (recent.length >= WOMEN_MIN || women.length < 3) return recent.length ? split(recent, turn, VIDEO_DAYS).fresh : [];
  const count: Record<string, number> = {};
  const varied = women.filter((v) => (count[v.channel] = (count[v.channel] ?? 0) + 1) <= WOMEN_PER_CHANNEL);
  return split(varied.slice(0, WOMEN_MIN), turn, Infinity).fresh;
}

/** Xen video nữ vào danh sách, chỗ của nữ dời đi sau mỗi lượt để có lượt nữ golfer là video nổi bật. Hết video khác thì dừng, không dồn video nữ ở cuối */
function blend(others: NewsVideo[], women: NewsVideo[], turn: Turn) {
  if (!others.length) return women;
  const [a, b] = [[...others], [...women]];
  const out: NewsVideo[] = [];
  for (let i = turn.n + (turn.seed % WOMEN_EVERY); a.length; i++) out.push((i % WOMEN_EVERY === 0 ? b.shift() : undefined) ?? a.shift()!);
  return out;
}

/** Video mới đổi thứ tự theo lượt, khoảng 20% là nữ golfer; phần còn lại theo giờ đăng */
export function remixVideos(items: NewsVideo[], turn: Turn) {
  const men = items.filter((v) => !v.women);
  const top = blend(men.length ? split(men, turn, VIDEO_DAYS).fresh : [], womenPool(items, turn), turn);
  return [...top, ...items.filter((v) => !top.includes(v))];
}

/** Tin trong nước của 7 ngày gần nhất lên đầu; tin của 7 ngày gần nhất đổi thứ tự theo lượt */
export function remixNews<T extends Item & { region: string }>(items: T[], turn: Turn, local: (i: T) => boolean = (i) => i.region === 'vn') {
  const top = (i: T) => local(i) && !!i.publishedAt && turn.at - Date.parse(i.publishedAt) < NEWS_DAYS * DAY;
  return [items.filter(top), items.filter((i) => !top(i))].flatMap((part) => {
    const { fresh, rest } = split(part, turn, NEWS_DAYS);
    return [...fresh, ...rest];
  });
}

/** Tỷ lệ video trong nước: mỗi 20 video có 3, chấp nhận 2 đến 4 */
export const LOCAL = { per: 20, target: 3, min: 2, max: 4 };

/**
 * Sắp lại `rest` để mỗi 20 video, tính cả `head` đã hiện phía trên, có 2 đến 4 video trong nước.
 * Đã nằm trong khoảng thì giữ nguyên theo giờ đăng. Thiếu nguồn trong nước thì để video quốc tế lấp chỗ, `short` là số còn thiếu ở 20 video đầu
 */
export function balanceLocal(head: NewsVideo[], rest: NewsVideo[], isLocal: (v: NewsVideo) => boolean): { list: NewsVideo[]; short: number } {
  const [locals, others] = [rest.filter(isLocal), rest.filter((v) => !isLocal(v))];
  const queue = [...rest];
  const out: NewsVideo[] = [];
  let used = head.filter(isLocal).length;
  let short = 0;
  let room = Math.max(0, LOCAL.per - head.length);
  while (queue.length) {
    const natural = used + queue.slice(0, room).filter(isLocal).length;
    const left = locals.length;
    let want = natural < LOCAL.min ? LOCAL.target : Math.min(natural, LOCAL.max);
    want = Math.min(Math.max(0, want - used), left, room);
    const fill = Math.min(room - want, others.length);
    const size = Math.min(room, want + fill);
    if (!out.length && head.length + rest.length >= LOCAL.per) short = Math.max(0, LOCAL.min - used - want);
    if (natural >= LOCAL.min && natural <= LOCAL.max && fill === size - want) out.push(...queue.slice(0, size));
    else if (!fill && left > want) {
      // Hết video quốc tế thì không ép tỷ lệ nữa
      out.push(...queue);
      break;
    } else {
      const [a, b] = [locals.slice(0, want), others.slice(0, fill)];
      for (let i = 0; i < size; i++) out.push((a.length && (!b.length || i === Math.floor(((want - a.length + 0.5) * size) / want)) ? a : b).shift()!);
    }
    const taken = new Set(out.map((v) => v.id));
    for (const l of [queue, locals, others]) l.splice(0, l.length, ...l.filter((v) => !taken.has(v.id)));
    used = 0;
    room = LOCAL.per;
  }
  return { list: out, short };
}

/** Video ngắn theo thứ tự dùng chung cho dải video và màn hình vuốt. Trong một lượt xem thì đứng yên */
export const shortsFeed = (items: NewsVideo[], turn: Turn, country: Country) =>
  balanceLocal([], remixVideos(items.filter((v) => v.short), turn), (v) => isLocalVideo(v, country)).list;

const MIN_NEWS = 3;
/**
 * Các video đầu trang của lượt này: video nổi bật (video đã ghim, nếu có), `picks` video tin tức và highlights,
 * rồi `latest` video mới nhất theo giờ đăng. Không video nào xuất hiện hai lần; `more` là phần còn lại theo giờ đăng,
 * có xen video trong nước của `country` cho đủ tỷ lệ. Đang lọc riêng một vùng thì không truyền country và không ép tỷ lệ.
 */
export function videoFront({ featured: pin, items }: VideoFeed, turn: Turn, count: { picks: number; latest: number }, country?: Country) {
  const isNews = (v: NewsVideo) => v.group === 'news' || v.group === 'highlights';
  const isLocal = (v: NewsVideo) => !!country && isLocalVideo(v, country);
  const long = items.filter((v) => !v.short);
  const men = long.filter((v) => !v.women);
  const news = split(men.filter(isNews), turn, VIDEO_DAYS).fresh;
  const recent = news.filter((v) => turn.at - Date.parse(v.publishedAt) < VIDEO_DAYS * DAY);
  // Mục ít tin tức như Việt Nam thì chọn trong mọi video dài
  const pool = recent.length < MIN_NEWS ? split(men, turn, VIDEO_DAYS).fresh : news;
  const women = womenPool(long, turn);
  const featured: NewsVideo | undefined = items.find((v) => v.id === pin) ?? blend(pool, women, turn)[0];
  const others = long.filter((v) => v.id !== featured?.id);
  const latest = others.slice(0, count.latest);
  // "Video mới nhất" luôn đúng giờ đăng, nên phần video chọn lọc nhường chỗ khi trong nước đã đủ
  let quota = country ? Math.max(0, LOCAL.max - [featured, ...latest].filter((v) => v && isLocal(v)).length) : Infinity;
  const free = (v: NewsVideo) => isNews(v) && v.id !== featured?.id && !latest.includes(v);
  const spare = pool.filter((v) => free(v) && !isLocal(v)).length + women.filter((v) => free(v) && !isLocal(v)).length;
  const fits = (v: NewsVideo) => free(v) && (!isLocal(v) || spare < count.picks || quota-- > 0);
  // Bỏ video đã hiện rồi mới xen, để chỗ của nữ golfer không bị mất. Chỗ đầu tiên là của video nổi bật
  const womenLeft = women.filter(fits);
  const left = blend(pool.filter(fits), womenLeft, { ...turn, n: turn.n + 1 }).slice(0, count.picks);
  const picks = left.length > 1 ? left : [];
  const rest = others.slice(count.latest).filter((v) => !picks.includes(v));
  const { list: more, short } = country ? balanceLocal([...(featured ? [featured] : []), ...picks, ...latest], rest, isLocal) : { list: rest, short: 0 };
  return { featured, picks, latest, more, short };
}
