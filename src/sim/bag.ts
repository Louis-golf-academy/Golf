import { DEFAULT_BAG, LEVELS } from './config.ts';
import type { Club, Level } from './types.ts';

export const MAX_CLUBS = 14;

/** Túi mẫu theo trình độ, cho người chưa biết khoảng cách của mình */
export function defaultBag(level: Level): Club[] {
  const { distance, skill } = LEVELS[level];
  return DEFAULT_BAG.map(([id, name, group, carry, pct]) => {
    const c = Math.round(carry * distance);
    return { id, name, group, carry: c, spread: Math.round(c * pct * skill), on: true };
  });
}

export const playable = (bag: Club[]) => bag.filter((c) => c.on && c.group !== 'putter' && c.carry > 0);

/** Gậy đưa bóng tới gần khoảng cách này nhất khi đánh 90% lực */
export function clubFor(bag: Club[], yards: number): Club {
  return playable(bag).reduce((a, b) => (Math.abs(b.carry * 0.925 - yards) < Math.abs(a.carry * 0.925 - yards) ? b : a));
}
