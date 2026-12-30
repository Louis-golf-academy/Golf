// Câu hỏi kiểm tra cuối mỗi buổi, soạn theo nội dung giáo trình V4.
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
  4: [
    {
      get q() { return tr('Với sắt đánh từ nền phẳng, thứ tự tiếp xúc mong muốn là gì?'); },
      get options() { return [tr('Đất rồi bóng'), tr('Bóng rồi đất ở phía mục tiêu'), tr('Chỉ chạm bóng, không chạm đất')]; },
      answer: 1,
      get explain() { return tr('Low point nằm phía mục tiêu so với bóng khi góc tấn công đi xuống.'); },
    },
    {
      get q() { return tr('Khi strike gần tâm, yếu tố nào ảnh hưởng lớn nhất đến hướng bóng xuất phát?'); },
      get options() { return ['Club path', tr('Face angle (hướng mặt gậy)'), tr('Chiều cao tee')]; },
      answer: 1,
      get explain() { return tr('Face ảnh hưởng lớn tới hướng xuất phát; face-to-path liên quan chiều cong.'); },
    },
    {
      get q() { return tr('Bóng bay thẳng nhưng lệch hẳn sang phải (thuận phải) gọi là gì?'); },
      options: ['Pull', 'Push', 'Hook'],
      answer: 1,
      get explain() { return tr('Push thẳng phải, pull thẳng trái, slice cong mạnh phải, hook cong mạnh trái.'); },
    },
    {
      get q() { return tr('Khi nào nên tăng từ swing ngang hông lên 3/4?'); },
      get options() { return [tr('Ngay buổi đầu'), tr('Khi đánh được khoảng 7/10 bóng tiến rõ và giữ thăng bằng'), tr('Khi bóng bay xa hơn bạn tập')]; },
      answer: 1,
      get explain() { return tr('Không tăng đồng thời tốc độ và biên độ; mất contact hai cú liên tiếp thì lùi một mức.'); },
    },
  ],
  5: [
    {
      get q() { return tr('Carry là gì?'); },
      get options() { return [tr('Tổng quãng đường kể cả lăn'), tr('Đoạn bóng bay đến lần chạm đất đầu tiên'), tr('Khoảng lăn sau khi chạm đất')]; },
      answer: 1,
      get explain() { return tr('Total = carry + đoạn lăn.'); },
    },
    {
      get q() { return tr('Nên chọn gậy theo khoảng cách nào?'); },
      get options() { return [tr('Cú xa nhất từng đánh'), tr('Trung vị carry và khoảng thường gặp của 10 bóng'), tr('Bảng khoảng cách của người dạy')]; },
      answer: 1,
      get explain() { return tr('Ghi carry mọi cú, kể cả cú lỗi; lấy trung vị và khoảng thường gặp.'); },
    },
    {
      get q() { return tr('Vị trí bóng khởi đầu cho PW, sắt 9, sắt 8 là ở đâu?'); },
      get options() { return [tr('Gần trung tâm stance'), tr('Sát gót chân lead'), tr('Lùi hẳn về chân trail')]; },
      answer: 0,
      get explain() { return tr('Bóng gần trung tâm; sắt 8 có thể hơi về lead nếu contact tốt hơn. Đặt quá lùi làm quỹ đạo thấp.'); },
    },
    {
      get q() { return tr('Khi sửa lỗi, nên thay đổi bao nhiêu biến mỗi nhóm 5 bóng?'); },
      get options() { return [tr('Một biến'), tr('Hai biến (grip và path)'), tr('Càng nhiều càng nhanh')]; },
      answer: 0,
      get explain() { return tr('Đổi một biến mỗi nhóm 5 bóng, không sửa grip và path đồng thời.'); },
    },
  ],
  6: [
    {
      get q() { return tr('Gậy học chính trong buổi 6 là gậy nào?'); },
      get options() { return [tr('Sắt 5'), tr('Sắt 7'), tr('Sắt 6')]; },
      answer: 1,
      get explain() { return tr('Sắt 7 là gậy học chính; sắt 6 và 5 là bài làm quen.'); },
    },
    {
      get q() { return tr('Sắt 5 có luôn đi xa hơn sắt 6 với người mới không?'); },
      get options() { return [tr('Có, luôn luôn'), tr('Không, contact kém có thể làm carry bằng hoặc ngắn hơn')]; },
      answer: 1,
      get explain() { return tr('Cán dài, loft thấp cần strike tốt và đủ tốc độ.'); },
    },
    {
      get q() { return tr('Nếu khó đưa bóng sắt 5 lên cao, nên làm gì?'); },
      get options() { return [tr('Lật cổ tay để xúc bóng'), tr('Thử tee thấp, swing 3/4 hoặc chọn hybrid loft phù hợp'), tr('Đánh mạnh hơn')]; },
      answer: 1,
      get explain() { return tr('Sắt dài không phải bài kiểm tra sức mạnh.'); },
    },
    {
      get q() { return tr('Khi nào coi một gậy là "đang học" và tránh dùng ở tình huống khó?'); },
      get options() { return [tr('Khi chưa có ít nhất 6/10 bóng tiến về vùng rộng trong lie tốt'), tr('Khi chưa đánh xa bằng bạn tập'), tr('Không bao giờ')]; },
      answer: 0,
      get explain() { return tr('Tránh dùng gậy đang học từ rough dày, dốc khó hay để vượt nước dài.'); },
    },
  ],
  7: [
    {
      get q() { return tr('Hybrid 4 có chắc chắn cùng carry với sắt 4 không?'); },
      get options() { return [tr('Có'), tr('Không, loft, chiều dài và cấu tạo thay đổi giữa các mẫu')]; },
      answer: 1,
      get explain() { return tr('Hãy thử gậy và ghi kết quả của chính mình.'); },
    },
    {
      get q() { return tr('Bóng chìm sâu trong rough, cỏ quấn cổ gậy. Lựa chọn hợp lý là gì?'); },
      get options() { return [tr('Dùng hybrid để đi xa'), tr('Chọn sắt hoặc wedge ngắn đánh thoát'), tr('Dùng driver')]; },
      answer: 1,
      get explain() { return tr('Đánh cú có xác suất thành công cao hơn.'); },
    },
    {
      get q() { return tr('Vị trí bóng khởi đầu cho hybrid trên fairway?'); },
      get options() { return [tr('Giữa đến hơi lead so với giữa stance'), tr('Sát gót lead như driver'), tr('Lùi về chân trail')]; },
      answer: 0,
      get explain() { return tr('Thường gần vị trí sắt trung/dài; không đặt bóng như driver theo thói quen.'); },
    },
    {
      get q() { return tr('Khi phát bóng bằng hybrid, tee nên cao thế nào?'); },
      get options() { return [tr('Cao như driver'), tr('Thấp, mô phỏng bóng nổi nhẹ trên cỏ'), tr('Không bao giờ dùng tee')]; },
      answer: 1,
      get explain() { return tr('Độ cao phụ thuộc đầu gậy, không dựng quá cao như driver.'); },
    },
  ],
  8: [
    {
      get q() { return tr('Với người mới, nên thử wood nào trước?'); },
      get options() { return ['Wood 3', tr('Wood 5 hoặc 7'), 'Driver']; },
      answer: 1,
      get explain() { return tr('Wood 3 thường khó đưa bóng lên từ fairway hơn; chỉ làm quen.'); },
    },
    {
      get q() { return tr('Đánh wood từ fairway, ý định tiếp xúc nên là gì?'); },
      get options() { return [tr('Đánh lên như driver'), tr('Chạm bóng sạch, lướt nhẹ mặt đất'), tr('Tạo divot sâu')]; },
      answer: 1,
      get explain() { return tr('AoA âm nhẹ hoặc gần ngang tùy điều kiện; không lật cổ tay để xúc.'); },
    },
    {
      get q() { return tr('Hố hẹp. Wood 3: 4/10 bóng chơi được; Wood 5: 7/10; hybrid: 8/10. Chọn gì hợp lý?'); },
      get options() { return [tr('Wood 3 vì xa nhất'), tr('Hybrid hoặc Wood 5')]; },
      answer: 1,
      get explain() { return tr('So carry trung vị và tỷ lệ chơi được, không dùng cú tốt nhất.'); },
    },
    {
      get q() { return tr('Đánh wood từ tee tốt nhưng từ cỏ thì không. Nên làm gì?'); },
      get options() { return [tr('Vẫn dùng wood ở fairway khó'), tr('Chưa dùng wood ở fairway khó; tập tee thấp và hạ dần'), tr('Đổi sang setup driver')]; },
      answer: 1,
      get explain() { return tr('Tee thấp không đồng nghĩa dùng setup driver.'); },
    },
  ],
  9: [
    {
      get q() { return tr('Chiều cao tee khởi đầu phổ biến cho driver?'); },
      get options() { return [tr('Bóng ngang mép trên mặt gậy'), tr('Khoảng nửa quả bóng cao hơn đỉnh mặt gậy'), tr('Càng cao càng tốt')]; },
      answer: 1,
      get explain() { return tr('Điều chỉnh theo thiết kế và strike; không tăng tee chỉ để tạo góc tấn công dương.'); },
    },
    {
      get q() { return tr('Vị trí bóng khởi đầu cho driver?'); },
      get options() { return [tr('Giữa stance'), tr('Gần phía trong gót chân lead'), tr('Ngoài mũi chân lead')]; },
      answer: 1,
      get explain() { return tr('Stance rộng hơn sắt, vẫn đủ xoay và chuyển tải.'); },
    },
    {
      get q() { return tr('Với driver, strike ở toe thường có xu hướng làm bóng cong về đâu (thuận phải)?'); },
      get options() { return [tr('Cong trái'), tr('Cong phải'), tr('Không ảnh hưởng')]; },
      answer: 0,
      get explain() { return tr('Do gear effect: toe thường cong trái, heel cong phải. Không chẩn đoán slice chỉ qua path.'); },
    },
    {
      get q() { return tr('Cú 160 yard chơi được so với cú 220 yard vào OB, cú nào tốt hơn?'); },
      get options() { return [tr('Cú 220 yard'), tr('Cú 160 yard chơi được')]; },
      answer: 1,
      get explain() { return tr('Mục tiêu người mới là bóng vào vùng chơi được và finish cân bằng.'); },
    },
  ],
  10: [
    {
      get q() { return tr('Chip và pitch khác nhau thế nào?'); },
      get options() { return [tr('Chip bay ngắn rồi lăn nhiều; pitch bay dài hơn, lăn ít hơn'), tr('Chip bay cao hơn pitch'), tr('Không khác nhau')]; },
      answer: 0,
      get explain() { return tr('Tỷ lệ bay/lăn tùy loft, cỏ, dốc, tốc độ green và strike.'); },
    },
    {
      get q() { return tr('Setup chip lăn: vị trí bóng và áp lực?'); },
      get options() { return [tr('Bóng giữa hoặc hơi trail, áp lực hơi lead'), tr('Bóng sát gót lead, áp lực về trail'), tr('Bóng giữa, áp lực hoàn toàn về trail')]; },
      answer: 0,
      get explain() { return tr('Stance hẹp, grip ngắn nhẹ, mặt gậy hướng vùng rơi.'); },
    },
    {
      get q() { return tr('Cú splash trong bunker: đầu gậy vào đâu?'); },
      get options() { return [tr('Chạm thẳng vào bóng trước'), tr('Vào cát khoảng vài cm phía trail của bóng rồi đi xuyên cát'), tr('Dừng lại ngay khi chạm cát')]; },
      answer: 1,
      get explain() { return tr('Cát mang bóng ra; xoay và qua cú đánh, không dừng đầu gậy.'); },
    },
    {
      get q() { return tr('Trong vòng theo luật, điều nào bị hạn chế trong bunker?'); },
      get options() { return [tr('Cào cát sau khi chơi'), tr('Chạm cát ngay trước/sau bóng hoặc trong backswing'), tr('Đứng hai chân trong cát')]; },
      answer: 1,
      get explain() { return tr('Theo Rule 12: không thử độ cát bằng gậy, không chạm cát ngay trước/sau bóng hoặc trong backswing.'); },
    },
  ],
  11: [
    {
      get q() { return tr('Grip putting phổ biến được nhắc trong bài là gì?'); },
      get options() { return ['Reverse overlap', tr('Interlock bắt buộc'), tr('Ten-finger bắt buộc')]; },
      answer: 0,
      get explain() { return tr('Cũng có cross-handed hoặc claw; chọn kiểu thoải mái giúp mặt gậy ổn định.'); },
    },
    {
      get q() { return tr('Bóng trên green cong về phía nào?'); },
      get options() { return [tr('Phía cao'), tr('Phía thấp'), tr('Luôn đi thẳng')]; },
      answer: 1,
      get explain() { return tr('Tốc độ quyết định mức cong; chọn start line kết hợp tốc độ.'); },
    },
    {
      get q() { return tr('Bài kiểm tra lag putt 9 bóng: mốc 3 yard đạt khi dừng trong bán kính bao nhiêu?'); },
      get options() { return [tr('0,5 yard'), '1 yard', tr('2 yard')]; },
      answer: 1,
      get explain() { return tr('1 yard ở mốc 3 yard; 1,5 yard ở mốc 6/9 yard. Mục tiêu 5/9.'); },
    },
    {
      get q() { return tr('Bóng vô tình chạm cờ đã để trong hố khi putt. Có bị phạt không?'); },
      get options() { return [tr('Phạt 1 gậy'), tr('Phạt 2 gậy'), tr('Không phạt, chơi bóng như nằm')]; },
      answer: 2,
      get explain() { return tr('Rule 13.2: có thể putt khi cờ vẫn cắm.'); },
    },
  ],
  12: [
    {
      get q() { return tr('Rule 18: bóng OB hoặc mất ngoài khu phạt thì xử lý thế nào?'); },
      get options() { return [tr('Thả bóng tại chỗ, không phạt'), tr('Phạt 1 gậy, chơi lại từ nơi cú trước'), tr('Phạt 2 gậy, thả tại điểm cắt biên')]; },
      answer: 1,
      get explain() { return tr('Stroke-and-distance. Local Rule E-5 (phạt 2 gậy) chỉ dùng khi sân/giải áp dụng.'); },
    },
    {
      get q() { return tr('Thời gian tìm bóng tối đa?'); },
      get options() { return [tr('3 phút'), tr('5 phút'), tr('Không giới hạn')]; },
      answer: 0,
      get explain() { return tr('Tính từ khi người chơi hoặc caddie bắt đầu tìm.'); },
    },
    {
      get q() { return tr('Bóng nằm ngoài bunker và ngoài khu phạt. Tuyên bố bóng không đánh được (Rule 19) thì mỗi lựa chọn bị phạt bao nhiêu gậy?'); },
      get options() { return [tr('Không phạt'), tr('1 gậy'), tr('2 gậy')]; },
      answer: 1,
      get explain() { return tr('Ba lựa chọn đều phạt 1 gậy; không áp dụng trong khu phạt.'); },
    },
    {
      get q() { return tr('Khi thả bóng, thả từ độ cao nào?'); },
      get options() { return ['Ngang vai', tr('Ngang đầu gối khi đứng thẳng'), tr('Đặt sát mặt đất')]; },
      answer: 1,
      get explain() { return tr('Bóng phải rơi đúng cách và dừng trong vùng relief theo luật tương ứng.'); },
    },
  ],
};
