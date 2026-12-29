import { clubFor, playable } from './bag.ts';
import { SIM } from './config.ts';
import { bearing, dist, kindsAt, nextTarget } from './engine.ts';
import type { Ball, Choice, Club, Hole, ShotKind } from './types.ts';

/** Lựa chọn mặc định khi tới lượt: ngắm thẳng cờ (hố uốn cong thì ngắm điểm uốn), gậy vừa khoảng cách, chưa bù gió, lie hay dốc. Putt mạnh hơn lỗ 1 foot */
export function defaultChoice(hole: Hole, bag: Club[], ball: Ball, kind?: ShotKind): Choice {
  const kinds = kindsAt(hole, ball);
  const d = dist(ball, hole.pin);
  const target = nextTarget(hole, ball);
  const aim = bearing(ball, target);
  const want = kind ?? (kinds.includes('putt') ? 'putt' : kinds.includes('chip') && d < 22 ? 'chip' : kinds.includes('pitch') && d < 52 ? 'pitch' : 'full');
  if (want === 'putt') return { kind: 'putt', club: 'PT', power: Math.min(1, (d + 1 / 3) / SIM.puttMax), aim };
  if (want !== 'full') {
    const s = SIM[want];
    const carry = (d - s.rollMin) / (1 + s.roll);
    return { kind: want, club: want === 'pitch' ? 'SW' : 'PW', power: Math.round(Math.max(0.05, Math.min(1, carry / s.carry)) * 100) / 100, aim };
  }
  return { kind: 'full', club: clubFor(ball.surface === 'tee' || playable(bag).every((c) => c.group === 'driver') ? bag : bag.filter((c) => c.group !== 'driver'), dist(ball, target)).id, power: 1, aim };
}
