import { NINE_A } from './longbienMap.ts';
import { NINE_B } from './longbienMapB.ts';
import { NINE_C } from './longbienMapC.ts';
import type { Hole, Pt } from './types.ts';
import { tr } from '../i18n/core.ts';

/**
 * Sân Long Biên, hố 1A. Hình dạng dựng lại từ sơ đồ sân A đăng trên longbiengolf.vn, theo tỷ lệ 473 yard từ tee vàng tới cờ.
 * Chủ app xác nhận sân đã đồng ý cho dùng (28/12/2026).
 * Sơ đồ không ghi khoảng cách từng tee, độ cao và độ dốc green: màu tee xếp theo thứ tự các bệ, sân coi như phẳng, độ dốc green là giả định.
 */
export const LONG_BIEN_1A: Hole = {
  id: 'lb-1a',
  get name() { return tr('Long Biên 1A'); },
  index: 3,
  get about() { return tr('Hai bunker bên trái chỗ bóng rơi, hai bunker trước bên phải green, sân tập bên phải là OB.'); },
  par: 4,
  tees: [
    { get label() { return tr('Vàng'); }, color: '#E9B824', at: { x: 0, y: 0 } },
    { get label() { return tr('Xanh'); }, color: '#1F5FBF', at: { x: 1, y: 25 } },
    { get label() { return tr('Trắng'); }, color: '#FFFFFF', at: { x: 5, y: 49 } },
    { get label() { return tr('Đỏ'); }, color: '#C62839', at: { x: 18, y: 97 } },
  ],
  pin: { x: 0, y: 473 },
  frame: { x0: -190, y0: -70, x1: 190, y1: 540 },
  greenFrame: { x0: -36, y0: 437, x1: 36, y1: 509 },
  boundary: [
    { x: -140, y: -45 }, { x: 15, y: -45 }, { x: 15, y: -30 }, { x: 21, y: 0 }, { x: 29, y: 50 }, { x: 37, y: 90 }, { x: 44, y: 117 }, { x: 52, y: 150 }, { x: 67, y: 190 },
    { x: 80, y: 205 }, { x: 74, y: 250 }, { x: 64, y: 300 }, { x: 54, y: 337 }, { x: 130, y: 362 }, { x: 130, y: 525 }, { x: -140, y: 525 },
  ],
  fairway: [
    [
      { x: 0, y: 127 }, { x: 10, y: 133 }, { x: 20, y: 157 }, { x: 24, y: 173 }, { x: 23, y: 195 }, { x: 30, y: 220 }, { x: 34, y: 243 }, { x: 29, y: 280 }, { x: 27, y: 296 }, { x: 13, y: 302 },
      { x: 9, y: 311 }, { x: 17, y: 323 }, { x: 20, y: 347 }, { x: 24, y: 373 }, { x: 23, y: 397 }, { x: 18, y: 417 }, { x: 8, y: 433 }, { x: 5, y: 450 }, { x: 0, y: 470 }, { x: -4, y: 487 },
      { x: -15, y: 487 }, { x: -28, y: 481 }, { x: -30, y: 467 }, { x: -30, y: 440 }, { x: -23, y: 420 }, { x: -15, y: 403 }, { x: -10, y: 385 }, { x: -12, y: 373 }, { x: -21, y: 363 },
      { x: -23, y: 343 }, { x: -23, y: 313 }, { x: -21, y: 290 }, { x: -10, y: 273 }, { x: -6, y: 260 }, { x: -7, y: 243 }, { x: -12, y: 220 }, { x: -16, y: 200 }, { x: -15, y: 187 },
      { x: -23, y: 167 }, { x: -17, y: 147 }, { x: -8, y: 132 },
    ],
    // Fairway hố 9A nằm sát bên trái
    [
      { x: -92, y: 332 }, { x: -78, y: 323 }, { x: -72, y: 287 }, { x: -58, y: 240 }, { x: -68, y: 228 }, { x: -82, y: 210 }, { x: -65, y: 182 }, { x: -52, y: 143 }, { x: -40, y: 95 },
      { x: -35, y: 50 }, { x: -42, y: 30 }, { x: -60, y: 22 }, { x: -86, y: 25 }, { x: -87, y: 48 }, { x: -68, y: 62 }, { x: -66, y: 92 }, { x: -73, y: 140 }, { x: -90, y: 165 }, { x: -110, y: 180 },
      { x: -122, y: 250 }, { x: -110, y: 315 },
    ],
  ],
  fringe: [[{ x: 5, y: 496 }, { x: 16, y: 490 }, { x: 21, y: 470 }, { x: 9, y: 462 }, { x: 4, y: 454 }, { x: -8, y: 449 }, { x: -19, y: 453 }, { x: -21, y: 465 }, { x: -15, y: 479 }, { x: -6, y: 490 }]],
  green: [[{ x: 5, y: 493 }, { x: 13, y: 488 }, { x: 18, y: 471 }, { x: 7, y: 465 }, { x: 2, y: 457 }, { x: -8, y: 452 }, { x: -16, y: 455 }, { x: -18, y: 465 }, { x: -12, y: 477 }, { x: -4, y: 487 }]],
  bunkers: [
    [{ x: 7, y: 453 }, { x: 8, y: 460 }, { x: 13, y: 463 }, { x: 18, y: 461 }, { x: 18, y: 451 }, { x: 13, y: 446 }, { x: 8, y: 448 }],
    [{ x: 22, y: 456 }, { x: 24, y: 463 }, { x: 28, y: 463 }, { x: 30, y: 455 }, { x: 32, y: 447 }, { x: 28, y: 442 }, { x: 21, y: 443 }, { x: 20, y: 449 }],
    [{ x: -14, y: 272 }, { x: -9, y: 269 }, { x: -9, y: 258 }, { x: -15, y: 246 }, { x: -24, y: 246 }, { x: -28, y: 253 }, { x: -20, y: 260 }, { x: -18, y: 268 }],
    [{ x: -30, y: 238 }, { x: -22, y: 238 }, { x: -13, y: 241 }, { x: -11, y: 233 }, { x: -14, y: 226 }, { x: -21, y: 228 }, { x: -29, y: 232 }],
    [{ x: -46, y: 66 }, { x: -40, y: 75 }, { x: -32, y: 72 }, { x: -31, y: 60 }, { x: -40, y: 59 }],
  ],
  water: [[{ x: -69, y: 70 }, { x: -73, y: 110 }, { x: -84, y: 144 }, { x: -104, y: 160 }, { x: -128, y: 160 }, { x: -136, y: 90 }, { x: -130, y: 5 }, { x: -98, y: -20 }, { x: -92, y: 42 }, { x: -78, y: 54 }]],
  trees: [
    [{ x: -22, y: -26 }, { x: -11, y: -26 }, { x: -11, y: 40 }, { x: -7, y: 90 }, { x: -12, y: 128 }, { x: -26, y: 150 }, { x: -28, y: 205 }, { x: -36, y: 225 }, { x: -44, y: 236 }, { x: -43, y: 212 }, { x: -36, y: 165 }, { x: -24, y: 110 }, { x: -21, y: 40 }],
    [{ x: 17, y: -28 }, { x: 22, y: 35 }, { x: 33, y: 82 }, { x: 40, y: 120 }, { x: 43, y: 160 }, { x: 52, y: 200 }, { x: 62, y: 238 }, { x: 68, y: 222 }, { x: 58, y: 188 }, { x: 48, y: 148 }, { x: 40, y: 108 }, { x: 28, y: 52 }, { x: 21, y: 0 }],
    [{ x: 20, y: 318 }, { x: 31, y: 318 }, { x: 43, y: 298 }, { x: 47, y: 276 }, { x: 40, y: 276 }, { x: 32, y: 294 }, { x: 21, y: 306 }],
    [{ x: -46, y: 394 }, { x: -32, y: 412 }, { x: -24, y: 416 }, { x: -20, y: 404 }, { x: -13, y: 390 }, { x: -16, y: 379 }, { x: -30, y: 381 }, { x: -44, y: 385 }],
    [{ x: -34, y: 367 }, { x: -26, y: 366 }, { x: -26, y: 334 }, { x: -34, y: 334 }],
    [{ x: -42, y: 309 }, { x: -33, y: 309 }, { x: -33, y: 292 }, { x: -41, y: 291 }],
    [{ x: 31, y: 419 }, { x: 46, y: 424 }, { x: 50, y: 409 }, { x: 37, y: 391 }, { x: 31, y: 399 }],
    [{ x: -38, y: 507 }, { x: -20, y: 514 }, { x: -7, y: 508 }, { x: -11, y: 498 }, { x: -30, y: 491 }, { x: -41, y: 480 }],
    [{ x: 60, y: 398 }, { x: 76, y: 392 }, { x: 100, y: 382 }, { x: 96, y: 366 }, { x: 74, y: 362 }, { x: 62, y: 380 }],
    [{ x: 50, y: 516 }, { x: 74, y: 516 }, { x: 74, y: 502 }, { x: 54, y: 501 }],
  ],
  paths: [
    [{ x: -37, y: -45 }, { x: -26, y: -20 }, { x: -24, y: 0 }, { x: -24, y: 45 }, { x: -29, y: 95 }, { x: -45, y: 150 }, { x: -49, y: 180 }, { x: -50, y: 225 }, { x: -54, y: 262 }, { x: -48, y: 330 }, { x: -48, y: 360 }, { x: -56, y: 385 }, { x: -68, y: 410 }, { x: -69, y: 450 }, { x: -65, y: 510 }, { x: 10, y: 518 }, { x: 34, y: 512 }, { x: 42, y: 495 }, { x: 43, y: 466 }, { x: 52, y: 455 }, { x: 52, y: 416 }, { x: 44, y: 395 }, { x: 40, y: 365 }, { x: 35, y: 340 }, { x: 40, y: 300 }, { x: 53, y: 257 }, { x: 58, y: 232 }, { x: 54, y: 210 }, { x: 42, y: 180 }, { x: 34, y: 140 }, { x: 30, y: 112 }, { x: 20, y: 70 }, { x: 13, y: 30 }, { x: 9, y: -10 }, { x: 5, y: -45 }],
    [{ x: 165, y: -30 }, { x: 125, y: 90 }, { x: 92, y: 187 }, { x: 77, y: 230 }, { x: 64, y: 275 }, { x: 50, y: 330 }, { x: 52, y: 350 }, { x: 74, y: 372 }, { x: 72, y: 392 }, { x: 52, y: 416 }],
  ],
  range: [{ x: 16, y: -40 }, { x: 22, y: 0 }, { x: 45, y: 117 }, { x: 68, y: 190 }, { x: 80, y: 187 }, { x: 125, y: 75 }, { x: 95, y: -30 }],
  outsideTrees: 0.12,
  labelsLeft: 62,
  elevation: [{ y: 0, z: 0 }],
  greenSlope: { x: 0.006, y: -0.014 },
};

/** Một hố trên sơ đồ: đường đánh từ tee vàng qua các điểm ngắm tới cờ, và ba bệ tee còn lại từ xa tới gần (điểm ảnh) */
type Plan = { n: number; par: number; yards: number; index: number; line: [number, number][]; tees: [number, number][]; side: 1 | -1; about: string };

const PLANS_A: Plan[] = [
  { n: 2, par: 4, yards: 449, index: 5, side: 1, line: [[533, 644.6], [483, 451.4], [476.5, 318]], tees: [[528, 626], [517, 611], [512.5, 588]], get about() { return tr('Hồ dài bên trái chỗ bóng rơi, bunker hai bên khi còn chừng 150 yard.'); } },
  { n: 3, par: 4, yards: 381, index: 7, side: -1, line: [[401, 443.4], [380, 249.4], [311, 177]], tees: [[399, 427], [412, 409], [416, 387.5]], get about() { return tr('Phát bóng dọc mép hồ rồi rẽ trái. Bunker chờ ở góc cua và trước green.'); } },
  { n: 4, par: 3, yards: 188, index: 8, side: 1, line: [[281.5, 249], [245.2, 114.7]], tees: [[277, 236], [272, 220], [270, 202]], get about() { return tr('Par 3 qua hồ, bunker trước và sau green.'); } },
  { n: 5, par: 5, yards: 543, index: 2, side: -1, line: [[295, 116], [454, 229.4], [614.7, 292.2], [653, 296]], tees: [[315.5, 125.6], [341.7, 138], [357, 161]], get about() { return tr('Hố dài nhất. Biên sân chạy suốt bên trái, bunker nằm ở mọi chặng bóng rơi.'); } },
  { n: 6, par: 3, yards: 199, index: 6, side: 1, line: [[634, 336], [555, 459.5]], tees: [[618.5, 339], [596, 342], [569, 352]], get about() { return tr('Par 3 dài qua hồ lớn, bunker bao quanh green.'); } },
  { n: 7, par: 4, yards: 383, index: 9, side: -1, line: [[551.4, 540], [669.6, 382], [734, 323.4]], tees: [[569.6, 522.6], [580, 510], [588, 497.6]], get about() { return tr('Bunker bên trái chỗ bóng rơi, hai bunker trước bên phải green.'); } },
  { n: 8, par: 4, yards: 480, index: 1, side: 1, line: [[785.8, 327.2], [663.6, 465], [609.6, 585], [577.4, 613]], tees: [[793.5, 342], [781, 360], [764, 380]], get about() { return tr('Hố khó nhất. Fairway hẹp có bunker hai bên, biên sân sát bên trái, ba bunker chắn trước green.'); } },
  { n: 9, par: 5, yards: 539, index: 4, side: -1, line: [[427, 658.6], [525, 832], [634.6, 919], [665.8, 975.8]], tees: [[437.5, 672.6], [449.4, 689], [460, 706]], get about() { return tr('Hồ lớn bên phải suốt nửa sau, nhiều bunker nhỏ quanh green.'); } },
];

const PLANS_B: Plan[] = [
  { n: 1, par: 5, yards: 506, index: 5, side: 1, line: [[840.5, 651.5], [663.4, 525.7], [574.6, 346.3], [556.5, 283.5]], tees: [[819, 642], [798, 629], [779, 621]], get about() { return tr('Hố dài và gần như thẳng. Bunker bên phải chỗ bóng rơi, green có nhiều bunker bao quanh.'); } },
  { n: 2, par: 3, yards: 190, index: 7, side: -1, line: [[505.4, 332.7], [552.5, 501]], tees: [[508, 345], [509, 363], [513, 390]], get about() { return tr('Par 3, bunker hai bên đường vào green và thêm một bunker phía sau bên phải.'); } },
  { n: 3, par: 4, yards: 402, index: 8, side: 1, line: [[586.4, 537.3], [432.6, 702.3], [355.6, 824.7]], tees: [[574, 554], [568, 570], [557, 587]], get about() { return tr('Biên sân chạy suốt bên trái. Ba bunker bên trái chỗ bóng rơi, bunker trước bên phải green.'); } },
  { n: 4, par: 4, yards: 344, index: 9, side: -1, line: [[354.4, 895.3], [201.5, 725.5], [120.3, 684]], tees: [[340.7, 882], [324, 866], [303, 851]], get about() { return tr('Biên sân và cụm bunker nằm bên trái chỗ bóng rơi. Gần green có bunker bên phải.'); } },
  { n: 5, par: 3, yards: 189, index: 6, side: 1, line: [[134.3, 609], [290.7, 683]], tees: [[150, 619], [166, 630], [184, 639]], get about() { return tr('Par 3 qua mép hồ. Nước ở phía trước và bên trái green, bunker bên phải.'); } },
  { n: 6, par: 4, yards: 385, index: 3, side: -1, line: [[305.6, 788.3], [438.5, 598.5], [466.4, 473.7]], tees: [[319, 782], [333, 765], [345, 747]], get about() { return tr('Hồ bên trái ngay sau tee. Hai bunker chắn cuối fairway, ba bunker quanh green.'); } },
  { n: 7, par: 4, yards: 370, index: 2, side: 1, line: [[484.3, 347], [359.5, 563.5], [246.6, 590.7]], tees: [[478, 361], [467, 378], [454, 407]], get about() { return tr('Hồ lớn suốt bên phải tới sát green, fairway vòng sang phải theo mép hồ.'); } },
  { n: 8, par: 5, yards: 615, index: 4, side: -1, line: [[158, 576], [356.4, 426.3], [494.4, 258.7], [552, 169.5]], tees: [[177, 569], [188, 549], [204, 531]], get about() { return tr('Hố dài nhất sân. Phát bóng qua mép hồ, sau đó bunker nằm rải hai bên tới green.'); } },
  { n: 9, par: 4, yards: 447, index: 1, side: 1, line: [[596, 229.5], [706.7, 444], [844, 556.5]], tees: [[604, 249], [617, 273], [632, 303]], get about() { return tr('Hố khó nhất đường B. Hồ dài bên trái từ giữa hố tới sát green, bunker nhỏ sau hồ.'); } },
];

const PLANS_C: Plan[] = [
  { n: 1, par: 4, yards: 381, index: 5, side: 1, line: [[176, 747], [376, 672], [483, 635]], tees: [[193, 746], [237, 734], [282, 723]], get about() { return tr('Hồ và dải bunker dài chạy dọc bên trái. Bunker trước bên trái green.'); } },
  { n: 2, par: 4, yards: 381, index: 2, side: -1, line: [[452, 585.5], [664, 480.7], [721.5, 400]], tees: [[474, 582], [494, 577], [565, 565]], get about() { return tr('Hồ sát bên trái từ tee tới green, fairway hẹp. Bunker bên phải đường vào green.'); } },
  { n: 3, par: 4, yards: 350, index: 8, side: 1, line: [[809, 382], [609.5, 287], [531, 266.5]], tees: [[793, 375], [778, 365], [746, 348]], get about() { return tr('Hồ bên trái. Ba bunker bên phải khi gần green, dải bunker dọc mép trái green.'); } },
  { n: 4, par: 4, yards: 385, index: 9, side: -1, line: [[578, 204], [773, 310], [876, 343]], tees: [[587, 214], [605, 215], [620, 217]], get about() { return tr('Bunker bên trái chỗ bóng rơi. Sau green là dải bunker rồi tới hồ.'); } },
  { n: 5, par: 3, yards: 141, index: 3, side: 1, line: [[858, 274], [975, 264]], tees: [[874, 290], [894, 257], [910, 246]], get about() { return tr('Par 3 vào green đảo, bốn phía là nước. Bunker trước bên phải green.'); } },
  { n: 6, par: 4, yards: 335, index: 7, side: -1, line: [[1010, 287.5], [884, 462], [825, 511]], tees: [[1016, 309], [1035, 369], [1003, 410]], get about() { return tr('Phát bóng qua hồ. Bunker hai bên đường vào green, thêm bunker ở hai mép green.'); } },
  { n: 7, par: 4, yards: 422, index: 1, side: 1, line: [[828, 379], [690, 562], [560, 625.5]], tees: [[818, 400], [807, 416], [772, 469]], get about() { return tr('Hố khó nhất đường C. Fairway vòng sang phải, bunker bên trái đường vào green.'); } },
  { n: 8, par: 5, yards: 521, index: 6, side: -1, line: [[638, 646], [439, 715], [252, 804], [218, 801]], tees: [[621, 660], [599, 671], [577, 686]], get about() { return tr('Biên sân chạy suốt bên trái, có dãy bunker giữa hố. Bunker hai bên trước green.'); } },
  { n: 9, par: 3, yards: 167, index: 4, side: 1, line: [[70, 918], [174, 819.5]], tees: [[84, 900], [94, 886], [104, 869]], get about() { return tr('Par 3 trong góc hẹp, biên sân hai bên. Dải bunker dài từ trước tee tới mép phải green.'); } },
];

const MAPS = { a: { map: NINE_A, plans: PLANS_A }, b: { map: NINE_B, plans: PLANS_B }, c: { map: NINE_C, plans: PLANS_C } };
type Letter = keyof typeof MAPS;
const idOf = (letter: Letter, n: number) => `lb-${n}${letter}`;

const pairs = (flat: number[]): Pt[] => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2], y: flat[i * 2 + 1] }));
const TEES = [['Vàng', '#E9B824'], ['Xanh', '#1F5FBF'], ['Trắng', '#FFFFFF'], ['Đỏ', '#C62839']];

/** Đổi điểm ảnh trên sơ đồ sang yard của một hố: tee vàng ở gốc, cờ ở thẳng phía trên */
function toYards({ line, yards }: Plan): (p: Pt) => Pt {
  const [a, b] = [line[0], line[line.length - 1]];
  const long = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
  const straight = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy, k] = [(b[0] - a[0]) / straight, (b[1] - a[1]) / straight, yards / long];
  const r = (v: number) => Math.round(v * 10) / 10;
  return (p) => ({ x: r(((p.y - a[1]) * ux - (p.x - a[0]) * uy) * k), y: r(((p.x - a[0]) * ux + (p.y - a[1]) * uy) * k) });
}
const planOf = (id: string) => (Object.keys(MAPS) as Letter[]).flatMap((k) => MAPS[k].plans.filter((p) => idOf(k, p.n) === id))[0] as Plan | undefined;
/** Cho script vẽ bản đồ đặt đường xe điện, sân tập và nhà vào đúng chỗ */
export function placeOnHole(id: string, shapes: number[][]): Pt[][] {
  const plan = planOf(id);
  return plan ? shapes.map((s) => pairs(s).map(toYards(plan))) : [];
}

function build(letter: Letter, plan: Plan): Hole {
  const id = idOf(letter, plan.n);
  const { map } = MAPS[letter];
  const move = toYards(plan);
  const point = ([x, y]: [number, number]) => move({ x, y });
  const line = plan.line.map(point);
  const pin = line[line.length - 1];
  const xs = line.map((p) => p.x);
  // Đủ rộng để bản đồ kín màn hình điện thoại khi nhìn từ tee
  const mid = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  const frame = { x0: mid - 190, y0: -60, x1: mid + 190, y1: Math.ceil(pin.y) + 65 };
  const shapes = (list: number[][]) =>
    placeOnHole(id, list).filter((s) => s.some((p) => p.x > frame.x0 && p.x < frame.x1 && p.y > frame.y0 && p.y < frame.y1));
  const own = (s: Pt[]) => s.some((p) => Math.hypot(p.x - pin.x, p.y - pin.y) < 25);
  const greens = shapes(map.green);
  const green = greens.filter(own);
  /** Rìa green rộng chừng 3 yard */
  const grow = (s: Pt[]) => {
    const c = { x: s.reduce((n, p) => n + p.x, 0) / s.length, y: s.reduce((n, p) => n + p.y, 0) / s.length };
    return s.map((p) => {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      return { x: c.x + ((p.x - c.x) * (d + 3)) / d, y: c.y + ((p.y - c.y) * (d + 3)) / d };
    });
  };
  return {
    id,
    get name() { return tr('Long Biên {0}{1}', plan.n, letter.toUpperCase()); },
    index: plan.index,
    get about() { return plan.about; },
    par: plan.par,
    tees: [plan.line[0], ...plan.tees].map((p, i) => ({ get label() { return tr(TEES[i][0]); }, color: TEES[i][1], at: point(p) })),
    pin,
    path: line.slice(1, -1),
    frame,
    greenFrame: { x0: pin.x - 36, y0: pin.y - 36, x1: pin.x + 36, y1: pin.y + 36 },
    boundary: placeOnHole(id, [map.boundary])[0],
    fairway: shapes(map.fairway),
    // Green của hố bên cạnh tính như rìa green, vì luật không cho putt từ đó
    fringe: [...green.map(grow), ...greens.filter((s) => !own(s))],
    green,
    bunkers: shapes(map.bunkers),
    water: shapes(map.water),
    trees: shapes(map.trees),
    outsideTrees: 0.12,
    labelsLeft: 62,
    elevation: [{ y: 0, z: 0 }],
    greenSlope: { x: 0.006 * plan.side, y: -0.014 },
  };
}

/** Chín hố đường A theo thứ tự chơi. Hố 1A chỉnh tay kỹ hơn, các hố còn lại dựng từ sơ đồ */
export const LONG_BIEN_A: Hole[] = [LONG_BIEN_1A, ...PLANS_A.map((p) => build('a', p))];
export const LONG_BIEN_B: Hole[] = PLANS_B.map((p) => build('b', p));
export const LONG_BIEN_C: Hole[] = PLANS_C.map((p) => build('c', p));
