# ALOUIS GOLF: quy tắc phát triển

App học và chơi golf: Expo (React Native) cho Android và web, Supabase làm máy chủ. App đang có người dùng thật.
Nguyên tắc chung: thay đổi ít nhất có thể, tái sử dụng tối đa, kiểm thử đầy đủ. Tiết kiệm token bằng cách đọc ít file hơn, không bằng cách bỏ kiểm thử.

## Bắt đầu một việc
1. Tìm module trong `PROJECT_MAP.md`, chỉ mở các file của module đó. Không quét lại cả kho.
2. Đọc thêm khi cần: `TASKS.md` (việc và ưu tiên), `DEV_STATUS.md` (vừa xong gì, còn lỗi gì), `BUSINESS_RULES.md` (khi đụng tới gói, quyền, giá, khuyến mãi, đại lý), đúng mục liên quan của `HUONG_DAN.md` (vận hành).
3. Ghi ngắn: file sẽ sửa, tiêu chí nghiệm thu, chức năng có thể bị ảnh hưởng. Làm xong và kiểm thử một module rồi mới sang module khác.

## Bắt buộc
- **Kho này công khai.** Không đưa vào mã, tài liệu, commit hay báo cáo: mật khẩu, secret key, file khóa ký app, email hay mã tài khoản thật, giáo trình Break 100 trở lên và bản dịch của nó, giá và chính sách đại lý chưa công bố.
- **Mỗi lần đẩy lên `main` là phát hành ngay** bản web và bản cập nhật Android. Làm trên nhánh riêng, chỉ đưa lên `main` khi chủ dự án đồng ý.
- Không viết lại app, không đổi framework, kiến trúc hay cấu trúc bảng khi chưa có lý do kỹ thuật rõ ràng và chưa được đồng ý.
- Không viết lại cả file khi chỉ cần sửa một đoạn. Không sửa ngoài phạm vi yêu cầu.
- Không tạo component, hàm máy chủ hay bảng trùng chức năng. Tìm trong `PROJECT_MAP.md` trước khi tạo mới.
- Không tạo lại giáo trình, video, bản dịch hay dữ liệu sân đã có. Nội dung Break 100 trở lên nằm trong database, sửa qua trang duyệt.
- Không tự đổi giá, quyền xem hay chính sách kinh doanh.
- Không thêm thư viện native, nâng Expo hoặc sửa `app.json` khi chưa hỏi: app Android đã cài sẽ không nhận bản mới cho tới khi cài lại APK.
- Giữ nguyên mã bài học, bài tập và hố (`id`): tiến độ và thử thách đã lưu đang dùng các mã này.

**Dừng lại và báo phương án trước khi làm tiếp** khi việc vượt phạm vi, cần đổi kiến trúc, có thể ảnh hưởng dữ liệu người dùng, hoặc xóa, sửa dữ liệu trên máy chủ thật.

## Quy ước mã
- Chữ giao diện viết `tr('Câu tiếng Việt')` và thêm bản tiếng Anh vào `src/i18n/en.json`.
- Màu và bo góc lấy từ `src/lib/theme.ts`. Khoảng cách trong bài học dùng yard, khe hở nhỏ dùng cm hoặc mm.
- Quy tắc tính toán đặt trong hàm thuần (`src/lib/*Rules.ts`, `src/sim/`) để kiểm thử được mà không cần mở app.
- Quyền do máy chủ kiểm tra. Ẩn nút trên giao diện không phải là phân quyền.
- File SQL trong `supabase/` phải chạy lại nhiều lần được mà không mất dữ liệu. Bảng nằm trong schema `private`, app chỉ gọi hàm.
- Thành phần trên thanh tiêu đề phải bọc trong hàm trả về thẻ, không truyền thẳng component có hook: từng làm app Android văng khi đổi trang.
- Có hai bản logic phải sửa cùng nhau: chấm bài tập (`practiceRules.ts` và `academy.sql`), luật trận 2D (`src/sim/` và hàm máy chủ `play`, xem `HUONG_DAN.md` mục 11).

## Đọc file cho đỡ tốn
Các file dưới đây dài, chỉ tìm bằng `grep` hoặc đọc đúng đoạn, không mở cả file:
`package-lock.json`, `src/content/content.json`, `src/content/en.json`, `src/i18n/en.json`, `supabase/social.sql`, `src/lib/simScene.ts`, `src/sim/longbienMap*.ts`, `src/content/quizzes.ts`, `HUONG_DAN.md`.
Lưu kết quả lệnh dài ra file rồi đọc phần tóm tắt và phần lỗi.

## Kiểm thử
- Trong lúc sửa: chạy bộ kiểm thử của module (cột cuối trong `PROJECT_MAP.md`). Lỗi thì chỉ chạy lại phần lỗi.
- Trước khi đưa lên `main`, chạy đủ một lần (khoảng một phút sau `npm ci`):
  ```bash
  for t in news videos sim alerts coach auth social academy l10n billing; do npm run -s test:$t > /tmp/$t.log 2>&1 && echo "$t đạt" || echo "$t LỖI, xem /tmp/$t.log"; done
  npx tsc --noEmit && npm run -s lint
  ```
- Đổi điều hướng hoặc phần chỉ có trên Android: chạy workflow **Build Android APK** trên nhánh trước khi phát hành, vì bản web không bắt được lỗi riêng của Android.
- Đổi quyền, SQL hoặc hàm máy chủ: thử cả người chưa đăng nhập, học viên thường, thành viên và quản trị viên.
- Sau khi phát hành: kiểm tra **Deploy static content to Pages** và **Check Android app update** đều xanh.
- Chưa thử được phần nào (máy thật, màn hình cần đăng nhập) thì nói rõ. Không ghi là đã đạt.

## Kết thúc một việc
- Cập nhật `DEV_STATUS.md` và `TASKS.md` trong cùng nhánh với thay đổi mã, không đẩy riêng lên `main` vì mỗi lần đẩy là một lần phát hành. Chỉ sửa `PROJECT_MAP.md`, `BUSINESS_RULES.md` khi có thay đổi thật.
- Báo cáo ngắn: kết quả, file đã đổi, kết quả kiểm thử, việc còn tồn. Không chép lại FRD.
- Chỉ coi là xong khi đúng yêu cầu, không mất chức năng hay dữ liệu đang có, đã kiểm thử theo phạm vi, không còn lỗi nghiêm trọng, và người sau đọc `DEV_STATUS.md` là làm tiếp được.
