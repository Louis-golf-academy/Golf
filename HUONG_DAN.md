# Louis Golf Academy 2.0: hướng dẫn chạy thử và đưa lên kho ứng dụng

App viết bằng Expo (React Native), một mã nguồn chạy cả Android và iOS. Toàn bộ nội dung 12 buổi, 37 hình và 5 phụ lục lấy từ file `Giao_trinh_Golf_Louis_12_buoi_V4.docx` và nằm sẵn trong app, nên học viên đọc được cả khi không có mạng.

## Tính năng
- **Hôm nay** (trang chủ): handicap, mục tiêu và Strategy IQ của golfer; bài tập trong ngày, buổi học tiếp theo, một hố 2D để chơi; bên dưới là video và tin mới. Chưa có hồ sơ thì mời thiết lập trong 3 bước (trình độ, mục tiêu, túi gậy).
- **Golf hôm nay (ALOUIS Golf News & Media)**, mở từ trang Hôm nay: video nổi bật, video mới theo 8 nhóm, video ngắn, bảng điểm PGA Tour, DP World Tour, LPGA, VGA, tin golf và giải sắp tới tại Việt Nam. Video phát ngay trong app bằng trình phát YouTube; lưu, chia sẻ, đánh dấu đã xem, và nút "Tập cú đánh này" dẫn sang bài học khi tiêu đề video nói rõ cú đánh. Bấm vào tin sẽ mở bài gốc của báo.
- **Bảng điểm**: kết quả từng giải và thành tích từng golfer theo mùa.
- **Học**: 12 buổi chia 3 giai đoạn. Mỗi buổi có 4 bài đọc, video thị phạm ngay dưới mỗi bài, 1 trang thực hành và 1 bài kiểm tra 4 câu (đạt từ 3/4). Bấm vào hình để mở toàn màn hình và phóng 1x/2x/3x.
- **Video học** (trong Học): tách riêng khỏi video bản tin; thư viện 74 video thị phạm của V4, lọc theo trình độ và mục tiêu (nền tảng, gậy sắt, hybrid & wood, driver, short game, putting, luật) và tìm theo từ khóa; đánh dấu video đã xem. Video ở mọi bài học phát ngay trong app (`lesson-video/[id]`); riêng các link không phải YouTube thì mở trang web của nguồn.
- **Tập**: bài tự luyện theo kỹ năng hoặc theo mục tiêu Break 100/90/80, nhập kết quả bằng nút cộng trừ, app tự so với mức đạt và giữ lịch sử. Phần Giáo trình giữ KPI và checklist của 12 buổi; kết quả tự luyện được tính vào KPI của buổi tương ứng.
- **Tiến độ**: lục giác năng lực 6 trục (Driver, Approach, Short game, Putting, Ổn định, Chiến thuật) so với 30 ngày trước, handicap hiện tại và mục tiêu; phần trăm bài đã học, số bài kiểm tra đạt, số KPI đạt, số video đã xem; ghi chú "Kết quả / Lỗi cần ôn" từng buổi.
- **Tra cứu** (trong Học): lộ trình, bảng setup theo nhóm gậy, đánh giá cuối khóa, nhật ký, từ điển Anh–Việt, nguồn tham khảo.

Tài khoản và tiến độ lưu ở Supabase sau khi cấu hình theo mục 8; chưa cấu hình thì dữ liệu chỉ nằm trên máy học viên. Quản lý lớp, giao bài và nhận xét video swing thuộc giai đoạn 2.

Câu hỏi kiểm tra nằm trong `src/content/quizzes.ts`, soạn theo nội dung V4; anh có thể sửa câu chữ, đáp án (`answer` đếm từ 0) và lời giải thích ở đó. File này chỉ còn câu hỏi của buổi 1 đến 3. Bài học và câu hỏi của buổi 4 đến 12 sửa ở trang duyệt từng mục, mã N-04 đến N-12.

Cách tính lục giác năng lực nằm trong `src/lib/ability.ts`: bốn trục kỹ năng là tỷ lệ thành công của 3 lần ghi gần nhất mỗi bài, Ổn định là phần trăm lượt đạt mức trong 10 lượt gần nhất, Chiến thuật là Strategy IQ của 9 hố 2D gần nhất. Trục chưa có dữ liệu thì để trống.

**Ảnh**: ảnh chụp nằm trong `assets/photos/`, khai báo ở `src/content/photos.ts` kèm tác giả và đường link. Tất cả lấy từ Flickr theo giấy phép CC BY 2.0 (tìm qua bộ dữ liệu Open Images), giấy phép này bắt buộc ghi tên tác giả nên không được bỏ màn hình Học > Nguồn ảnh. Toàn bộ 37 hình của giáo trình đã được làm lại (`assets/lessons/stance*.webp` và `fig*.webp`, khai báo ở `src/content/figures.ts`); hình gốc `image*.png` vẫn giữ để đối chiếu. Người và bàn tay trong hình dựng từ mô hình MakeHuman (CC0), không phải người thật. Ảnh xem trước của video học lấy theo mã YouTube trong `src/content/videoThumbs.ts`; thêm video mới thì thêm một dòng ở đó, không thêm thì thẻ dùng ảnh của buổi học.

Bài tự luyện và mức đạt nằm trong `src/content/drills.ts`; thứ tự gợi ý bài trong ngày và danh sách bài theo mục tiêu nằm trong `src/lib/coach.ts`. Sửa xong chạy `npm run test:coach`.

## 1. Chạy thử trên điện thoại (miễn phí, 10 phút)
Cần máy tính có Node.js 20 trở lên.
```bash
npm install
npx expo start
```
Cài app **Expo Go** trên điện thoại, quét mã QR hiện ra. Muốn xem trên trình duyệt: `npx expo start --web`.

## 2. Tài khoản cần có (anh tự đăng ký)
| Kho | Chi phí | Ghi chú |
|---|---|---|
| Apple App Store | 99 USD/năm (Apple Developer Program) | Cần Apple ID, xác minh danh tính. Không cần máy Mac vì EAS build trên đám mây. |
| Google Play | 25 USD trả một lần | Tài khoản **cá nhân** mới phải chạy closed test với ít nhất 12 người thử liên tục 14 ngày trước khi được phát hành công khai. Tài khoản **tổ chức** (cần mã số D-U-N-S) không bị yêu cầu này. |
| Expo (EAS) | Miễn phí ở gói cơ bản | Dùng để build file cài đặt và nộp lên kho. |

## 3. Build và nộp
```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview   # file APK gửi người thử cài trực tiếp
npx eas-cli@latest build --platform all --profile production    # bản nộp kho (AAB cho Android, IPA cho iOS)
npx eas-cli@latest submit --platform ios
npx eas-cli@latest submit --platform android
```
Mã định danh app đang đặt là `com.louisgolf.foundations` trong `app.json`. Nên đổi sang tên miền/thương hiệu của anh **trước lần nộp đầu tiên**, vì sau đó không đổi được.

## 4. Hồ sơ trên kho cần chuẩn bị
- Tên app, mô tả ngắn và dài (tiếng Việt), từ khóa.
- Ảnh chụp màn hình (thư mục `screenshots/` có sẵn bản xem trước), icon 1024×1024 (`assets/icon.png`, có thể thay bằng logo riêng).
- **Chính sách quyền riêng tư** (bắt buộc cả 2 kho, phải là một đường link). Khi bật đăng nhập, app lưu tên tài khoản, tên và email lấy từ Google hoặc Apple, tiến độ học và ghi chú trên Supabase. Trang chính sách và phần khai báo dữ liệu trên hai kho phải nói đúng điều này, kèm cách xóa: Hôm nay > Tài khoản > Xóa tài khoản. Google Play còn yêu cầu một đường link web để xin xóa tài khoản.
- Phân loại nội dung: giáo dục / thể thao, mọi lứa tuổi.

## 5. Cập nhật nội dung giáo trình
Khi có bản Word mới:
```bash
python3 scripts/docx_to_json.py Giao_trinh_moi.docx /tmp/content.json
# chép hình từ file docx (giải nén, thư mục word/media) vào assets/lessons/
python3 scripts/post_process.py /tmp/content.json assets/lessons src/content/content.json src/content/images.ts
```
**Chỉ giữ buổi 1 đến 3 trong `content.json`.** Buổi 4 đến 12 là nội dung Premium, không được đẩy lên kho công khai: nạp ở trang duyệt, mã N-04 đến N-12 (`npm run test:academy` báo lỗi nếu còn sót).

Script dựa trên kiểu đoạn văn của file Word (Kicker "BUỔI NN / … • BÀI ĐỌC n/4", Heading 1, Heading 2, Caption), nên giữ nguyên các kiểu này khi sửa giáo trình. Đưa thay đổi lên nhánh `main` là web và app Android tự nhận, xem mục 9.

Hai video trong bản Word V4 không còn trên YouTube nên đã được thay trong app (28/12/2026). Sửa luôn trong file Word trước khi chuyển lại, nếu không link cũ sẽ quay về:
- Buổi 2, bài 4 và buổi 12, bài 3: Jason Baile, Quy trình căn hướng → Justin Parsons, https://www.youtube.com/watch?v=6MB-0CQZZ48
- Buổi 6, bài 3: Jason Baile, Nền tảng backswing → Justin Parsons, https://www.youtube.com/watch?v=cwAJ9URTKME

## 6. Tin tức, video, bảng điểm và lịch giải
- GitHub Actions hẹn chạy bốn lần mỗi giờ, vì GitHub hay chạy trễ hoặc bỏ lượt, để giờ nào cũng có bản mới: `scripts/news/build.mjs` đọc các RSS trong `scripts/news/sources.json`, lọc tin golf, tạo `news.json` rồi phát hành cùng bản web. App tải file này, không cần máy chủ và không cần nộp lại kho.
- **Thêm hoặc bỏ báo**: sửa `scripts/news/sources.json`. `golfOnly: false` nghĩa là RSS thể thao chung, script tự lọc tin golf. Không dùng RSS của Google News: điều khoản của họ chỉ cho dùng cá nhân, phi thương mại.
- **Video**: cần khóa YouTube Data API. Trên Google Cloud, bật *YouTube Data API v3*, tạo API key và giới hạn key chỉ dùng cho API này. Trên GitHub, vào Settings > Secrets and variables > Actions, tạo secret tên `YOUTUBE_API_KEY`. Không đưa key vào mã nguồn. Thiếu key thì script đọc RSS công khai của kênh: không có thời lượng và có thể lẫn video bị chặn ở Việt Nam. Mỗi lần chạy dùng khoảng 40 đơn vị, cả ngày nhiều nhất khoảng 4.000 trong 10.000 đơn vị miễn phí.
- **Video nổi bật và sắp xếp**: mỗi lần mở app, đăng nhập, bấm làm mới hoặc quay lại app sau hơn 15 phút là một lượt xem mới: đổi video nổi bật, mục "Tin tức và highlights", video ngắn và tin đọc. Chỉ xáo trong video dài 3 ngày và tin 7 ngày gần nhất, video chưa xem trước, mỗi máy một thứ tự. Khoảng 20% số chỗ (cứ 5 chỗ có 1) dành cho video nữ golfer; 3 ngày không đủ thì lấy các video nữ mới nhất. "Video mới nhất" luôn xếp theo giờ đăng. Cách sắp xếp nằm trong `src/content/live/remix.ts`.
- **Thêm hoặc bỏ kênh**: sửa `scripts/news/videos.json`. `id` là mã kênh bắt đầu bằng UC, `group` là nhóm mặc định khi tiêu đề không khớp từ khóa nào. Muốn ghim video nổi bật thì điền mã video vào `featured`. Video bị chặn ở Việt Nam, không cho nhúng, trùng hoặc quá cũ sẽ tự bị loại. Từ khóa chia nhóm nằm trong `scripts/news/videos.mjs`; "Video ngắn" là video tối đa 90 giây.
- **Video nữ golfer**: kênh có `"women": true` trong `scripts/news/videos.json` (LPGA, Ladies European Tour) và video kênh khác có tên giải nữ hoặc nữ golfer trong tiêu đề (danh sách tên `WOMEN` trong `scripts/news/videos.mjs`).
- **Quy định YouTube**: không che trình phát, không tải video về, không giữ dữ liệu API quá 30 ngày (script tự bỏ).
- **Bảng điểm tự cập nhật**: lấy từ dữ liệu công khai của ESPN, không phải API có cam kết nên có thể đổi hoặc ngừng. Muốn đổi nhà cung cấp thì sửa `scripts/news/scores.mjs`. Kết quả các giải cũ được nạp dần trong vài giờ đầu.
- **Kết quả nhập tay** (VGA, bảng xếp hạng mùa giải): VGA chưa có nguồn dữ liệu điểm, nên sửa `src/content/live/results.json` theo báo chí, luôn ghi `source` và `url`, nhớ đổi `updatedAt`.
- **Sửa lịch giải**: sửa `src/content/live/tournaments.json`. Có ngày chính thức thì dùng `start` và `end` (2027-11-04), chưa có thì dùng `month` (2027-03). Nhớ đổi `updatedAt`, vì app chỉ nhận bản có ngày bằng hoặc mới hơn.
- Xem nguồn nào lỗi: tab Actions trên GitHub, bước "Collect golf news, videos and scores".
- GitHub tự tắt lịch chạy nếu kho mã công khai không có hoạt động trong 60 ngày; khi đó vào tab Actions bật lại.
- Chạy thử trên máy: `npm run build:news`, kiểm tra bộ đọc tin, video và điểm: `npm run test:news`, `npm run test:videos`.

## 7. Thông báo
- Học viên bật ở nút chuông trên trang Hôm nay. Có hai loại: tin golf mới và nhắc giải trước một ngày. Không cần máy chủ, không thu thập mã thiết bị.
- Điện thoại quyết định lúc kiểm tra tin (tối thiểu 3 giờ một lần), nên tin có thể đến chậm.
- Giải chỉ có `month` thì chưa nhắc. Khi điền `start` trong `tournaments.json`, app tự đặt lời nhắc.
- Có thêm thư viện native nên phải **build bản cài mới**, cập nhật tự động không đủ. Kiểm tra tin nền trên iPhone cần máy thật, không chạy trên trình giả lập.
- Quy tắc chọn tin và giờ nhắc: `src/lib/alertRules.ts`, kiểm tra bằng `npm run test:alerts`.

## 8. Đăng nhập (Supabase)
Khi chưa làm mục này, app mở tự do như cũ. Làm xong thì mọi người **phải đăng nhập mới dùng được app**.

1. Tạo dự án tại https://supabase.com, chọn khu vực Singapore.
2. **SQL Editor**: dán toàn bộ `supabase/schema.sql`, bấm Run.
3. **Authentication > Sign In / Providers > Email**: bật Email, **tắt Confirm email**. Nếu để bật thì không ai tạo được tài khoản, vì tên tài khoản không có hộp thư thật.
4. **Authentication > URL Configuration**: Site URL là `https://louis-golf-academy.github.io/Golf/`. Thêm vào Redirect URLs: `https://louis-golf-academy.github.io/Golf/` và `golflouis://**`.
5. **Google**: tại https://console.cloud.google.com tạo OAuth client loại *Web application*, điền Authorized redirect URI là `https://<mã dự án>.supabase.co/auth/v1/callback`. Dán Client ID và Client Secret vào Providers > Google. Chỉ dán Secret vào Supabase, không đưa vào mã nguồn.
6. **Apple** (chỉ iPhone, cần Apple Developer): bật Providers > Apple, điền Client IDs là `com.louisgolf.foundations`.
7. Lấy **Project URL** và **Publishable key** trong Project Settings > API Keys. Hai giá trị này công khai được. Không dùng Secret key.
   - Web: hai giá trị nằm trong `.github/workflows/static.yml`. Khi đổi dự án Supabase thì sửa ở đó.
   - Bản cài điện thoại: tạo hai biến cùng tên trên Expo bằng `npx eas-cli@latest env:create`, cho cả `preview` và `production`, rồi build bản mới.

**Đặt lại mật khẩu cho học viên quên**: chạy trong SQL Editor, sau đó nhắc học viên đổi lại ở màn hình Tài khoản.
```sql
update auth.users
set encrypted_password = extensions.crypt('MatKhauTam123', extensions.gen_salt('bf'))
where email = 'ten.tai.khoan@golf-louis.invalid';
```
Hãy xác minh đúng người trước khi đặt lại. Địa chỉ đuôi `.invalid` là địa chỉ nội bộ, không nhận được thư.

**Trang quản trị**: tài khoản quản trị mở Hôm nay > Tài khoản > Xem tài khoản đăng ký. Quyền do database kiểm tra (`private.admins`), không chỉ ẩn nút. Thêm một quản trị viên bằng SQL Editor, lấy mã tài khoản (User UID) ở Authentication > Users:
```sql
insert into private.admins (user_id) values ('<User UID>');
```
Mỗi tài khoản có thời gian phiên gần nhất, thời gian lũy kế, tổng số phiên, số phiên trong tháng, số ngày, số tính năng đã dùng và thời gian ở từng tính năng. Nút **Xuất Excel** tạo file có ba trang: từng user, từng tính năng, từng phiên. Trên web, file tải thẳng về máy; trên app Android, file đi qua kho riêng `admin-exports` của Supabase rồi mở link có hạn 5 phút. Thêm màn hình mới thì xếp nó vào một tính năng trong `src/lib/features.ts`; thêm tính năng mới thì thêm cả tên vào `usage_beat`. App báo mỗi phút khi đang mở (`src/lib/usage.ts`, bảng `private.app_sessions`); rời app quá 30 phút rồi mở lại là phiên mới. Lần dùng khi mất mạng chỉ được cộng nếu có mạng lại trước khi tắt app.

Không ghi mã hay email thật vào mã nguồn, vì kho này công khai. Quản trị viên xóa tài khoản rồi tạo lại thì phải thêm lại.

Kiểm tra quy tắc tài khoản và gộp tiến độ: `npm run test:auth`.

## 9. File APK cài trực tiếp (không cần tài khoản Expo)
1. Tab **Actions** trên GitHub > **Build Android APK** > **Run workflow**. Khoảng 20 phút sau, tải `app-release.apk` trong bản nháp mới ở mục **Releases** (chỉ chủ kho thấy). Bước `smoke-test` tự mở app trên máy Android ảo và chụp màn hình.
2. File tải về mới được ký bằng khóa thử. Ký lại bằng khóa riêng của học viện trước khi gửi: `apksigner sign --ks <file khóa> --out LouisGolfAcademy.apk app-release.apk`.
3. **Giữ kỹ file khóa và mật khẩu, không đưa vào kho mã.** Mất khóa thì học viên phải gỡ app cũ mới cài được bản mới.
4. Đăng nhập Google trong app cần có `golflouis://**` trong Redirect URLs của Supabase (mục 8, bước 4).

### Cập nhật tự động
Mỗi lần nhánh `main` đổi, `static.yml` phát hành bản web và bản cập nhật cho app Android.
- **Web và iPhone** (mở bản web từ màn hình chính): lần tải trang sau là bản mới.
- **Android**: app tự tải bản mới khi mở và dùng ở lần mở sau. Rời app trên 30 phút rồi quay lại thì đổi luôn.
- Đường đi: `scripts/app-update.mjs` tạo `updates/` trên trang web, app hỏi qua Edge Function `supabase/functions/app-update`. Sửa hàm này thì phải deploy lại lên Supabase (tắt Verify JWT, vì app hỏi trước khi đăng nhập).
- **Khi đổi phần native** (thêm thư viện native, nâng Expo, đổi icon hoặc `app.json`), app cũ giữ bản đang có để không bị văng. `android-apk.yml` tự build APK mới vào bản nháp; ký lại theo bước 2 rồi gửi cho người dùng cài đè.
- `android-update-check.yml` cài APK gần nhất lên máy ảo sau mỗi lần phát hành và kiểm tra app có nhận đúng bản mới không.

iPhone không cho cài app từ file nếu chưa có tài khoản Apple Developer. Trong lúc chờ, dùng hồ sơ cài đặt (`.mobileconfig`) để đưa bản web ra màn hình chính.

## 10. Tab Chiến thuật (chơi mô phỏng)
Có đủ 27 hố sân Long Biên chia ba đường A, B, C. Chọn đường rồi chơi liền 9 hố hoặc từng hố; số vòng và vòng tốt nhất tính riêng từng đường. Ngoài ra có một hố tập tự vẽ có hồ nước. Hố 1A chỉnh tay (`src/sim/longbien.ts`). Các hố còn lại dựng từ các vùng tách theo màu của sơ đồ sân (`src/sim/longbienMap.ts`, `longbienMapB.ts`, `longbienMapC.ts`), xoay và phóng theo số yard in trên sơ đồ. Sơ đồ đường C không vẽ cây nên các hố đường C không có cây trong sân. Khoảng cách từ tee vàng đúng theo sơ đồ; ba tee còn lại, mặt sân phẳng và độ dốc green là giả định.
- **Kết quả**: vòng 9 hố và hố lẻ đã xong được cất cùng tiến độ học trong tài khoản, giữ 40 vòng và 40 hố lẻ mới nhất. Cách tính ở `src/sim/round.ts`. Ván đang chơi dở chỉ lưu trên máy.
- **Chỉnh luật chơi**: mọi con số (thanh lực, gió, lie, độ lệch, putting, túi gậy mẫu, cách chấm Strategy IQ) nằm trong `src/sim/config.ts`. Đây là giá trị giả định, chưa hiệu chỉnh bằng số liệu ngoài sân.
- **Thêm hoặc sửa hố**: dữ liệu ở `src/sim/holes.ts`, đơn vị yard. Sửa xong chạy `node scripts/sim/render-hole.mjs <mã hố>` để vẽ lại bản đồ (ba ảnh webp trong `assets/sim/`).
- **Kiểm tra**: `npm run test:sim`. Chạy `node scripts/sim/probe.mjs` để máy tự chơi và xem điểm trung bình từng trình độ.
- **Thanh lực**: nhấn giữ nút Đánh, thả ở 80% là đúng tầm. Tốc độ chạy và vùng chuẩn ở `SIM.bar`.
- **Strategy IQ** chỉ chấm gậy, tầm và hướng, không chấm tay thả lực. Cách tính: so số gậy kỳ vọng của lựa chọn đã đánh với lựa chọn tốt nhất, trên cùng 400 cú thử, nên không phụ thuộc may rủi của điểm rơi.

## 11. Bạn bè và Thử thách
Cần tài khoản Supabase đã bật ở mục 8. Bảng dữ liệu nằm trong schema `private`, app chỉ gọi được các hàm đã cho phép.

1. **SQL Editor**: dán toàn bộ `supabase/social.sql`, bấm Run. Chạy lại nhiều lần không mất dữ liệu.
2. **Máy chủ tính điểm trận 2D**: chạy `npx supabase functions deploy play`. Chưa có hàm này thì kết bạn và thử thách bài tập vẫn dùng được, chỉ trận 2D không chơi được.
3. **Nhắc hạn (không bắt buộc)**: bật tiện ích `pg_cron` ở Database > Extensions rồi chạy lại `social.sql`. Không bật thì thử thách vẫn chốt khi có người mở, chỉ thiếu lời nhắc.

- **Tắt khẩn cấp cả tính năng**: `update private.social_flags set social = false;` (bật lại bằng `true`). Phần học, tập và chơi một mình không bị ảnh hưởng.
- **Xử lý báo cáo**: tài khoản quản trị mở Tài khoản > Báo cáo. Có thể bỏ qua, gỡ bài hoặc khóa người đó khỏi tính năng bạn bè.
- **Hủy kết quả một trận bị lỗi**: gọi `admin_void` với mã trận và lý do, bằng tài khoản quản trị.
- **Sân thi đấu 2D** hiện chỉ có đường A. Muốn mở đường B, C: thêm mã hố vào `private.pars()` và chỗ kiểm tra `holes` trong `social.sql`, vào `TRIPLES` và `contestHole` trong `src/sim/contest.ts`, chạy lại SQL rồi deploy lại hàm `play`.
- **Đổi luật chơi 2D** (`src/sim/config.ts`, hố, túi gậy): điểm thi đấu tính trên máy chủ, nên phải deploy lại hàm `play`. Nếu kết quả cú đánh thay đổi thì tăng `ENGINE` trong `src/sim/contest.ts` và số `'engine'` trong `social.sql`. Chỉ làm khi không còn trận đang mở.
- **Kiểm tra**: `npm run test:social` chạy đúng `social.sql` trên một Postgres thu nhỏ.
- **Google Play**: trong Play Console phải khai app có nội dung người dùng tạo, có báo cáo và chặn; cập nhật mục An toàn dữ liệu (tên hiển thị, bài chia sẻ).

## 12. Giáo trình 5 cấp độ, bài tập có đo và duyệt nội dung
Kho mã này công khai nên **không chứa giáo trình Break 100, 90, 80, Expert, tips và tình huống**. Nội dung nằm trong database, chỉ người đăng nhập đọc được mục đã duyệt. Đừng đưa file `content.json` của giáo trình lên GitHub.

1. **SQL Editor**: dán toàn bộ `supabase/academy.sql`, bấm Run. Chạy lại nhiều lần không mất dữ liệu.
2. **Nạp nội dung**: mở bản web bằng tài khoản quản trị, vào Học > Duyệt giáo trình (hoặc Tài khoản > Xem tài khoản đăng ký > Duyệt giáo trình), bấm **Nạp file giáo trình** và chọn file. Nạp lại file cũ không tạo bản trùng.
3. **Duyệt**: mọi mục nạp vào đều chờ duyệt. Mở từng mục để đọc, sửa chữ, rồi bấm Duyệt; hoặc lọc theo cấp độ rồi duyệt cả nhóm. Chưa duyệt mục nào thì app giữ giao diện Học và Tập như cũ.

- **Sửa mục đang dùng**: học viên vẫn thấy bản cũ cho tới khi bản sửa được duyệt. Phiên tập đã ghi giữ mức đạt của lúc tập.
- **Hình mô phỏng, diễn giải và video**: nằm trong phần `guide` của từng mục trong file giáo trình. Hình vẽ dựng từ số liệu bằng `src/lib/simScene.ts`, hình golfer 3D ở `assets/motion/`. Sửa lời ở trang duyệt; đổi hình thì sửa file rồi nạp lại. Tình huống chỉ hiện sơ đồ trống trước khi học viên chọn, để không lộ đáp án. Bài con từ Bài 2 trở đi có `guide` riêng trong từng trang; mục tip, tình huống, chẩn đoán và bài tập có ảnh nhỏ `guide.thumb` (cảnh rút gọn, ảnh cắt sẵn trong `assets/thumbs/`, hoặc tên biểu tượng Ionicons).
- **Phần Claude soạn thêm** (hình mô phỏng, diễn giải, video chọn thêm, phương án tình huống, bài liên quan, cách đo bài tập) có bộ lọc riêng ở trang duyệt. Bài có khung "Cần bạn chốt" là chỗ hai phần của giáo trình ghi mức đạt khác nhau.
- **Thành viên**: mặc định ai đăng nhập cũng xem được. Bật "Bật gói Free và Premium" ở trang duyệt, rồi mở hạn cho từng người ở trang Tài khoản đăng ký. Tài khoản Free xem 3 buổi Newbie đầu, mẹo hôm nay và các mục được đánh dấu "Mở miễn phí" ở trang duyệt từng mục. App chưa có thanh toán.
- **Chấm kết quả**: máy chủ chấm từ số liệu từng cú (`private.practice_result`), `src/lib/practiceRules.ts` có bản giống hệt để hiện khi mất mạng. Sửa một bên phải sửa bên kia.
- **Kiểm tra**: `npm run test:academy`. Thêm `ACADEMY_CONTENT=<đường dẫn content.json>` để kiểm cả file giáo trình thật.

## 13. Tiếng Anh và chọn quốc gia
Người dùng bấm nút lá cờ ở đầu trang Hôm nay hoặc trong Tài khoản để chọn **quốc gia** (Việt Nam, Hoa Kỳ) và **ngôn ngữ** (Tiếng Việt, English), hai lựa chọn độc lập. Quốc gia quyết định video và tin nào là trong nước; ngôn ngữ đổi chữ trong app và bài học. Không đổi đơn vị đo, không xin quyền vị trí.

1. **SQL Editor**: dán toàn bộ `supabase/l10n.sql`, bấm Run. Chạy sau `academy.sql`, chạy lại nhiều lần không mất dữ liệu.
2. **Nạp bản dịch giáo trình**: bản web, tài khoản quản trị, Học > Duyệt giáo trình > **Bản dịch tiếng Anh** > **Nạp file bản dịch**, chọn `giao-trinh-tieng-anh.json`. Bản dịch cũng là nội dung giáo trình nên **không đưa lên GitHub**.
3. **Duyệt**: lọc "Chờ duyệt" rồi duyệt từng mục hoặc cả nhóm. Mục chưa có bản dịch được duyệt hiện trọn bản tiếng Việt, có nhãn "Nội dung gốc: Tiếng Việt".

- **Sửa bài tiếng Việt**: khi bản sửa được duyệt, bản dịch cũ tự ngừng hiện và mục chuyển sang "Bản gốc đã đổi". Mở mục đó, soát từng câu, lưu rồi duyệt.
- **Tắt tiếng Anh khi có lỗi lớn**: bỏ chọn "Cho phép dùng tiếng Anh" ở trang bản dịch. Mọi người thấy tiếng Việt khi mở lại app, lựa chọn của họ được giữ.
- **Gỡ một bản dịch** hoặc quay về bản đã duyệt trước đó: cuối trang của mục.
- **Chữ trong giao diện**: viết `tr('Câu tiếng Việt {0}', giá_trị)`, rồi thêm câu đó vào `src/i18n/en.json`. Số nhiều viết `"{0} shot|{0} shots"`. Thiếu câu nào thì `npm run test:l10n` báo lỗi.
- **Buổi Newbie 1 đến 3**: `src/content/en.json`, theo đường dẫn trong `content.json`. Buổi 4 đến 12 dịch ở trang Bản dịch tiếng Anh. **Lịch giải và kết quả nhập tay**: thêm câu mới vào `src/i18n/en.json`, bài kiểm tra sẽ nhắc.
- **Hình có chữ**: bản tiếng Anh nằm trong thư mục `en` cạnh hình gốc (`assets/lessons`, `assets/motion`, `assets/thumbs`).
- **Tiêu đề video và tin** giữ nguyên ngôn ngữ của nguồn. Phụ đề do YouTube quyết định, app chỉ báo ngôn ngữ ưu tiên.
- **Tỷ lệ video trong nước**: 2 đến 4 trong mỗi 20 video, sửa ở `LOCAL` trong `src/content/live/remix.ts`. Thiếu nguồn thì video quốc tế lấp chỗ.
- **Kiểm tra**: `npm run test:l10n`.

## 14. Bán gói Premium trên web

Mới cài thì mọi thứ đều tắt. Khóa bí mật chỉ nhập ở Supabase, không gửi qua chat, không ghi vào kho mã.

1. **Cơ sở dữ liệu**: chạy lại `supabase/l10n.sql`, rồi chạy `supabase/billing.sql` trong SQL Editor.
2. **Hàm máy chủ**: `npx supabase functions deploy billing --no-verify-jwt`. Hàm tự kiểm tra chữ ký của cổng thanh toán.
3. **Secrets** (Supabase > Edge Functions > Secrets): `SITE_URL` là địa chỉ web của app, `SEPAY_WEBHOOK_SECRET`, `POLAR_WEBHOOK_SECRET`, `POLAR_ACCESS_TOKEN` (chỉ cần quyền `checkouts:write`). Khi thử với Polar sandbox thêm `POLAR_API` là `https://sandbox-api.polar.sh`, xong thì xóa.
4. **SePay**: nối tài khoản ngân hàng. Cấu trúc mã thanh toán: tiền tố `ALG`, theo sau là 10 ký tự chữ và số. Tạo webhook tới `https://<mã dự án>.supabase.co/functions/v1/billing/sepay`, chỉ tiền vào, xác thực HMAC-SHA256, bật gửi lại khi máy chủ lỗi.
5. **Polar**: tạo một sản phẩm trả một lần (giá trong Polar không dùng, app gửi giá theo từng đơn), chép mã sản phẩm. Tạo webhook định dạng Raw tới `.../functions/v1/billing/polar` với hai sự kiện `order.paid` và `order.refunded`.
6. **Trong app bản web**, Tài khoản > Gói và thanh toán: nhập giá, khuyến mãi, người bán, tài khoản nhận tiền, mã sản phẩm Polar.
7. **Trả thử**: khi chưa mở bán, chỉ quản trị viên thấy giá. Trả thử một đơn mỗi cổng rồi hoàn lại, xem Premium có mở và trừ hạn đúng không.
8. Đánh dấu đủ bốn điều kiện rồi bấm **Mở bán**. Muốn dừng thì bấm **Ngừng bán**, đơn đã tạo vẫn nhận tiền được.

Hoàn tiền: tự chuyển trả ở ngân hàng rồi bấm **Ghi nhận đã hoàn tiền**. Với Polar thì hoàn ở trang Polar, app tự ghi nhận. Mục **Tiền về cần đối chiếu** liệt kê khoản không khớp đơn nào.

## Cấu trúc mã
- `src/app/` các màn hình (Expo Router): `(tabs)/index` Hôm nay, `(tabs)/learn` Học, `(tabs)/practice` Tập, `(tabs)/tactics` Chiến thuật, `setup` hồ sơ golfer, `drill/[id]` bài tự luyện, `news` Golf hôm nay, `videos` video học, `watch` xem video bản tin, `scores` bảng điểm, `golfer` thành tích golfer, `tournaments` lịch giải, `reference` Tra cứu, `(tabs)/progress` Tiến độ, `lesson/[id]` đọc bài, `ref/[key]` trang phụ lục.
- `src/components/PageView.tsx` hiển thị đoạn văn, hình, bảng, khung ghi chú.
- `src/lib/progress.tsx` lưu tiến độ và ghi chú trên máy, đồng bộ với tài khoản. `src/lib/auth.tsx` đăng nhập, `supabase/schema.sql` bảng và phân quyền.
- `src/content/` nội dung giáo trình đã chuyển sang JSON.
