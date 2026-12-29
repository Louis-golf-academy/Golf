// Đếm thời gian app đang mở, hàm thuần (test: npm run test:auth).
import type { FeatureKey } from './features.ts';

/** Hai lần đếm cách nhau lâu hơn mức này nghĩa là máy đã ngủ, phần dư không phải thời gian dùng */
const MAX_STEP_MS = 90_000;

export type Beat = { seconds: number; features: Partial<Record<FeatureKey, number>> };

export function usageClock() {
  let ms = 0;
  let from: number | null = null;
  let on: FeatureKey | null = null;
  const by = new Map<FeatureKey, number>();
  const count = (now: number) => {
    if (from === null) return;
    const step = Math.min(Math.max(0, now - from), MAX_STEP_MS);
    ms += step;
    if (on) by.set(on, (by.get(on) ?? 0) + step);
    from = now;
  };
  return {
    active(open: boolean, now: number) {
      count(now);
      from = open ? now : null;
    },
    feature(key: FeatureKey | null, now: number) {
      count(now);
      on = key;
    },
    /** Phần chưa gửi */
    pending(now: number): Beat {
      count(now);
      const features: Beat['features'] = {};
      for (const [k, v] of by) if (v >= 1000) features[k] = Math.floor(v / 1000);
      return { seconds: Math.floor(ms / 1000), features };
    },
    sent(b: Beat) {
      ms = Math.max(0, ms - b.seconds * 1000);
      for (const [k, v] of by) by.set(k, Math.max(0, v - (b.features[k] ?? 0) * 1000));
    },
  };
}
