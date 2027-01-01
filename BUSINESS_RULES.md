# Chính sách kinh doanh

Kho này công khai, nên file này chỉ ghi quy tắc mà mã phải tuân theo. **Con số giá, mức khuyến mãi và chính sách đại lý không ghi ở đây.** Nguồn: FRD nâng cấp Go Live V3 ngày 01/01/2027, mục 6 đến 12 và phụ lục A, B, E. Các bản FRD trước đó đã hết hiệu lực.

Trạng thái: **Đang chạy** là đã có trong app. **Định hướng** là FRD đã ghi, chưa làm. **Chờ duyệt** là chủ dự án chưa chốt, không được tự điền.

## Quyền xem
| Quy tắc | Trạng thái |
| --- | --- |
| Phải đăng nhập mới dùng được app | Đang chạy |
| Khóa Newbie miễn phí 3 buổi đầu, xem bảng dưới | Đang chạy |
| Có công tắc "Chỉ thành viên xem được từ Break 100 trở lên". Quản trị viên bật, tắt và mở hạn cho từng người | Đang chạy |
| Học viên chỉ thấy nội dung đã duyệt | Đang chạy |
| Quyền do máy chủ kiểm tra, không chỉ khóa trên giao diện | Đang chạy, bắt buộc với mọi phần mới |
| Quản trị viên lấy từ `private.admins`, không ghi email hay mã người dùng vào mã nguồn | Đang chạy |

## Free và Premium
| Quy tắc | Trạng thái |
| --- | --- |
| Mọi gói Premium cùng quyền lợi, chỉ khác thời hạn | Định hướng |
| Hết hạn thì về Free, không xóa dữ liệu học, tập, túi gậy, bạn bè hay kết quả | Định hướng |
| Tin tức, video YouTube công khai và chia sẻ video luôn miễn phí | Định hướng |
| Không khóa quyền bảo vệ dữ liệu, quản lý gói, hỗ trợ | Định hướng |
| Free mở Newbie buổi 1 đến 3; buổi 4 đến 12 thuộc Premium. Máy chủ khóa: nội dung là mục N-04 đến N-12, app chỉ giữ tên bài và link video (video học vẫn xem tự do) | Đang chạy |
| Free mở 3 bài mẫu ở mỗi cấp Break 100, 90, 80, Expert; quản trị viên chỉnh ở trang duyệt từng mục (`free_ids` trong `academy.sql`) | Đang chạy |
| Free mở 1 bài tập cơ bản mỗi nhóm kỹ năng, và 1 bài nhanh mỗi nhóm (`FREE_QUICK` trong `premiumRules.ts`) | Đang chạy |
| Free chơi 3 hố đầu đường A một mình. Vòng 9 hố và các hố khác, tạo và nhận thách đấu thuộc Premium. Thách đấu do máy chủ kiểm tra | Đang chạy |
| Giá gói 1 tháng và 12 tháng | Đã chốt, xem FRD |
| Chỉ hiện gói 1 tháng và 12 tháng. Gói 3 và 6 tháng cấu hình được nhưng để ẩn | Đã chốt 01/01/2027, chờ phát hành |
| Ưu đãi ra mắt chỉ cho lần mua đầu của gói tháng. Mức và thời gian nhập ở trang quản trị | Đã chốt, chờ phát hành |
| Dùng thử một lần cho mỗi danh tính Google hoặc Apple, không thẻ, không tự thu tiền. Tài khoản tự đặt tên chưa xác minh nên không được | Đã chốt, chờ phát hành |
| Bán trên web trước, Android và iOS sau | Định hướng |
| Bản web đầu tiên mua từng kỳ, không tự gia hạn | Đã làm theo đề xuất, chờ phát hành |
| App Android không hiện giá, nút mua hay đường dẫn mua ngoài, theo chính sách Google Play | Đã làm, chờ phát hành |
| Không mở bán được khi còn thiếu xác nhận pháp lý, kế toán, bảo mật, trả thử hoặc thông tin người bán. Máy chủ chặn | Đã làm, chờ phát hành |

Mã bán gói nằm ở `billing.sql` và hàm `billing`, mặc định tắt. Khi sửa:
- Giá, kỳ hạn, ưu đãi và điều kiện dùng thử nhập ở trang quản trị, không viết cứng trong mã.
- Không đổi giá theo nút ngôn ngữ hay quốc gia nội dung.
- Chỉ mở quyền sau khi máy chủ xác thực giao dịch. Xử lý lặp lại một giao dịch không được thu hoặc cộng hạn hai lần.

## Khuyến mãi và đại lý
| Quy tắc | Trạng thái |
| --- | --- |
| Ba kiểu ưu đãi: theo %, số tiền, hoặc giá cuối. Máy chủ tính, mọi màn hình dùng chung một giá | Đã làm, chờ phát hành |
| Phần trăm hiển thị tính từ giá cuối đã làm tròn. Không hiển thị giảm giá giả | Đã làm, chờ phát hành |
| Mỗi giao dịch tối đa một mã đại lý, tính trên giá sau ưu đãi chung nếu chiến dịch cho phép. Không cộng hai tỷ lệ % | Định hướng |
| Mức giảm cho khách và hoa hồng đại lý là hai tham số riêng | Định hướng |
| Mức giảm, hoa hồng, điều kiện cộng ưu đãi | Chờ duyệt. Con số trong FRD chỉ là ví dụ |

## Nội dung và bản quyền
- Ảnh trong app theo CC BY 2.0, phải giữ màn hình Nguồn ảnh.
- Không dùng đặt cược hay đổi điểm lấy tiền trong thử thách.
- Dữ liệu sân mới và nội dung Premium để trên máy chủ, không đóng gói vào kho công khai.
- Sân mới chỉ phát hành dưới tên thật khi có quyền sử dụng và dữ liệu đã kiểm tra.
