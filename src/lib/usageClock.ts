// Đếm thời gian app đang mở, hàm thuần (test: npm run test:auth).

/** Hai lần đếm cách nhau lâu hơn mức này nghĩa là máy đã ngủ, phần dư không phải thời gian dùng */
const MAX_STEP_MS = 90_000;

export function usageClock() {
  let ms = 0;
  let from: number | null = null;
  const count = (now: number) => {
    if (from === null) return;
    ms += Math.min(Math.max(0, now - from), MAX_STEP_MS);
    from = now;
  };
  return {
    active(on: boolean, now: number) {
      count(now);
      from = on ? now : null;
    },
    /** Số giây chưa gửi */
    pending(now: number) {
      count(now);
      return Math.floor(ms / 1000);
    },
    sent(seconds: number) {
      ms = Math.max(0, ms - seconds * 1000);
    },
  };
}
