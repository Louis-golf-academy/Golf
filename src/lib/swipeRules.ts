// Vuốt ngang để đổi video ngắn, hàm thuần (test: npm run test:videos)
const START = 12;
const FAR = 56;
const FAST = 0.45;
const MIN_FAST = 24;
/** Nhích ngang rõ hơn nhích dọc thì mới nhận là vuốt, để không chặn cuộn trang */
export const isSwipe = (dx: number, dy: number) => Math.abs(dx) > START && Math.abs(dx) > Math.abs(dy) * 1.5;
/** 1: sang video sau (vuốt trái), -1: về video trước (vuốt phải), 0: chưa đủ xa hoặc đủ nhanh. Vận tốc tính bằng px/ms */
export function swipeStep(dx: number, dy: number, vx: number): -1 | 0 | 1 {
  if (!isSwipe(dx, dy)) return 0;
  // Kéo đi rồi kéo ngược lại là đổi ý
  const fast = Math.abs(vx) >= FAST && Math.abs(dx) >= MIN_FAST && vx * dx > 0;
  const back = Math.abs(vx) >= FAST && vx * dx < 0;
  if (back || (Math.abs(dx) < FAR && !fast)) return 0;
  return dx < 0 ? 1 : -1;
}
