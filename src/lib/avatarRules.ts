// Ảnh đại diện, hàm thuần (test: npm run test:auth).

export const AVATAR_PRESETS = [
  { key: 'mu-xanh', label: 'Golfer mũ xanh' },
  { key: 'duoi-ngua', label: 'Golfer tóc đuôi ngựa' },
  { key: 'co-dien', label: 'Golfer cổ điển' },
  { key: 'mu-vanh', label: 'Golfer mũ vành' },
  { key: 'kinh-ram', label: 'Golfer kính râm' },
  { key: 'golfer-nhi', label: 'Golfer nhí' },
  { key: 'rau-bac', label: 'Golfer râu bạc' },
  { key: 'bong-golf', label: 'Bóng golf' },
] as const;
export type AvatarPreset = (typeof AVATAR_PRESETS)[number]['key'];

/** src: mã ảnh có sẵn, hoặc ảnh người dùng đã thu nhỏ dạng data URL; null là đã gỡ ảnh. at: lúc đổi, để gộp hai máy */
export type Avatar = { src: string | null; at: string };

/** Ảnh tải lên được cắt vuông và thu về cỡ này trên máy, nên đủ nhỏ để lưu chung với tiến độ */
export const PHOTO_SIZE = 256;
export const PHOTO_QUALITY = 0.85;
const PHOTO_MAX_CHARS = 100_000;
const PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export const isPreset = (src: unknown): src is AvatarPreset => AVATAR_PRESETS.some((p) => p.key === src);
export const isPhoto = (src: unknown): src is string => typeof src === 'string' && src.length <= PHOTO_MAX_CHARS && PHOTO.test(src);

export const newestAvatar = (a: Avatar | null, b: Avatar | null) => ((a?.at ?? '') >= (b?.at ?? '') ? a : b);

/** Chữ cái đầu của tên, dùng khi chưa có ảnh */
export const initialOf = (name: string) => ([...name.trim()][0] ?? '?').toLocaleUpperCase('vi');
