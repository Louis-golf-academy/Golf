import { LONG_BIEN_A, LONG_BIEN_B, LONG_BIEN_C } from './longbien.ts';
import type { Hole } from './types.ts';
import { tr } from '../i18n/core.ts';

/** Hố giả định tự vẽ cho bản thử, không mô phỏng sân có thật nào */
export const HOLE_1: Hole = {
  id: 'thu-1',
  get name() { return tr('Hố tập có hồ nước'); },
  get about() { return tr('Hồ nước bên phải, green nằm sau hồ. Hố giả định, không phải sân có thật.'); },
  par: 4,
  tees: [
    { get label() { return tr('Đen'); }, color: '#1B1F1C', at: { x: 0, y: -30 } },
    { get label() { return tr('Xanh'); }, color: '#1F5FBF', at: { x: 0, y: 0 } },
    { get label() { return tr('Trắng'); }, color: '#FFFFFF', at: { x: 0, y: 22 } },
    { get label() { return tr('Đỏ'); }, color: '#C62839', at: { x: 0, y: 48 } },
  ],
  pin: { x: 59, y: 349 },
  frame: { x0: -170, y0: -110, x1: 210, y1: 450 },
  greenFrame: { x0: 20, y0: 310, x1: 92, y1: 382 },
  boundary: [{ x: -76, y: -50 }, { x: 64, y: -50 }, { x: 96, y: 90 }, { x: 118, y: 200 }, { x: 118, y: 387 }, { x: -20, y: 387 }, { x: -76, y: 290 }],
  fairway: [
    [
      { x: -16, y: 92 }, { x: 0, y: 84 }, { x: 16, y: 92 }, { x: 23, y: 130 }, { x: 22, y: 165 }, { x: 17, y: 198 }, { x: 17, y: 230 },
      { x: 24, y: 262 }, { x: 40, y: 292 }, { x: 60, y: 316 }, { x: 58, y: 328 }, { x: 40, y: 326 }, { x: 16, y: 304 }, { x: -4, y: 274 },
      { x: -13, y: 240 }, { x: -20, y: 205 }, { x: -25, y: 170 }, { x: -22, y: 128 },
    ],
  ],
  fringe: [[{ x: 55, y: 324 }, { x: 70, y: 331 }, { x: 77, y: 347 }, { x: 70, y: 364 }, { x: 53, y: 369 }, { x: 39, y: 359 }, { x: 35, y: 342 }, { x: 42, y: 328 }]],
  green: [[{ x: 55, y: 328 }, { x: 67, y: 334 }, { x: 73, y: 347 }, { x: 67, y: 360 }, { x: 53, y: 365 }, { x: 43, y: 357 }, { x: 39, y: 342 }, { x: 45, y: 331 }]],
  bunkers: [
    [{ x: -30, y: 212 }, { x: -20, y: 217 }, { x: -18, y: 230 }, { x: -22, y: 243 }, { x: -31, y: 240 }, { x: -34, y: 226 }],
    [{ x: 66, y: 319 }, { x: 76, y: 324 }, { x: 82, y: 335 }, { x: 80, y: 343 }, { x: 74, y: 333 }, { x: 66, y: 326 }],
    [{ x: 32, y: 350 }, { x: 36, y: 360 }, { x: 34, y: 369 }, { x: 27, y: 364 }, { x: 26, y: 354 }],
  ],
  water: [
    [
      { x: 36, y: 176 }, { x: 52, y: 162 }, { x: 74, y: 168 }, { x: 90, y: 196 }, { x: 94, y: 240 }, { x: 90, y: 280 }, { x: 80, y: 304 },
      { x: 66, y: 303 }, { x: 52, y: 284 }, { x: 37, y: 258 }, { x: 29, y: 232 }, { x: 28, y: 200 },
    ],
  ],
  trees: [
    [{ x: -72, y: 30 }, { x: -46, y: 40 }, { x: -44, y: 100 }, { x: -48, y: 170 }, { x: -44, y: 240 }, { x: -34, y: 290 }, { x: -12, y: 330 }, { x: 2, y: 372 }, { x: -18, y: 384 }, { x: -48, y: 330 }, { x: -73, y: 280 }],
    [{ x: 40, y: 20 }, { x: 62, y: 14 }, { x: 78, y: 60 }, { x: 88, y: 110 }, { x: 86, y: 146 }, { x: 62, y: 142 }, { x: 46, y: 90 }],
    [{ x: 98, y: 306 }, { x: 113, y: 290 }, { x: 115, y: 340 }, { x: 110, y: 382 }, { x: 70, y: 384 }, { x: 62, y: 379 }, { x: 88, y: 368 }],
  ],
  outsideTrees: 0.85,
  labelsLeft: 106,
  elevation: [{ y: 0, z: 0 }, { y: 200, z: -4 }, { y: 300, z: 0 }, { y: 345, z: 5 }],
  greenSlope: { x: -0.012, y: -0.02 },
};

/** Đường A, dùng cho thi đấu 2D (contest.ts) */
export const NINE = LONG_BIEN_A;

/** Ba đường 9 hố của sân Long Biên */
export type CourseId = 'a' | 'b' | 'c';
export type Course = { id: CourseId; name: string; /** Tên khi đứng giữa câu */ inline: string; holes: Hole[] };
export const COURSES: Course[] = [
  { id: 'a', get name() { return tr('Đường A'); }, get inline() { return tr('đường A'); }, holes: LONG_BIEN_A },
  { id: 'b', get name() { return tr('Đường B'); }, get inline() { return tr('đường B'); }, holes: LONG_BIEN_B },
  { id: 'c', get name() { return tr('Đường C'); }, get inline() { return tr('đường C'); }, holes: LONG_BIEN_C },
];
/** Đường có hố này; hố tập không thuộc đường nào nên trả về đường A */
export const courseOf = (hole: string) => COURSES.find((c) => c.holes.some((h) => h.id === hole)) ?? COURSES[0];
export const shortName = (hole: Hole) => hole.name.replace(tr('Long Biên '), '');

/** Các hố chơi được, theo thứ tự hiện ra */
export const HOLES: Hole[] = [...COURSES.flatMap((c) => c.holes), HOLE_1];
export const holeOf = (id: string) => HOLES.find((h) => h.id === id) ?? HOLES[0];
