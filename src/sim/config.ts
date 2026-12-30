import type { ClubGroup, Level, ShotKind, Surface } from './types.ts';
import { tr } from '../i18n/core.ts';

/**
 * Mọi con số của luật chơi nằm ở đây để dễ chỉnh.
 * Đây là giá trị giả định cho bản thử, chưa hiệu chỉnh bằng số liệu đo ngoài sân.
 */
export const SIM = {
  /** Thanh lực: nhấn giữ thì chạy từ 0 tới 1 trong chừng này mili giây, thả ở `target` là đúng tầm đã chọn */
  bar: {
    ms: 1500,
    target: 0.8,
    /** Lệch trong khoảng này vẫn tính là chuẩn */
    perfect: 0.02,
    /** Thả quá sớm coi như chạm nhầm, không tính cú đánh */
    ignore: 0.12,
    /** Đánh quá lực: mỗi 0,1 vượt vạch bay xa thêm 6% và lệch ngang thêm 50% */
    overCarry: 0.6,
    overSpread: 5,
  },

  /** Phần carry mất hoặc thêm cho mỗi mph gió dọc */
  headwind: 0.009,
  tailwind: 0.005,
  /** Yard bóng dạt ngang cho mỗi mph gió ngang và mỗi 100 yard carry */
  crosswind: 0.75,

  /** Lệch dài ngắn so với lệch trái phải. Phần lớn sai số dài ngắn đến từ tay người chơi trên thanh lực */
  longSpread: 0.45,

  /** Chiều cao cây (yard) và khả năng chạm cây trên mỗi yard bay thấp qua rừng */
  treeHeight: 13,
  treeHit: 0.025,

  /** Pitch và chip: carry tối đa, và quãng lăn trên green = roll × carry + rollMin */
  pitch: { carry: 50, roll: 0.22, rollMin: 1, longSd: 0.08, sideSd: 0.045, apex: 0.3 },
  chip: { carry: 20, roll: 1.5, rollMin: 0, longSd: 0.09, sideSd: 0.05, apex: 0.1 },
  /** Còn cách cờ trong khoảng này thì được chọn pitch và chip */
  shortGameRange: 70,

  /** Putt dài nhất lăn chừng này yard trên mặt phẳng */
  puttMax: 30,
  puttAngleSd: 1.5,
  puttPaceSd: 0.05,

  /** Ma sát (yard/s²) từng mặt sân khi bóng lăn */
  friction: { green: 0.667, fringe: 1.6, tee: 1.8, fairway: 1.8, rough: 6, trees: 7, bunker: 30, water: 1000, ob: 6 } as Record<Surface, number>,
  gravity: 7.66,
  holeRadius: 0.059,
  /** Bóng lăn nhanh hơn mức này (yard/s) thì trượt qua miệng lỗ */
  holeSpeed: 1.78,

  windMin: 4,
  windMax: 14,
};

/** Quãng lăn còn lại theo mặt sân nơi bóng chạm đất */
export const LAND_FULL: Record<Surface, number> = { tee: 1, fairway: 1, fringe: 0.7, green: 0.55, rough: 0.35, trees: 0.2, bunker: 0, water: 0, ob: 0.4 };
export const LAND_SHORT: Record<Surface, number> = { tee: 0.75, fairway: 0.75, fringe: 0.85, green: 1, rough: 0.3, trees: 0.2, bunker: 0, water: 0, ob: 0.3 };

/** Bóng lăn trên fairway (yard) và độ cao đỉnh (yard) của cú đánh đầy, theo nhóm gậy */
export const ROLL: Record<ClubGroup, number> = { driver: 18, wood: 14, hybrid: 10, long: 9, mid: 6, wedge: 3, putter: 0 };
export const APEX: Record<ClubGroup, number> = { driver: 27, wood: 26, hybrid: 26, long: 25, mid: 27, wedge: 26, putter: 0 };

type LieRow = { carry: Record<ClubGroup | 'short', number>; spread: number };
/** Bóng nằm ở đâu thì còn bao nhiêu phần carry theo loại gậy, và độ lệch nhân lên mấy lần */
export const LIE: Partial<Record<Surface, LieRow>> = {
  fairway: { carry: { driver: 0.86, wood: 1, hybrid: 1, long: 1, mid: 1, wedge: 1, short: 1, putter: 1 }, spread: 1 },
  rough: { carry: { driver: 0.7, wood: 0.8, hybrid: 0.9, long: 0.86, mid: 0.91, wedge: 0.95, short: 0.92, putter: 1 }, spread: 1.3 },
  bunker: { carry: { driver: 0.4, wood: 0.55, hybrid: 0.65, long: 0.72, mid: 0.82, wedge: 0.86, short: 0.75, putter: 1 }, spread: 1.6 },
  trees: { carry: { driver: 0.5, wood: 0.62, hybrid: 0.75, long: 0.76, mid: 0.82, wedge: 0.86, short: 0.82, putter: 1 }, spread: 1.6 },
};
/** Driver đánh không có tee thì khó hơn hẳn */
export const DRIVER_OFF_DECK_SPREAD = 1.6;

export const LEVELS: Record<Level, { label: string; /** thứ tự tee, 0 là xa nhất */ tee: number; distance: number; skill: number; /** số gậy kỳ vọng cộng thêm so với chuyên nghiệp */ extra: number }> = {
  beginner: { get label() { return tr('Mới chơi'); }, tee: 3, distance: 0.74, skill: 1.5, extra: 0.6 },
  b100: { label: 'Break 100', tee: 2, distance: 0.87, skill: 1.25, extra: 0.45 },
  b90: { label: 'Break 90', tee: 1, distance: 1, skill: 1, extra: 0.3 },
  b80: { label: 'Break 80', tee: 0, distance: 1.07, skill: 0.78, extra: 0.15 },
};

/** Túi mẫu ở mức Break 90: tên, nhóm, carry (yard), độ lệch trái phải (% carry) */
export const DEFAULT_BAG: [id: string, name: string, group: ClubGroup, carry: number, spreadPct: number][] = [
  ['D', 'Driver', 'driver', 215, 0.075],
  ['3W', 'Gỗ 3', 'wood', 200, 0.072],
  ['5W', 'Gỗ 5', 'wood', 188, 0.069],
  ['4H', 'Hybrid 4', 'hybrid', 177, 0.066],
  ['5I', 'Sắt 5', 'long', 166, 0.066],
  ['6I', 'Sắt 6', 'long', 156, 0.063],
  ['7I', 'Sắt 7', 'mid', 145, 0.06],
  ['8I', 'Sắt 8', 'mid', 133, 0.058],
  ['9I', 'Sắt 9', 'mid', 121, 0.056],
  ['PW', 'PW', 'wedge', 109, 0.055],
  ['GW', 'GW', 'wedge', 95, 0.055],
  ['SW', 'SW', 'wedge', 80, 0.055],
  ['LW', 'LW', 'wedge', 65, 0.058],
  ['PT', 'Putter', 'putter', 0, 0],
];

/** Vòng cung khoảng cách tới cờ vẽ trên bản đồ (yard) */
export const ARCS = [100, 150, 200, 250];

export const KIND_LABEL: Record<ShotKind, string> = { get full() { return tr('Cú đầy'); }, pitch: 'Pitch', chip: 'Chip', putt: 'Putt' };

/** Strategy IQ của một cú: 100 khi mất dưới `free` gậy kỳ vọng so với lựa chọn tốt nhất, rồi giảm dần */
export const IQ = { free: 0.03, scale: 0.35 };
