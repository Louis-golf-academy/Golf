# Trạng thái phát triển

Thêm mục mới ngay dưới phần "Chưa kiểm được", mới nhất ở trên, mỗi mục tối đa khoảng 8 dòng, giữ 10 mục gần nhất. Lịch sử đầy đủ có trong git.

## Hiện trạng, 01/01/2027
- Mốc kiểm tra: commit `5d1f945`. Chín bộ kiểm thử: 122 bài, 121 đạt, 0 lỗi, 1 bỏ qua (bài cần file giáo trình riêng). `tsc` không lỗi. `lint` không lỗi, 6 cảnh báo có sẵn về `useMemo`.
- Giáo trình trong database: 376 mục tiếng Việt và 376 bản dịch tiếng Anh, tất cả đã duyệt.
- Khóa Newbie: 12 buổi, 48 bài đọc, nằm trong mã nguồn.
- Chưa khớp: FRD ghi 480 nội dung, trong khi hai nguồn trên cộng lại được 388 nếu tính 12 buổi Newbie, hoặc 424 nếu tính 48 bài đọc. Cần danh sách gốc để đối soát trước khi công bố con số.
- App chưa có thanh toán.

## Chưa kiểm được
- Điện thoại thật: phát video, chơi 2D bằng cảm ứng, tải file Excel trên Android.
- Màn hình cần đăng nhập trên bản đang chạy: mới thử một phần.
- Số liệu luật chơi 2D trong `src/sim/config.ts` là giả định, chưa hiệu chỉnh ngoài sân.
- Hình, diễn giải và video do Claude chọn thêm trong giáo trình chưa có HLV soát chuyên môn.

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
