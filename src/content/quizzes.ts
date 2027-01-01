// Câu hỏi kiểm tra cuối mỗi buổi miễn phí, soạn theo nội dung giáo trình V4. Buổi 4 đến 12 nằm trên máy chủ cùng bài học (mục N-04 đến N-12).
import { tr } from '../i18n/core.ts';

export type Question = { q: string; options: string[]; answer: number; explain: string };

export const PASS_SCORE = 3; // đạt khi đúng ít nhất 3/4 câu

export const quizzes: Record<number, Question[]> = {
  1: [
    {
      get q() { return tr('Hố par 4, bạn đánh tổng cộng 5 gậy. Điểm của hố là gì?'); },
      options: ['Par', 'Bogey', 'Birdie', 'Double bogey'],
      answer: 1,
      get explain() { return tr('Bogey là nhiều hơn par 1 gậy.'); },
    },
    {
      get q() { return tr('Phát bóng OB rồi chơi lại từ tee theo stroke-and-distance. Cú đánh lại là gậy thứ mấy?'); },
      get options() { return [tr('Gậy thứ 2'), tr('Gậy thứ 3'), tr('Gậy thứ 4')]; },
      answer: 1,
      get explain() { return tr('Cú phát đầu là gậy 1, cộng 1 gậy phạt, nên cú đánh lại là gậy thứ 3.'); },
    },
    {
      get q() { return tr('Theo luật, tối đa bao nhiêu gậy được mang trong một vòng?'); },
      options: ['12', '14', '16'],
      answer: 1,
      get explain() { return tr('Luật giới hạn tối đa 14 gậy trong vòng.'); },
    },
    {
      get q() { return tr('Bóng có nguy cơ bay về phía người khác. Bạn cần làm gì?'); },
      get options() { return [tr('Im lặng quan sát'), tr('Hô "Fore" ngay'), tr('Đánh tiếp bóng khác')]; },
      answer: 1,
      get explain() { return tr('Hô Fore ngay khi bóng có nguy cơ hướng về người khác.'); },
    },
  ],
  2: [
    {
      get q() { return tr('Với golfer thuận tay phải, tay nào là tay lead (tay trên)?'); },
      get options() { return [tr('Tay trái'), tr('Tay phải')]; },
      answer: 0,
      get explain() { return tr('Tay trái là tay trên (lead), tay phải là tay dưới (trail).'); },
    },
    {
      get q() { return tr('"Strong grip" nghĩa là gì?'); },
      get options() { return [tr('Bóp cán thật chặt'), tr('Hai tay xoay tương đối về phía trail trên cán'), tr('Hai ngón út đan vào nhau')]; },
      answer: 1,
      get explain() { return tr('Strong/weak là vị trí tay trên cán, không phải lực bóp. Lực cầm khoảng 4–5/10.'); },
    },
    {
      get q() { return tr('Khi gập người vào tư thế posture, động tác đúng là gì?'); },
      get options() { return [tr('Gù lưng để cúi xuống bóng'), tr('Gập từ khớp hông, đưa mông ra sau, gối mềm'), tr('Ngồi xổm thấp, gối gập sâu')]; },
      answer: 1,
      get explain() { return tr('Gập từ khớp hông như đưa mông ra sau, không gù lưng, gối mềm, tay thả dưới vai.'); },
    },
    {
      get q() { return tr('Aim và alignment khác nhau thế nào?'); },
      get options() { return [tr('Giống nhau'), tr('Aim là hướng mặt gậy; alignment là đường chân, hông, vai'), tr('Aim là đường chân; alignment là hướng mặt gậy')]; },
      answer: 1,
      get explain() { return tr('Aim là hướng mặt gậy. Alignment là đường chân, hông, vai, thường song song và nằm bên trái đường mục tiêu (thuận phải).'); },
    },
  ],
  3: [
    {
      get q() { return tr('Khi backswing (golfer thuận phải), ngực quay về phía nào?'); },
      get options() { return [tr('Về phía trail (phải)'), tr('Về phía lead (trái)'), tr('Không quay, chỉ tay di chuyển')]; },
      answer: 0,
      get explain() { return tr('Backswing: ngực quay về trail, chậu quay một phần. Downswing và qua bóng: quay về lead.'); },
    },
    {
      get q() { return tr('Áp lực chân và trọng tâm cơ thể có giống nhau không?'); },
      get options() { return [tr('Giống nhau hoàn toàn'), tr('Khác nhau: áp lực là lực lên mặt đất, trọng tâm là phân bố khối lượng')]; },
      answer: 1,
      get explain() { return tr('Có thể tăng áp lực chân trước khi đầu hoặc thân di chuyển nhiều.'); },
    },
    {
      get q() { return tr('Khi tập xoay, nếu chỉ thấy căng ở thắt lưng thì nên làm gì?'); },
      get options() { return [tr('Xoay mạnh hơn cho quen'), tr('Giảm biên độ và kiểm tra hông có xoay hay không'), tr('Khóa hông lại')]; },
      answer: 1,
      get explain() { return tr('Không cố vặn thắt lưng tới giới hạn; xoay golf có sự tham gia của hông và cột sống ngực.'); },
    },
    {
      get q() { return tr('Trình tự tăng tốc "từ gần thân đến xa" (chậu, thân, tay, gậy) nên hiểu thế nào?'); },
      get options() { return [tr('Là mệnh lệnh phải giật hông thật mạnh'), tr('Là xu hướng quan sát được, không phải lệnh cố tạo ra'), tr('Chỉ áp dụng cho golfer chuyên nghiệp')]; },
      answer: 1,
      get explain() { return tr('Mục tiêu người mới là phối hợp nhịp, khả năng xoay và điểm tiếp xúc.'); },
    },
  ],
};
