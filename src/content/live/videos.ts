// Video của bản tin (test: npm run test:videos). Video học theo giáo trình nằm riêng trong src/content/index.ts.
import { tr, type Country } from '../../i18n/core.ts';

export type VideoGroup = 'news' | 'highlights' | 'vietnam' | 'bestshots' | 'shorts' | 'strategy' | 'equipment' | 'stories';
export type NewsVideo = {
  /** Mã video YouTube */
  id: string;
  title: string;
  channel: string;
  lang: 'vi' | 'en';
  region: 'vn' | 'intl';
  group: VideoGroup;
  publishedAt: string;
  /** Giây; chỉ có khi lấy qua YouTube Data API */
  duration?: number;
  short?: boolean;
  /** Video về nữ golfer */
  women?: boolean;
};
/** Đủ để hiện lại video đã lưu khi nó không còn trong bản tin */
export type SavedVideo = Omit<NewsVideo, 'group'> & { group?: VideoGroup };
/** Kênh có trụ sở và tập trung vào golf Mỹ. Máy chủ chỉ ghi trong nước hoặc quốc tế theo Việt Nam nên danh sách này nằm ở app */
const US_CHANNELS = new Set(['PGA TOUR', 'LPGA', 'Golf Channel', 'TGL', 'Golf Digest']);
/** Video trong nước theo quốc gia người dùng chọn */
export const isLocalVideo = (v: Pick<SavedVideo, 'region' | 'channel'>, country: Country) => (country === 'VN' ? v.region === 'vn' : US_CHANNELS.has(v.channel));

export type VideoFeed = { generatedAt: string; featured: string | null; items: NewsVideo[] };

/** Danh sách đã lưu, mới lưu đứng trước. Bản thử từng lưu dạng { "yt:<mã>": true }, nên tìm lại video đó trong bản tin */
export function savedVideos(saved: Record<string, SavedVideo | boolean | null>, items: NewsVideo[]): SavedVideo[] {
  return Object.entries(saved)
    .flatMap(([key, v]) => (typeof v === 'object' ? (v ?? []) : v ? (items.find((i) => `yt:${i.id}` === key && !saved[i.id]) ?? []) : []))
    .reverse();
}

export const VIDEO_GROUPS: { key: VideoGroup; label: string }[] = [
  { key: 'news', get label() { return tr('Tin tức'); } },
  { key: 'highlights', get label() { return tr('Highlights giải đấu'); } },
  { key: 'vietnam', get label() { return tr('Golf Việt Nam'); } },
  { key: 'bestshots', get label() { return tr('Cú đánh đẹp'); } },
  { key: 'shorts', get label() { return tr('Video ngắn'); } },
  { key: 'strategy', get label() { return tr('Chiến thuật'); } },
  { key: 'equipment', get label() { return tr('Thiết bị'); } },
  { key: 'stories', get label() { return tr('Câu chuyện golfer'); } },
];
export const groupLabel = (g?: VideoGroup) => VIDEO_GROUPS.find((x) => x.key === g)?.label ?? '';

/** Ảnh 'mq' đúng tỉ lệ 16:9; ảnh 'hq' nét hơn nhưng có viền đen trên dưới, chỉ hợp khung bị cắt đúng 16:9 hoặc khung dọc */
export const thumbnail = (id: string, size: 'mq' | 'hq') => `https://i.ytimg.com/vi/${id}/${size}default.jpg`;
/** Cũng là khóa "đã xem", nên video bản tin và video học trùng nhau dùng chung một dấu */
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Golf Việt Nam gồm mọi video trong nước, kể cả tin tức và highlights */
export const inGroup = (v: NewsVideo, g: VideoGroup) => (g === 'shorts' ? !!v.short : g === 'vietnam' ? v.region === 'vn' : v.group === g);

/** Xem tiếp: cùng loại ngắn/dài, video chưa xem trước, rồi đến cùng nhóm */
export function upNext(items: NewsVideo[], current: SavedVideo, watched: Record<string, boolean>) {
  const rank = (v: NewsVideo) => (watched[watchUrl(v.id)] ? 2 : 0) + (v.group === current.group ? 0 : 1);
  return items.filter((v) => v.id !== current.id && !!v.short === !!current.short).sort((a, b) => rank(a) - rank(b));
}

const LESSONS: [number, RegExp][] = [
  [11, /\bputt(?:s|er|ers|ing)?\b|gạt bóng/i],
  [10, /\bbunkers?\b|\bchip(?:s|ping|-in)?\b|\bpitch(?:es|ing)?\b|\bwedges?\b|short game|flop shot|bẫy cát/i],
  [9, /\bdrivers?\b|tee shot|longest drive|phát bóng/i],
  [8, /fairway wood|\b[357][- ]wood\b/i],
  [7, /\bhybrids?\b|\brescue\b/i],
  [6, /long irons?|\b[4567][- ]irons?\b/i],
  [5, /\birons?\b|approach|gậy sắt/i],
  [12, /course management|strateg|\brules?\b|chiến thuật|luật golf/i],
];

/** Buổi học ứng với cú đánh trong video, dùng cho nút "Tập cú đánh này". Không rõ cú gì thì trả về null */
export const lessonFor = (title: string) => LESSONS.find(([, re]) => re.test(title))?.[0] ?? null;
