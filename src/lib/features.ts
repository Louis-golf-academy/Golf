// Tính năng dùng cho thống kê ở trang quản trị. usage_beat trong supabase/schema.sql chỉ nhận các tên này.
import { tr } from '../i18n/core.ts';

export const FEATURES = {
  get learn() { return tr('Bài học'); },
  get videos() { return tr('Video học tập'); },
  get reference() { return tr('Tra cứu'); },
  get practice() { return tr('Luyện tập'); },
  get tactics() { return tr('Chiến thuật'); },
  get progress() { return tr('Tiến độ'); },
  get news() { return tr('Bản tin video'); },
  get tournaments() { return tr('Giải đấu và bảng điểm'); },
  get friends() { return tr('Bạn bè'); },
  get challenges() { return tr('Thử thách'); },
} as const;
export type FeatureKey = keyof typeof FEATURES;

const SCREENS: Record<FeatureKey, string[]> = {
  learn: ['learn', 'lesson', 'library', 'study'],
  videos: ['videos', 'lesson-video'],
  reference: ['reference', 'ref'],
  practice: ['practice', 'drill', 'exercise', 'session'],
  tactics: ['tactics', 'simulation', 'golf-bag', 'round'],
  progress: ['progress', 'setup'],
  news: ['news', 'watch'],
  tournaments: ['tournaments', 'scores', 'golfer'],
  friends: ['friends', 'friend-list', 'friend', 'add-friend', 'invite', 'social-profile', 'blocked', 'notices', 'share', 'my-posts', 'real-round'],
  challenges: ['challenges', 'challenge', 'duel'],
};

/** Trang Hôm nay, tài khoản và quản trị không phải một tính năng: ai mở app cũng đi qua, tính vào thì luôn đứng đầu */
export function featureOf(segments: readonly string[]): FeatureKey | null {
  const name = segments[0] === '(tabs)' ? segments[1] : segments[0];
  return (Object.keys(SCREENS) as FeatureKey[]).find((k) => SCREENS[k].includes(name)) ?? null;
}
