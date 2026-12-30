// Tính năng dùng cho thống kê ở trang quản trị. usage_beat trong supabase/schema.sql chỉ nhận các tên này.
export const FEATURES = {
  learn: 'Bài học',
  videos: 'Video học tập',
  reference: 'Tra cứu',
  practice: 'Luyện tập',
  tactics: 'Chiến thuật',
  progress: 'Tiến độ',
  news: 'Bản tin video',
  tournaments: 'Giải đấu và bảng điểm',
  friends: 'Bạn bè',
  challenges: 'Thử thách',
} as const;
export type FeatureKey = keyof typeof FEATURES;

const SCREENS: Record<FeatureKey, string[]> = {
  learn: ['learn', 'lesson', 'library', 'study'],
  videos: ['videos'],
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
