// Quyền Free và Premium ở phía app, hàm thuần (test: npm run test:academy).
// Giáo trình 5 cấp độ và thách đấu do máy chủ khóa. Buổi Newbie 4 đến 12 cũng vậy: app chỉ giữ tên buổi, tên bài và link video, phần còn lại là mục N-04 đến N-12 trên máy chủ.
// Bài nhanh và sân 2D nằm sẵn trong app, nên ở đó chỉ là khóa giao diện.
import type { Catalog } from './academyRules.ts';
import { tr } from '../i18n/core.ts';

/** Buổi Newbie mở miễn phí: từ 1 đến số này */
export const FREE_LESSONS = 3;
/** Mã trên máy chủ của buổi Newbie không nằm sẵn trong app; null là buổi có sẵn */
export const newbieItem = (lesson: number) => (lesson > FREE_LESSONS ? `N-${String(lesson).padStart(2, '0')}` : null);
/** Các mục này hiện ở khóa Newbie, không đếm và không liệt kê cùng giáo trình 5 cấp độ */
export const isNewbieItem = (id: string) => /^N-\d\d$/.test(id);
/** Một bài nhanh cho mỗi nhóm kỹ năng */
export const FREE_QUICK = ['setup', 'short-iron', 'hybrid', 'tee', 'chip-10', 'putt-1m'];
/** Ba hố chơi thử một mình */
export const FREE_HOLES = ['lb-1a', 'lb-2a', 'lb-3a'];

export const fullAccess = (c: Pick<Catalog, 'admin' | 'membersOnly' | 'until'>, now = Date.now()) => c.admin || !c.membersOnly || (!!c.until && Date.parse(c.until) > now);

/** Thứ người dùng vừa bấm, để popup nói đúng việc đó */
export type Paywall =
  | { kind: 'lesson' | 'drill'; title: string; level?: string; /** Mục tiêu hoặc nội dung xem trước */ goal?: string; photo?: number }
  | { kind: 'course' | 'duel' | 'progress' | 'plan'; title?: string; goal?: string };

export const KIND_LABEL: Record<Paywall['kind'], string> = {
  get lesson() { return tr('Bài học Premium'); },
  get drill() { return tr('Bài tập Premium'); },
  get course() { return tr('Chiến thuật Premium'); },
  get duel() { return tr('Thách đấu Premium'); },
  get progress() { return tr('Phân tích Premium'); },
  plan: 'ALOUIS Premium',
};
export const KIND_TITLE: Record<Exclude<Paywall['kind'], 'lesson' | 'drill'>, string> = {
  get course() { return tr('Chơi trọn 27 hố sân Long Biên'); },
  get duel() { return tr('Thách đấu cùng bạn golf'); },
  get progress() { return tr('Phân tích kỹ năng của bạn'); },
  get plan() { return tr('Chơi thông minh hơn, tiến bộ mỗi ngày'); },
};
/** 1 đến 3 lợi ích cụ thể, chỉ nói những gì app đang có */
export const BENEFITS: Record<Paywall['kind'], string[]> = {
  get lesson() { return [tr('Toàn bộ bài học của 5 cấp độ, từ Newbie tới Expert'), tr('Sửa lỗi, tips, tình huống và chuyên luận đi kèm'), tr('Gợi ý bài nên học tiếp theo kết quả của bạn')]; },
  get drill() { return [tr('Toàn bộ bài tập có mức đạt cho từng kỹ năng'), tr('Chấm kết quả sau mỗi phiên và lưu lịch sử'), tr('Gợi ý bài cần tập lại khi chưa đạt')]; },
  get course() { return [tr('Cả ba đường A, B, C của sân Long Biên'), tr('Vòng 9 hố có tổng kết từng hố'), tr('Strategy IQ tính trên mọi hố đã chơi')]; },
  get duel() { return [tr('Tạo và nhận thách đấu trên sân 2D hoặc bằng bài tập'), tr('Từ 2 đến 4 người, cùng điều kiện gió và túi gậy'), tr('Xem lại lịch sử thi đấu')]; },
  get progress() { return [tr('Biểu đồ sáu kỹ năng, so với tháng trước'), tr('Chỉ ra kỹ năng nên ưu tiên và bài tập phù hợp'), tr('Lộ trình tới mốc điểm bạn đang theo')]; },
  get plan() { return [tr('Toàn bộ bài học của 5 cấp độ, từ Newbie tới Expert'), tr('Toàn bộ bài tập có mức đạt cho từng kỹ năng'), tr('Trọn sân Long Biên và thách đấu cùng bạn golf')]; },
};

export type CompareRow = { name: string; free: string; premium: string };
/** Bảng so sánh, theo Phụ lục A của FRD Go Live V3. Chỉ ghi tính năng đã có trong app */
export const COMPARE = (): CompareRow[] => [
  { name: tr('Bản tin, video và video ngắn'), free: tr('Xem, lưu và chia sẻ'), premium: tr('Như Free') },
  { name: tr('Tips'), free: tr('Mẹo hôm nay, mỗi ngày một mẹo'), premium: tr('Toàn bộ tips') },
  { name: tr('Bài học 5 cấp độ'), free: tr('3 buổi Newbie đầu và 3 bài mẫu ở mỗi cấp Break 100, Break 90, Break 80, Expert'), premium: tr('Toàn bộ bài đã phát hành') },
  { name: tr('Bài tập'), free: tr('1 bài cơ bản mỗi nhóm kỹ năng, có ghi kết quả'), premium: tr('Toàn bộ bài tập, mức đạt và lịch sử') },
  { name: tr('Chiến thuật 2D'), free: tr('3 hố chơi thử một mình'), premium: tr('Toàn bộ các hố, vòng 9 hố') },
  { name: tr('Bạn bè'), free: tr('Hồ sơ, kết bạn và chia sẻ'), premium: tr('Thêm tạo và nhận thách đấu, lịch sử thi đấu') },
  { name: tr('Tiến độ'), free: tr('Xem kết quả đã ghi'), premium: tr('Thêm phân tích kỹ năng và gợi ý bài học') },
  { name: tr('Quốc gia và ngôn ngữ'), free: tr('Tất cả lựa chọn'), premium: tr('Tất cả lựa chọn') },
  { name: tr('Dữ liệu của bạn'), free: tr('Xem, sửa và xóa'), premium: tr('Như Free, và vẫn còn khi hết hạn gói') },
];
