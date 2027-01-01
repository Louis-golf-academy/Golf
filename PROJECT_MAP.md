# Sơ đồ mã nguồn

Tra bảng này để biết mở file nào, thay vì đọc cả kho. Màn hình nằm trong `src/app/`, tên file là đường dẫn. Cách vận hành từng phần: `HUONG_DAN.md`, số mục ghi trong ngoặc.

## Theo module
| Module | Màn hình (`src/app/`) | Logic và giao diện | Dữ liệu, máy chủ | Kiểm thử |
| --- | --- | --- | --- | --- |
| Hôm nay, hồ sơ golfer | `(tabs)/index`, `setup` | `lib/coach.ts`, `components/TodayCard` | `content/drills.ts` | `test:coach` |
| Học, khóa Newbie | `(tabs)/learn`, `lesson/[id]`, `library`, `reference`, `ref/[key]`, `credits` | `components/PageView`, `Quiz`, `ZoomImage` | `content/content.json`, `quizzes.ts` (buổi 1 đến 3); buổi 4 đến 12 là mục N-04 đến N-12 trong `content_items`, tải bằng `loadItem`, `figures.ts` (5) | `test:l10n`, `test:academy` |
| Học, Break 100 đến Expert (12) | `(tabs)/learn`, `study/[id]` | `lib/academy.tsx`, `academyRules.ts`, `components/academy/` | `supabase/academy.sql`, nội dung ở database | `test:academy` |
| Hình mô phỏng trong bài | | `lib/simScene.ts`, `components/academy/SimFigure` | `content/motion.ts`, `thumbs.ts` | `test:academy` |
| Tập | `(tabs)/practice`, `drill/[id]`, `exercise/[id]`, `session/[id]` | `lib/practiceRules.ts`, `components/academy/Recorder`, `PracticeCard`, `DrillCounter` | `content/drills.ts`, `supabase/academy.sql` | `test:academy`, `test:coach` |
| Video học | `videos`, `lesson-video/[id]` | `components/VideoCard`, `YouTubePlayer(.web)`, `lib/embed.ts` | `content/videoThumbs.ts` | `test:l10n` |
| Bản tin, video tin, Shorts (6) | `news`, `watch/[id]` | `lib/live.tsx`, `liveData.ts`, `content/live/remix.ts`, `videos.ts`, `components/NewsVideoCard`, `ShareButton`, `lib/share.ts`, `swipeRules.ts` | `scripts/news/`, chạy theo giờ trên GitHub Actions | `test:news`, `test:videos` |
| Giải đấu, bảng điểm (6) | `tournaments`, `scores`, `golfer` | `lib/golfStats.ts`, `components/Scoreboard`, `Leaderboard` | `scripts/news/scores.mjs`, `content/live/results.json`, `tournaments.json` | `test:news`, `test:l10n` |
| Chiến thuật 2D (10) | `(tabs)/tactics`, `simulation`, `round/[id]`, `golf-bag` | `sim/` (luật ở `engine.ts`, số ở `config.ts`), `components/sim/` | `sim/holes.ts`, `longbien*.ts`, `assets/sim/` | `test:sim` |
| Bạn bè (11) | `friends`, `friend/[code]`, `add-friend`, `invite`, `friend-list`, `blocked`, `social-profile`, `share`, `my-posts`, `real-round`, `notices` | `lib/social.tsx`, `socialRules.ts`, `socialApi.ts`, `components/social/` | `supabase/social.sql` | `test:social` |
| Thử thách, trận 2D (11) | `challenges`, `challenge/new`, `challenge/[id]`, `duel/[id]` | `sim/contest.ts`, `components/sim/Duel`, `components/social/ChallengeCard` | `supabase/social.sql`, hàm `play` | `test:social`, `test:sim` |
| Tiến độ | `(tabs)/progress` | `lib/progress.tsx`, `progressState.ts`, `ability.ts`, `components/AbilityCard`, `AbilityChart` | bảng `public.progress` (`schema.sql`) | `test:coach`, `test:auth` |
| Đăng nhập, tài khoản (8) | `sign-in`, `account` | `lib/auth.tsx`, `authRules.ts`, `supabase.ts` | `supabase/schema.sql` | `test:auth` |
| Quyền thành viên (12) | `admin`, `admin-content` | `lib/academy.tsx` | `aca_open`, `aca_member` trong `academy.sql` | `test:academy` |
| Quản trị, thống kê (8) | `admin`, `reports` | `lib/admin.ts`, `accountList.ts`, `usage*.ts`, `features.ts`, `xlsx.ts` | `supabase/schema.sql` | `test:auth`, `test:social` |
| Duyệt giáo trình, bản dịch (12, 13) | `admin-content`, `review/[id]`, `admin-translations`, `translation/[id]` | `lib/contentText.ts`, `l10nTexts.ts`, `l10nAdmin.ts` | `academy.sql`, `l10n.sql` | `test:academy`, `test:l10n` |
| Quốc gia, ngôn ngữ (13) | `locale` | `i18n/`, `lib/prefs.tsx`, `components/LocaleButton` | `i18n/en.json`, `content/en.json`, `l10n.sql` | `test:l10n` |
| Free và Premium, popup nâng cấp | (gắn ở `_layout`) | `lib/premiumRules.ts`, `lib/premium.tsx`, `components/Paywall`, `Locked` | `academy.sql` (`aca_full`, `aca_free`, `admin_item_free`), `social.sql` (`members_only`) | `test:academy` |
| Bán gói trên web, khuyến mãi, dùng thử (14) | `plans`, `order`, `policy`, `admin-billing` | `lib/billingRules.ts`, `lib/billing.ts` (`canBuy`: chỉ web), `components/Paywall` | `supabase/billing.sql`, hàm `billing` | `test:billing` |
| Thông báo (7) | `alerts` | `lib/alerts.ts`, `alertRules.ts` | | `test:alerts` |
| Tự cập nhật Android (9) | | `lib/appUpdate.ts` | `scripts/app-update.mjs`, hàm `app-update` | workflow **Check Android app update** |

Đường dẫn ở hai cột giữa tính từ `src/`, trừ `supabase/`, `scripts/` và `assets/`.

## Có sẵn, dùng lại trước khi viết mới
| Cần | Dùng |
| --- | --- |
| Chữ hai ngôn ngữ | `tr()` trong `src/i18n/core.ts` |
| Màu, bo góc | `src/lib/theme.ts` |
| Hỏi lại trước khi xóa | `src/lib/confirm.ts` |
| Chia sẻ, chép link | `src/lib/share.ts` |
| Mở link ngoài | `src/lib/openLink.ts` |
| Phát YouTube trong app | `src/components/YouTubePlayer.tsx`, bản web ở `YouTubePlayer.web.tsx` |
| Ô nhập, nút lọc, thanh tiến độ | `src/components/Field.tsx`, `Chips.tsx`, `ProgressBar.tsx` |
| Nút, khung của phần bạn bè | `src/components/social/ui.tsx` |
| Chọn file, lưu file | `src/lib/pickFile.ts`, `saveFile.ts` (có bản `.web`) |
| Tìm không dấu | `src/lib/fold.ts`, `text.ts` |
| Kiểm tra quản trị viên | `public.is_admin()` ở máy chủ, `src/lib/admin.ts` ở app |
| Kiểm tra quyền xem cấp độ | `private.aca_open()` trong `supabase/academy.sql` |
| Postgres thu nhỏ để thử SQL | `scripts/social/db.mjs` |

## Máy chủ
Chạy theo thứ tự: `schema.sql`, `social.sql`, `academy.sql`, `l10n.sql`, `billing.sql`. Ba hàm: `supabase/functions/play` (chấm trận 2D), `billing` (nhận báo tiền, mở trang trả thẻ) và `app-update` (phát bản cập nhật Android).

## Phát hành
`.github/workflows/static.yml` phát hành web và bản cập nhật Android mỗi khi `main` đổi, và lấy tin mới theo giờ. `android-apk.yml` tạo file cài đặt. `android-update-check.yml` thử bản cập nhật trên máy ảo.
