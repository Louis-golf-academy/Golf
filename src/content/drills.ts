// Bài tập đo được bằng số, lấy từ khung "KPI ĐỀ XUẤT" của giáo trình (test: npm run test:coach).
// Sửa mức đạt: đổi `target` và `of`. Không đổi `id`, vì kết quả học viên đã ghi gắn với mã này.
import { tr } from '../i18n/core.ts';


export type Skill = 'base' | 'iron' | 'wood' | 'driver' | 'short' | 'putt';
export const SKILLS: { key: Skill; label: string }[] = [
  { key: 'putt', label: 'Putting' },
  { key: 'short', label: 'Short game' },
  { key: 'iron', get label() { return tr('Gậy sắt'); } },
  { key: 'driver', label: 'Driver' },
  { key: 'wood', get label() { return tr('Hybrid và gỗ'); } },
  { key: 'base', get label() { return tr('Nền tảng swing'); } },
];

export type Drill = {
  id: string;
  /** Buổi học dạy kỹ năng này */
  lesson: number;
  title: string;
  /** Cách tập và cách đếm */
  how: string;
  /** Đạt khi được ít nhất `target` trong `of` lần */
  target: number;
  of: number;
  /** Thứ được đếm, ví dụ "bóng lên green" */
  unit: string;
  /** Có nhóm kỹ năng thì hiện trong phần tự luyện; không có thì chỉ dùng để chấm KPI của buổi học */
  skill?: Skill;
  minutes?: number;
  gear?: string;
  /** Bài và mức đạt không có trong giáo trình, do app đề xuất */
  suggested?: boolean;
};

export const DRILLS: Drill[] = [
  { id: 'clubs', lesson: 1, get title() { return tr('Nhận diện nhóm gậy'); }, get how() { return tr('Gọi tên và nói chức năng của từng nhóm gậy.'); }, target: 5, of: 6, get unit() { return tr('nhóm đúng'); } },
  { id: 'scoring', lesson: 1, get title() { return tr('Tính điểm'); }, get how() { return tr('Tự tính điểm cho 4 tình huống, kể cả gậy phạt.'); }, target: 3, of: 4, get unit() { return tr('câu đúng'); } },
  { id: 'setup', lesson: 2, skill: 'base', minutes: 15, gear: 'PW', get title() { return tr('Setup đủ 6 mục'); }, get how() { return tr('Bước ra rồi setup lại 10 lần. Tính lần nào đúng cả grip, aim, stance, vị trí bóng, posture và cân bằng.'); }, target: 8, of: 10, get unit() { return tr('lần đủ 6 mục'); } },
  { id: 'turn', lesson: 3, get title() { return tr('Xoay hai chiều'); }, get how() { return tr('Xoay chậm về hai phía, dừng ở finish. Tính lần nào kết thúc còn cân bằng.'); }, target: 8, of: 10, get unit() { return tr('lần cân bằng'); } },
  { id: 'half-swing', lesson: 4, skill: 'base', minutes: 20, gear: 'PW', get title() { return tr('Half swing bóng bay tiến'); }, get how() { return tr('Đánh 10 bóng half swing. Tính bóng nào bay về phía trước.'); }, target: 7, of: 10, get unit() { return tr('bóng tiến'); } },
  { id: 'towel', lesson: 4, skill: 'base', minutes: 15, get gear() { return tr('PW và một chiếc khăn'); }, get title() { return tr('Tránh khăn sau bóng'); }, get how() { return tr('Đặt khăn sau bóng, đánh 10 bóng half swing. Tính lần nào gậy không chạm khăn.'); }, target: 7, of: 10, get unit() { return tr('lần tránh khăn'); } },
  { id: 'half-finish', lesson: 4, title: 'Finish half swing', get how() { return tr('Tính lần nào giữ được finish ổn định sau cú đánh.'); }, target: 8, of: 10, get unit() { return tr('finish ổn'); } },
  { id: 'short-iron', lesson: 5, skill: 'iron', minutes: 15, get gear() { return tr('PW, sắt 9, sắt 8'); }, get title() { return tr('Sắt ngắn bóng bay tiến'); }, get how() { return tr('Đánh 10 bóng sắt ngắn vừa sức. Tính bóng nào bay về phía trước.'); }, target: 7, of: 10, get unit() { return tr('bóng tiến'); } },
  { id: 'iron-finish', lesson: 5, get title() { return tr('Finish sắt ngắn'); }, get how() { return tr('Tính lần nào kết thúc còn cân bằng.'); }, target: 8, of: 10, get unit() { return tr('finish cân bằng'); } },
  { id: 'iron-7', lesson: 6, skill: 'iron', minutes: 15, get gear() { return tr('Sắt 7'); }, get title() { return tr('Sắt 7 bóng bay tiến'); }, get how() { return tr('Đánh 10 bóng sắt 7 vừa sức. Tính bóng nào bay về phía trước.'); }, target: 6, of: 10, get unit() { return tr('bóng tiến'); } },
  { id: 'distance', lesson: 6, skill: 'iron', minutes: 30, get gear() { return tr('Gậy sắt và wedge'); }, get title() { return tr('Kiểm soát khoảng cách 100⁠–⁠150 yard'); }, get how() { return tr('Chọn một đích trong khoảng 100–150 yard và đánh 10 bóng. Tính bóng nào dừng cách đích không quá 10 yard.'); }, target: 5, of: 10, get unit() { return tr('bóng gần đích'); }, suggested: true },
  { id: 'hybrid', lesson: 7, skill: 'wood', minutes: 15, gear: 'Hybrid', get title() { return tr('Hybrid từ lie tốt'); }, get how() { return tr('Đánh 10 bóng hybrid từ lie tốt. Tính bóng nào còn chơi tiếp được.'); }, target: 6, of: 10, get unit() { return tr('bóng chơi được'); } },
  { id: 'wood', lesson: 8, skill: 'wood', minutes: 15, get gear() { return tr('Gỗ 5 hoặc 7'); }, get title() { return tr('Fairway wood ở lie dễ'); }, get how() { return tr('Đánh 10 bóng gỗ từ lie dễ. Tính bóng nào bay về phía trước.'); }, target: 5, of: 10, get unit() { return tr('bóng tiến'); } },
  { id: 'tee', lesson: 9, skill: 'driver', minutes: 15, get gear() { return tr('Driver hoặc gậy thay thế'); }, get title() { return tr('Phát bóng vào vùng chơi được'); }, get how() { return tr('Chọn hành lang rộng 40–50 yard và phát 10 bóng. Tính bóng nào nằm trong hành lang.'); }, target: 6, of: 10, get unit() { return tr('bóng vào vùng'); } },
  { id: 'driver-finish', lesson: 9, skill: 'driver', minutes: 10, gear: 'Driver', get title() { return tr('Finish cân bằng với driver'); }, get how() { return tr('Phát 10 bóng, giữ finish 3 giây. Tính lần nào còn cân bằng.'); }, target: 8, of: 10, get unit() { return tr('finish cân bằng'); } },
  { id: 'chip-10', lesson: 10, skill: 'short', minutes: 15, gear: 'PW', title: 'Chip 10 yard', get how() { return tr('Chip 10 bóng từ lie tốt, cách green 10 yard. Tính bóng nào dừng trên green.'); }, target: 7, of: 10, get unit() { return tr('bóng lên green'); } },
  { id: 'pitch-20', lesson: 10, skill: 'short', minutes: 15, get gear() { return tr('SW hoặc PW'); }, title: 'Pitch 20 yard', get how() { return tr('Pitch 10 bóng, carry 20 yard. Tính bóng nào rơi trong vòng bán kính 5 yard quanh điểm đích.'); }, target: 5, of: 10, get unit() { return tr('bóng vào vùng rơi'); } },
  { id: 'putt-1m', lesson: 11, skill: 'putt', minutes: 15, gear: 'Putter', get title() { return tr('Putt 1 yard'); }, get how() { return tr('Putt 10 bóng cách lỗ 1 yard trên nền tương đối phẳng. Tính bóng vào lỗ.'); }, target: 7, of: 10, get unit() { return tr('bóng vào lỗ'); } },
  { id: 'lag-putt', lesson: 11, skill: 'putt', minutes: 15, gear: 'Putter', get title() { return tr('Lag putt 3, 6, 9 yard'); }, get how() { return tr('Putt 3 bóng ở mỗi mốc. Tính bóng dừng cách lỗ không quá 1 yard ở mốc 3 yard, 1,5 yard ở mốc 6 và 9 yard.'); }, target: 5, of: 9, get unit() { return tr('bóng vào vùng dừng'); } },
  { id: 'rules', lesson: 12, get title() { return tr('Tình huống luật'); }, get how() { return tr('Trả lời 10 tình huống luật thường gặp trên sân.'); }, target: 8, of: 10, get unit() { return tr('tình huống đúng'); } },
];

/** Phần KPI không đếm được bằng số, học viên tự tích */
export const CHECKS: { id: string; lesson: number; label: string }[] = [
  { id: 'safety', lesson: 1, get label() { return tr('Giữ an toàn trong suốt buổi tập'); } },
  { id: 'no-pain', lesson: 3, get label() { return tr('Không đau khi tập'); } },
  { id: 'pressure', lesson: 3, get label() { return tr('Phân biệt được áp lực và trọng tâm'); } },
  { id: 'carry-table', lesson: 5, get label() { return tr('Có bảng carry của ít nhất 2 gậy'); } },
  { id: 'drop-5-iron', lesson: 6, get label() { return tr('Biết khi nào bỏ sắt 5 để dùng hybrid'); } },
  { id: 'no-hybrid', lesson: 7, get label() { return tr('Nhận biết 2 tình huống không nên dùng hybrid'); } },
  { id: 'tee-fairway', lesson: 8, get label() { return tr('Hiểu khác biệt giữa đánh từ tee và fairway'); } },
  { id: 'bunker', lesson: 10, get label() { return tr('Đã làm quen bunker an toàn'); } },
  { id: 'pace', lesson: 12, get label() { return tr('Đạt an toàn và nhịp chơi (pace)'); } },
  { id: 'trusted-club', lesson: 12, get label() { return tr('Chọn được gậy tin cậy'); } },
];

export const drillOf = (id: string) => DRILLS.find((d) => d.id === id);
export const lessonDrills = (lesson: number) => DRILLS.filter((d) => d.lesson === lesson);
export const lessonChecks = (lesson: number) => CHECKS.filter((c) => c.lesson === lesson);
