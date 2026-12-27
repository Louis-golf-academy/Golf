/**
 * Trình phát nhúng chính thức của YouTube. Chỉ mở sau khi người xem bấm vào video, nên phát luôn;
 * danh sách bản tin không tự phát gì. YouTube cấm đặt lớp phủ lên trình phát.
 */
export const embedUrl = (id: string) => `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0&hl=vi`;
