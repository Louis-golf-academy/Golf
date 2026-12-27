// Video của bản tin (test: npm run test:videos). Video học theo giáo trình nằm riêng trong src/content/index.ts.
export type VideoGroup = 'vietnam' | 'highlights' | 'bestshots' | 'shorts' | 'strategy' | 'equipment' | 'stories';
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
};
/** Đủ để hiện lại video đã lưu khi nó không còn trong bản tin */
export type SavedVideo = Omit<NewsVideo, 'group'> & { group?: VideoGroup };
export type VideoFeed = { generatedAt: string; featured: string | null; items: NewsVideo[] };

/** Danh sách đã lưu, mới lưu đứng trước. Bản thử từng lưu dạng { "yt:<mã>": true }, nên tìm lại video đó trong bản tin */
export function savedVideos(saved: Record<string, SavedVideo | boolean | null>, items: NewsVideo[]): SavedVideo[] {
  return Object.entries(saved)
    .flatMap(([key, v]) => (typeof v === 'object' ? (v ?? []) : v ? (items.find((i) => `yt:${i.id}` === key && !saved[i.id]) ?? []) : []))
    .reverse();
}

export const VIDEO_GROUPS: { key: VideoGroup; label: string }[] = [
  { key: 'vietnam', label: 'Golf Việt Nam' },
  { key: 'highlights', label: 'Highlights giải đấu' },
  { key: 'bestshots', label: 'Cú đánh đẹp' },
  { key: 'shorts', label: 'Video ngắn' },
  { key: 'strategy', label: 'Chiến thuật' },
  { key: 'equipment', label: 'Thiết bị' },
  { key: 'stories', label: 'Câu chuyện golfer' },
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

const VN_FRESH_MS = 3 * 86400000;

/** Video người duyệt đã ghim; nếu không có thì video trong nước mới trong 3 ngày, rồi đến video dài mới nhất */
export function pickFeatured({ featured, items }: VideoFeed, now = Date.now()) {
  const long = items.filter((v) => !v.short);
  return items.find((v) => v.id === featured) ?? long.find((v) => v.region === 'vn' && now - Date.parse(v.publishedAt) < VN_FRESH_MS) ?? long[0];
}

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
