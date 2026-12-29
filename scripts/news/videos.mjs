// Lấy video mới từ các kênh YouTube đã duyệt trong videos.json.
// Có YOUTUBE_API_KEY thì dùng YouTube Data API (đủ thời lượng, bỏ video không cho nhúng hoặc không xem được ở Việt Nam).
// Chưa có khóa thì đọc RSS công khai của kênh; RSS không có thời lượng.
import { decode, dropRepeats } from './parse.mjs';

const DAY = 86400000;
/** YouTube chỉ cho giữ dữ liệu API tối đa 30 ngày nếu không làm mới */
const KEEP_MS = 29 * DAY;
/** Tối đa YouTube cho mỗi lần gọi; kênh đăng nhiều video ngắn vẫn còn chỗ cho highlights */
const PER_CHANNEL = 50;
const SHORT_MAX_S = 90;

// Xét theo thứ tự: nhóm đứng trước được ưu tiên. Không khớp thì dùng nhóm mặc định của kênh.
const RULES = [
  ['news', /press conference|\bnews\b|\breacts?\b|explained|unpacked|announce|bản tin|tin tức|golfnews 360|họp báo|công bố/i],
  ['bestshots', /best (?:golf )?(?:shots?|moments)|(?:un)?lucky (?:golf )?shots|crazy golf moments|dramatic finishes|top \d+ shots|top shots|shots? of the|hole[- ]in[- ]one|\bace[sd]?\b|albatross|walk-?off|luckiest|cú đánh (?:đẹp|xuất sắc|hay)|điểm ace/i],
  ['highlights', /highlight|condensed|final round|round \d|recap|vòng \d|vòng cuối|chung kết|diễn biến/i],
  ['equipment', /what'?s in the bag|\bwitb\b|equipment|new (?:drivers?|irons?|putters?|wedges?|golf balls?|clubs)|clubs? test|\breview\b|gậy mới|thiết bị/i],
  ['strategy', /strateg|course management|how (?:to|he|she|they) play|breakdown|analysis|playing lesson|chiến thuật|phân tích/i],
  ['stories', /interview|story|stories|journey|documentary|feature|podcast|life of|inside the|emotional|phỏng vấn|hành trình|nhân vật|trò chuyện/i],
];

/** Video về nữ golfer: mọi video của kênh có `women: true`, và video kênh khác có tên giải nữ hoặc nữ golfer trong tiêu đề. App dành khoảng 20% chỗ cho nhóm này */
const WOMEN = new RegExp(
  [
    /\b(?:LPGA|KLPGA|JLPGA|women'?s?|women’s|ladies|solheim|curtis cup|annika|nelly korda|jessica korda|lexi thompson|lydia ko|jeeno|thitikul|charley hull|michelle wie|lottie woad|haeran ryu|ruoning yin|angel yin|rose zhang|minjee lee|brooke henderson|lilia vu|c[eé]line boutier|hannah green|jin young ko|leona maguire|georgia hall|hataoka|yuka saso|miyu yamashita|mao saigo|allisen corpuz|megan khang|maja stark|linn grant|paige spiranac|kai trump)\b/,
    /(?<!\p{L})(?:nữ|lê chúc an|gia hân|xuân khuê minh)(?!\p{L})/,
  ]
    .map((r) => r.source)
    .join('|'),
  'iu',
);

/** Bản tin tổng hợp và giải chung nam nữ có nhắc đến nữ nhưng không phải video về nữ golfer */
const MIXED = /bản tin|nam\s*[-–&]\s*nữ/i;

/** Người xem mở app chủ yếu để xem tin tức và highlights, nên hai nhóm này được giữ nhiều hơn */
const isNews = (group) => group === 'news' || group === 'highlights';
const perGroup = (group) => (isNews(group) ? 30 : 15);
/** Một kênh đăng dồn dập trong ngày có giải không được chiếm hết tin tức và highlights */
const PER_CHANNEL_NEWS = 6;
/** Ít kênh có video nữ golfer nên mỗi kênh được giữ nhiều hơn */
const PER_CHANNEL_WOMEN = 12;

/** Video ngắn vào nhóm riêng. Video trong nước là tin tức hoặc highlights thì xếp theo loại, app vẫn hiện trong mục Golf Việt Nam */
export function groupOf({ title, short }, channel) {
  const rule = RULES.find(([, re]) => re.test(title))?.[0];
  if (channel.region === 'vn') return !short && (rule === 'news' || rule === 'highlights') ? rule : 'vietnam';
  return short ? 'shorts' : (rule ?? channel.group);
}

/** PT1H2M3S → 3723 giây */
export function seconds(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? '');
  return m ? Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0) : 0;
}

const make = (channel, v) => {
  const item = { id: v.id, title: v.title, channel: channel.name, lang: channel.lang, region: channel.region, publishedAt: v.publishedAt, ...(v.duration ? { duration: v.duration } : {}), ...(v.short ? { short: true } : {}), ...(channel.women || (WOMEN.test(v.title) && !MIXED.test(v.title)) ? { women: true } : {}) };
  return { ...item, group: groupOf(item, channel) };
};

export function parseVideoFeed(xml, channel) {
  const tag = (e, name) => decode(e.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '').trim();
  return (xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []).flatMap((e) => {
    const id = tag(e, 'yt:videoId');
    const title = tag(e, 'title');
    const time = Date.parse(tag(e, 'published'));
    if (!/^[\w-]{11}$/.test(id) || !title || Number.isNaN(time)) return [];
    return [make(channel, { id, title, publishedAt: new Date(time).toISOString(), short: /\/shorts\//.test(e) || /#shorts?\b/i.test(title) })];
  });
}

/** Nhiều video giải đấu chỉ xem được ở vài nước; người xem chủ yếu ở Việt Nam */
const playsInVietnam = ({ allowed, blocked } = {}) => (allowed ? allowed.includes('VN') : !blocked?.includes('VN'));

export function fromApi(videos, channel) {
  return videos
    .filter((v) => v.status?.embeddable && v.status.privacyStatus === 'public' && v.snippet.liveBroadcastContent === 'none' && playsInVietnam(v.contentDetails.regionRestriction))
    .map((v) => {
      const duration = seconds(v.contentDetails.duration);
      const title = v.snippet.title;
      return make(channel, { id: v.id, title, publishedAt: v.snippet.publishedAt, duration, short: duration > 0 && duration <= SHORT_MAX_S });
    });
}

/** Bỏ trùng theo mã video và tiêu đề gần giống, mới nhất lên đầu, giữ tối đa `limit` video mỗi nhóm. Video nữ golfer đếm riêng để không bị giải nam đẩy ra */
export function mergeVideos(items, limit = perGroup) {
  const seen = new Set();
  const count = {};
  const sorted = [...items].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).filter((v) => !seen.has(v.id) && seen.add(v.id));
  const add = (key) => (count[key] = (count[key] ?? 0) + 1);
  return dropRepeats(sorted).filter((v) => (!isNews(v.group) || add(`${v.group}/${v.channel}`) <= (v.women ? PER_CHANNEL_WOMEN : PER_CHANNEL_NEWS)) && add(v.women ? `${v.group}/women` : v.group) <= limit(v.group));
}

async function api(path, params, key) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, { headers: { 'X-Goog-Api-Key': key }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`YouTube API HTTP ${res.status}`);
  return (await res.json()).items ?? [];
}

async function loadChannel(channel, key) {
  if (!key) {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseVideoFeed(await res.text(), channel);
  }
  const [info] = await api('channels', { part: 'contentDetails', id: channel.id }, key);
  if (!info) throw new Error('không tìm thấy kênh');
  const uploads = await api('playlistItems', { part: 'contentDetails', playlistId: info.contentDetails.relatedPlaylists.uploads, maxResults: String(PER_CHANNEL) }, key);
  if (!uploads.length) return [];
  return fromApi(await api('videos', { part: 'snippet,contentDetails,status', id: uploads.map((u) => u.contentDetails.videoId).join(',') }, key), channel);
}

/** Kênh lỗi thì giữ video cũ của kênh đó, nhưng không quá thời hạn YouTube cho phép */
export async function collectVideos({ featured, channels }, previous, key, now = Date.now()) {
  let ok = 0;
  const all = await Promise.all(
    channels.map(async (c) => {
      try {
        const items = await loadChannel(c, key);
        ok++;
        console.log(`Video ${c.name}: ${items.length}`);
        return items.map((v) => ({ ...v, fetchedAt: new Date(now).toISOString() }));
      } catch (e) {
        console.log(`::warning::Kênh ${c.name} lỗi: ${e.message}`);
        return previous.items.filter((v) => v.channel === c.name && now - Date.parse(v.fetchedAt) < KEEP_MS);
      }
    }),
  );
  return { feed: { generatedAt: ok ? new Date(now).toISOString() : previous.generatedAt, featured, items: mergeVideos(all.flat()) }, ok };
}
