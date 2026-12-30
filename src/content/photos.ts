// Ảnh chụp minh họa trong app. Tất cả theo giấy phép CC BY 2.0: được dùng trong app nếu ghi tên tác giả (màn hình /credits).
// Thêm ảnh: chỉ dùng ảnh có giấy phép cho phép, ghi đủ `author` và `url`, tránh ảnh lộ mặt người.
import { tr } from '../i18n/core.ts';

export type Photo = { src: number; title: string; author: string; url: string };

const flickr = (path: string) => `https://www.flickr.com/photos/${path}`;
export const PHOTOS = {
  course: { src: require('../../assets/photos/course.webp'), title: 'Kalimpong E.P.T.A.', author: 'SouthAsiaGolf', url: flickr('46953122@N08/4459269963') },
  setup: { src: require('../../assets/photos/setup.webp'), title: '(4/365) :: Golf Thursdays', author: 'chispita_666', url: flickr('gusilu/2785690627') },
  turn: { src: require('../../assets/photos/turn.webp'), title: 'pic of the month', author: 'Mark Guadalupe', url: flickr('mak1e/7041723733') },
  impact: { src: require('../../assets/photos/impact.webp'), title: 'Urbanowicz_Krzysztof_GOLF', author: 'Krzysztof Urbanowicz', url: flickr('kurbanowicz/12758383654') },
  shortIron: { src: require('../../assets/photos/short-iron.webp'), title: 'golf', author: 'emmolos', url: flickr('66190607@N08/9225762578') },
  irons: { src: require('../../assets/photos/irons.webp'), title: '3 4 5 6 7 8 (137 / 365)', author: 'Casey Fleser', url: flickr('somegeekintn/3540891235') },
  hybrid: { src: require('../../assets/photos/hybrid.webp'), title: 'Urbanowicz_Krzysztof_GOLF', author: 'Krzysztof Urbanowicz', url: flickr('kurbanowicz/12758043605') },
  wood: { src: require('../../assets/photos/wood.webp'), title: 'Golf Club Against Ball', author: 'Wojciech Kulicki', url: flickr('wkulicki/4010582747') },
  driver: { src: require('../../assets/photos/driver.webp'), title: 'Ready to Fly', author: 'Phil Warren', url: flickr('soulnotes/13773490963') },
  tee: { src: require('../../assets/photos/tee.webp'), title: 'ゴルフラウンドデビュー', author: 'Takamorry', url: flickr('takamorry/4550827812') },
  finish: { src: require('../../assets/photos/finish.webp'), title: "That's a golf shot", author: 'Nano Debassige', url: flickr('ndebassige/9409276225') },
  half: { src: require('../../assets/photos/half.webp'), title: 'IMG_0008a', author: 'mrak75', url: flickr('mrak75/308244134') },
  chip: { src: require('../../assets/photos/chip.webp'), title: 'Wedge Shot', author: 'SteFou!', url: flickr('stephen-oung/6036357144') },
  pitch: { src: require('../../assets/photos/pitch.webp'), get title() { return tr('raté !'); }, author: 'OliBac', url: flickr('olibac/2759571123') },
  putting: { src: require('../../assets/photos/putting.webp'), title: 'GOLF_Shoes', author: 'Sergio Aguirre', url: flickr('sergiodjt/2415136918') },
  hole: { src: require('../../assets/photos/putt-1m.webp'), title: "My son's shot from the bunker yesterday", author: 'Doug Belshaw', url: flickr('dougbelshaw/17219449562') },
  lag: { src: require('../../assets/photos/lag.webp'), title: 'photo-1433800771917-8edb17f2ce64 (1)', get author() { return tr('Imágenes Gratis Online'); }, url: flickr('130481724@N06/18625378062') },
  water: { src: require('../../assets/photos/water.webp'), title: 'water hazard | gof course at Riviera Maya', author: 'dMap Travel Guide', url: flickr('dmap/3347102726') },
  flag: { src: require('../../assets/photos/flag.webp'), title: '18th @ Sherwood Country Club Golf Course', author: 'Alex Beattie', url: flickr('therubyring/19360095982') },
} satisfies Record<string, Photo>;

const LESSON: (keyof typeof PHOTOS)[] = ['course', 'setup', 'turn', 'impact', 'shortIron', 'irons', 'hybrid', 'wood', 'driver', 'chip', 'putting', 'water'];
export const lessonPhoto = (lesson: number): number => PHOTOS[LESSON[lesson - 1] ?? 'course'].src;

const DRILL: Record<string, keyof typeof PHOTOS> = {
  setup: 'setup',
  'half-swing': 'half',
  towel: 'impact',
  'short-iron': 'shortIron',
  'iron-7': 'irons',
  distance: 'flag',
  hybrid: 'hybrid',
  wood: 'wood',
  tee: 'tee',
  'driver-finish': 'finish',
  'chip-10': 'chip',
  'pitch-20': 'pitch',
  'putt-1m': 'hole',
  'lag-putt': 'lag',
};
/** Bài chưa có ảnh riêng thì dùng ảnh của buổi học */
export const drillPhoto = (drill: { id: string; lesson: number }): number => (DRILL[drill.id] ? PHOTOS[DRILL[drill.id]].src : lessonPhoto(drill.lesson));
