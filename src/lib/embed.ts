import type { Lang } from '../i18n/core.ts';

/**
 * Trình phát nhúng chính thức của YouTube. Chỉ mở sau khi người xem bấm vào video, nên phát luôn;
 * danh sách bản tin không tự phát gì. YouTube cấm đặt lớp phủ lên trình phát.
 */
// cc_lang_pref chỉ là ưu tiên: video không có phụ đề ngôn ngữ đó thì YouTube tự chọn hoặc không hiện
export const embedUrl = (id: string, lang: Lang, captions: boolean) => `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0&hl=${lang}&cc_lang_pref=${lang}${captions ? '&cc_load_policy=1' : ''}`;
