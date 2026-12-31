# Chính sách kinh doanh

Kho này công khai, nên file này chỉ ghi quy tắc mà mã phải tuân theo. **Con số giá, mức khuyến mãi và chính sách đại lý không ghi ở đây.** Nguồn: FRD "Yêu cầu nâng cấp trước Go Live" ngày 31/12/2026, mục 6 đến 12 và phụ lục A, B, E.

Trạng thái: **Đang chạy** là đã có trong app. **Định hướng** là FRD đã ghi, chưa làm. **Chờ duyệt** là chủ dự án chưa chốt, không được tự điền.

## Quyền xem
| Quy tắc | Trạng thái |
| --- | --- |
| Phải đăng nhập mới dùng được app | Đang chạy |
| Khóa Newbie luôn miễn phí | Đang chạy |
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
| Số bài, bài tập và hố mở cho Free | Chờ duyệt |
| Giá các gói, ưu đãi ra mắt | Xem FRD. Giá 3, 6, 12 tháng chờ duyệt |

App chưa có thanh toán. Khi làm:
- Giá, kỳ hạn và tiền tệ lấy từ danh mục của kênh thanh toán, không viết cứng trong mã.
- Không đổi giá theo nút ngôn ngữ hay quốc gia nội dung.
- Chỉ mở quyền sau khi máy chủ xác thực giao dịch. Xử lý lặp lại một giao dịch không được thu hoặc cộng hạn hai lần.

## Khuyến mãi và đại lý
| Quy tắc | Trạng thái |
| --- | --- |
| Ba kiểu ưu đãi: theo %, số tiền, hoặc giá cuối. Máy chủ tính, mọi màn hình dùng chung một giá | Định hướng |
| Phần trăm hiển thị tính từ giá cuối đã làm tròn. Không hiển thị giảm giá giả | Định hướng |
| Mỗi giao dịch tối đa một mã đại lý, tính trên giá sau ưu đãi chung nếu chiến dịch cho phép. Không cộng hai tỷ lệ % | Định hướng |
| Mức giảm cho khách và hoa hồng đại lý là hai tham số riêng | Định hướng |
| Mức giảm, hoa hồng, điều kiện cộng ưu đãi | Chờ duyệt. Con số trong FRD chỉ là ví dụ |

## Nội dung và bản quyền
- Ảnh trong app theo CC BY 2.0, phải giữ màn hình Nguồn ảnh.
- Không dùng đặt cược hay đổi điểm lấy tiền trong thử thách.
- Sân mới chỉ phát hành dưới tên thật khi có quyền sử dụng và dữ liệu đã kiểm tra.
