# Trạng thái phát triển

Thêm mục mới ngay dưới phần "Chưa kiểm được", mới nhất ở trên, mỗi mục tối đa khoảng 8 dòng, giữ 10 mục gần nhất. Lịch sử đầy đủ có trong git.

## Hiện trạng, 01/01/2027
- Mốc kiểm tra: commit `5d1f945`. Chín bộ kiểm thử: 122 bài, 121 đạt, 0 lỗi, 1 bỏ qua (bài cần file giáo trình riêng). `tsc` không lỗi. `lint` không lỗi, 6 cảnh báo có sẵn về `useMemo`.
- Giáo trình trong database: 376 mục tiếng Việt và 376 bản dịch tiếng Anh, tất cả đã duyệt.
- Khóa Newbie: 12 buổi, 48 bài đọc, nằm trong mã nguồn.
- Chưa khớp: FRD ghi 480 nội dung, trong khi hai nguồn trên cộng lại được 388 (tính 12 buổi Newbie). Cần danh mục gốc để đối soát, không tạo thêm nội dung để bù chênh lệch.

## Chưa kiểm được
- Điện thoại thật: phát video, chơi 2D bằng cảm ứng, tải file Excel trên Android.
- Màn hình cần đăng nhập trên bản đang chạy: mới thử một phần.
- Số liệu luật chơi 2D trong `src/sim/config.ts` là giả định, chưa hiệu chỉnh ngoài sân.
- Hình, diễn giải và video do Claude chọn thêm trong giáo trình chưa có HLV soát chuyên môn.

## Go Live đợt 2, 01/01/2027, nhánh `go-live-dot-2`, CHƯA phát hành, đang tắt bán
- Đã xong: bảng giá, khuyến mãi, dùng thử, đơn hàng, nhận báo tiền SePay và Polar, trang chọn gói, đơn và biên nhận, chính sách, trang quản trị. Quyền vẫn dùng `academy_members`, chỉ cộng hoặc trừ hạn.
- File chính: `billing.sql`, `functions/billing/`, `lib/billing*.ts`, `plans`, `order`, `policy`, `admin-billing`, `Paywall`, `account`.
- Kiểm thử: `test:billing` chạy SQL thật trong bộ nhớ, gồm phân quyền, báo tiền lặp, thiếu, trễ, sai chữ ký, hoàn tiền, dùng thử lại sau khi xóa tài khoản.
- Chưa thử: SePay và Polar thật, màn hình trên bản đang chạy. Chưa có mã đại lý, biên nhận qua email, tự gia hạn.
- Tiếp theo: duyệt bản xem trước, rồi làm theo `HUONG_DAN.md` mục 14.

## Go Live đợt 1, 01/01/2027, phát hành 01/01/2027 08:17
- Đã xong: quyền Free mới, mẹo hôm nay, popup Premium không giá, nút chia sẻ ở mọi thẻ video, trang `watch/[id]` mở công khai, vuốt Shorts, một danh sách quốc gia có "Việt Nam — English".
- File chính: `lib/premiumRules.ts`, `lib/premium.tsx`, `components/Paywall`, `Locked`, `ShareButton`, `watch/[id]`, `locale`, `academy.sql`, `l10n.sql`, `social.sql`.
- Kiểm thử: chín bộ kiểm thử, `tsc`, `lint` đạt. Đã bấm thử trên bản xem trước với Free, thành viên, quản trị viên và khách; vuốt 20 lượt tới và 20 lượt lùi không nhảy video.
- Buổi Newbie 4 đến 12 đã chuyển lên máy chủ (mục N-04 đến N-12, dùng lại bảng và trang duyệt sẵn có). File nạp nằm ngoài kho mã. Kiểm file riêng: `NEWBIE_CONTENT=<file> npm run test:coach`.
- Còn tồn: nội dung cũ của 9 buổi vẫn còn trong lịch sử git công khai. Bài nhanh và sân 2D mới khóa ở giao diện. Chưa thử trên điện thoại thật và với trình phát YouTube thật. Link chia sẻ chưa có ảnh xem trước trên mạng xã hội. Mất vị trí đang xem khi quay lại video trước.
- Đã phát hành: máy chủ cập nhật trước, 9 buổi N-04 đến N-12 đã nạp và duyệt đủ hai ngôn ngữ. Hàm `aca_open(uuid, text[])` cũ không còn dùng.

## Quy tắc phát triển và tài liệu dùng chung, 01/01/2027
- Đã xong: thêm `CLAUDE.md`, `PROJECT_MAP.md`, `BUSINESS_RULES.md`, `TASKS.md`, `DEV_STATUS.md`. Không đổi mã app.
- Kiểm thử: đường dẫn, lệnh và tên hàm trong tài liệu đã đối chiếu với mã nguồn.
- Tiếp theo: đợt Go Live trong `TASKS.md`.

## Mẫu cho mục mới
```
## <Tên việc>, <ngày>, commit <mã>
- Đã xong:
- File đổi:
- Kiểm thử:
- Còn tồn:
- Tiếp theo:
```
