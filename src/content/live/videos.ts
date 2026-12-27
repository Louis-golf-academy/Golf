export type VideoGroup = 'highlights' | 'shots' | 'vietnam' | 'strategy' | 'gear' | 'shorts' | 'players';
export type NewsVideo = {
  id: string;
  title: string;
  channel: string;
  lang: 'vi' | 'en';
  region: 'vn' | 'intl';
  groups: VideoGroup[];
  duration: number;
  publishedAt: string;
  image: string;
};
export type VideoFeed = { generatedAt: string | null; items: NewsVideo[] };

/** Đủ để hiện lại video đã lưu khi nó không còn trong bản tin */
export type SavedVideo = Pick<NewsVideo, 'id' | 'title' | 'channel' | 'duration' | 'publishedAt' | 'image' | 'lang' | 'region'>;

export const VIDEO_GROUPS: { key: VideoGroup; label: string }[] = [
  { key: 'highlights', label: 'Highlights giải đấu' },
  { key: 'shots', label: 'Cú đánh đẹp' },
  { key: 'vietnam', label: 'Golf Việt Nam' },
  { key: 'strategy', label: 'Chiến thuật' },
  { key: 'gear', label: 'Thiết bị' },
  { key: 'shorts', label: 'Video ngắn' },
  { key: 'players', label: 'Chuyện golfer' },
];

export const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function clock(s: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

const VI_FIRST_MS = 7 * 86400000;

/** Video tiếng Việt của 7 ngày gần nhất lên đầu, phần còn lại giữ thứ tự mới nhất */
export function vietnameseFirst(items: NewsVideo[], now = Date.now()) {
  const top = (v: NewsVideo) => v.lang === 'vi' && now - Date.parse(v.publishedAt) < VI_FIRST_MS;
  return [...items.filter(top), ...items.filter((v) => !top(v))];
}

export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=0&playsinline=1&rel=0&hl=vi`;
