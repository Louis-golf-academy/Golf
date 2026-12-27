// Chọn và phân nhóm video từ YouTube Data API v3. Hàm thuần, trừ fetchVideos nhận `get` từ ngoài (test: npm run test:news).
import { VIETNAM, dropRepeats } from './parse.mjs';

const API = 'https://www.googleapis.com/youtube/v3/';
const DAY = 86400000;
const PER_CHANNEL = 20;
const SHORT_MAX_SECONDS = 90;
// Điều khoản YouTube API: không giữ dữ liệu quá 30 ngày mà không tải lại
const KEEP_DAYS = 30;
/** Kênh trong nước đăng thưa hơn nên được giữ lâu hơn */
const MAX_AGE_DAYS = { vi: 180, en: 45 };

/** Xếp theo thứ tự ưu tiên: mỗi video chỉ nhận chủ đề khớp đầu tiên */
const TOPICS = [
  ['shots', /hole.?in.?one|\baces?\b|\beagles?\b|albatross|best shots?|shots? of the|top \d+ shots|cú đánh|\bHIO\b/i],
  ['highlights', /highlights?|\bround (?:\d|one|two|three|four)\b|final round|recap|diễn biến|vòng (?:\d|chung kết)|vô địch|bản tin/i],
  ['gear', /\b(?:drivers?|irons?|wedges?|putters?|shafts?|golf balls?|equipment|what'?s in the bag|witb|club fitting)\b|gậy|thiết bị|bóng golf/i],
  ['strategy', /strategy|course management|breakdown|how to play|analysis|hole by hole|chiến thuật|phân tích|xử lý/i],
  ['players', /interview|press conference|stor(?:y|ies)|journey|feature|documentary|behind the scenes|phỏng vấn|hành trình|chân dung|gặp gỡ/i],
];

export function seconds(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso ?? '');
  return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}

/** Người xem ở Việt Nam mở được trong trình phát nhúng */
function playable(v) {
  const limit = v.contentDetails?.regionRestriction;
  return (
    v.status?.embeddable === true &&
    v.status.privacyStatus === 'public' &&
    v.snippet?.liveBroadcastContent === 'none' &&
    v.contentDetails?.contentRating?.ytRating !== 'ytAgeRestricted' &&
    !limit?.blocked?.includes('VN') &&
    (!limit?.allowed || limit.allowed.includes('VN'))
  );
}

/** Tài nguyên `video` của API → video trong bản tin, hoặc null nếu không phát được */
export function toVideo(v, channel, now = Date.now()) {
  const duration = seconds(v.contentDetails?.duration);
  if (!playable(v) || !duration) return null;
  const { title, publishedAt, thumbnails = {} } = v.snippet;
  const region = channel.lang === 'vi' && (channel.region === 'vn' || VIETNAM.test(title)) ? 'vn' : 'intl';
  const topic = TOPICS.find(([, re]) => re.test(title))?.[0] ?? channel.topic;
  return {
    id: v.id,
    title,
    channel: channel.name,
    lang: channel.lang,
    region,
    groups: [topic, region === 'vn' && 'vietnam', duration <= SHORT_MAX_SECONDS && 'shorts'].filter(Boolean),
    duration,
    publishedAt,
    // Chỉ hai cỡ này đúng tỉ lệ 16:9, các cỡ khác có viền đen
    image: (thumbnails.maxres ?? thumbnails.medium)?.url ?? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
    fetchedAt: new Date(now).toISOString(),
  };
}

/** Bỏ video trùng, quá cũ hoặc giữ quá hạn; mới nhất lên đầu */
export function mergeVideos(fresh, previous, now = Date.now()) {
  const ids = new Set();
  const list = [...fresh, ...previous].filter((v) => {
    if (ids.has(v.id)) return false;
    ids.add(v.id);
    return now - Date.parse(v.fetchedAt) < KEEP_DAYS * DAY && now - Date.parse(v.publishedAt) < MAX_AGE_DAYS[v.lang] * DAY;
  });
  return dropRepeats(list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)));
}

/** `get(url)` trả về JSON. Kênh lỗi thì giữ video cũ của kênh đó */
export async function fetchVideos({ channels, key, get, previous = [], now = Date.now(), warn = console.log }) {
  const call = (path, params) => get(`${API}${path}?${new URLSearchParams({ ...params, key })}`);
  const results = await Promise.all(
    channels.map(async (c) => {
      try {
        const id = c.id ?? (await call('channels', { part: 'id', forHandle: c.handle })).items?.[0]?.id;
        if (!id) throw new Error('không tìm thấy kênh');
        // Danh sách "đã tải lên" của kênh UCxxx luôn là UUxxx
        const list = await call('playlistItems', { part: 'contentDetails', playlistId: `UU${id.slice(2)}`, maxResults: PER_CHANNEL });
        const ids = (list.items ?? []).map((i) => i.contentDetails.videoId);
        if (!ids.length) return { ok: true, items: [] };
        const { items = [] } = await call('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') });
        return { ok: true, items: items.map((v) => toVideo(v, c, now)).filter(Boolean) };
      } catch (e) {
        warn(`::warning::Kênh ${c.name} lỗi: ${e.message}`);
        return { ok: false, items: previous.filter((v) => v.channel === c.name) };
      }
    }),
  );
  return { ok: results.filter((r) => r.ok).length, items: mergeVideos(results.flatMap((r) => r.items), [], now) };
}
