import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { bestRelief, findBest, judge, type Advice, type Verdict } from './advisor.ts';
import { clubFor, defaultBag, playable } from './bag.ts';
import { LEVELS, SIM } from './config.ts';
import { bearing, dist, drawLuck, drawWind, hit, kindsAt, reliefs, seeded, type Relief, type Result, type World } from './engine.ts';
import { HOLES, holeOf } from './holes.ts';
import type { Ball, Choice, Club, Level, Hole, ShotKind, Unit, Wind } from './types.ts';

/** Nhật ký một cú, đủ tham số để tính lại đúng kết quả */
export type Shot = { from: Ball; choice: Choice; club: Club | null; level: Level; wind: Wind; seed: number; /** điểm thả thanh lực */ release: number; end: Ball; holed: boolean; penalty: boolean; iq: number | null; loss: number | null };
type Round = { hole: string; tee: number; windSeed: number; luckSeed: number; ball: Ball; strokes: number; shots: Shot[]; relief: Relief[] | null; done: boolean };
type Saved = { level: Level; unit: Unit; hole: string; tee: number; caddie: boolean; bag: Club[]; round: Round | null; /** Số gậy ít nhất theo từng hố và tee */ best: Record<string, number> };

const KEY = 'golf-louis/sim/v2';
const OLD_KEY = 'golf-louis/sim/v1';
const fresh: Saved = { level: 'b100', unit: 'yd', hole: HOLES[0].id, tee: LEVELS.b100.tee, caddie: false, bag: defaultBag('b100'), round: null, best: {} };
const newSeed = () => Math.floor(Math.random() * 1e9);
export const teeOf = (hole: Hole, tee: number) => hole.tees[Math.min(tee, hole.tees.length - 1)];
export const bestKey = (hole: string, tee: number) => `${hole}/${tee}`;
const newRound = (hole: string, tee: number, windSeed: number): Round => ({ hole, tee, windSeed, luckSeed: newSeed(), ball: { ...teeOf(holeOf(hole), tee).at, surface: 'tee' }, strokes: 0, shots: [], relief: null, done: false });

/** Lựa chọn mặc định khi tới lượt: ngắm thẳng cờ, gậy vừa khoảng cách, chưa bù gió, lie hay dốc. Putt mạnh hơn lỗ 1 foot */
export function defaultChoice(hole: Hole, bag: Club[], ball: Ball, kind?: ShotKind): Choice {
  const kinds = kindsAt(hole, ball);
  const d = dist(ball, hole.pin);
  const aim = bearing(ball, hole.pin);
  const want = kind ?? (kinds.includes('putt') ? 'putt' : kinds.includes('chip') && d < 22 ? 'chip' : kinds.includes('pitch') && d < 52 ? 'pitch' : 'full');
  if (want === 'putt') return { kind: 'putt', club: 'PT', power: Math.min(1, (d + 1 / 3) / SIM.puttMax), aim };
  if (want !== 'full') {
    const s = SIM[want];
    const carry = (d - s.rollMin) / (1 + s.roll);
    return { kind: want, club: want === 'pitch' ? 'SW' : 'PW', power: Math.round(Math.max(0.05, Math.min(1, carry / s.carry)) * 100) / 100, aim };
  }
  return { kind: 'full', club: clubFor(ball.surface === 'tee' || playable(bag).every((c) => c.group === 'driver') ? bag : bag.filter((c) => c.group !== 'driver'), d).id, power: 1, aim };
}

export type Played = { from: Ball; choice: Choice; release: number; result: Result; world: World; verdict: Verdict | null };

export function useRound() {
  const [saved, setSaved] = useState<Saved>(fresh);
  const [ready, setReady] = useState(false);
  const [played, setPlayed] = useState<Played | null>(null);
  const advice = useRef<Promise<Advice | null> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(async (s) => {
        if (s) return setSaved({ ...fresh, ...JSON.parse(s) });
        // Bản đầu dùng luật khác nên bỏ ván dở, chỉ giữ túi gậy và cài đặt
        const old = await AsyncStorage.getItem(OLD_KEY);
        if (!old) return;
        const { level, unit, caddie, bag } = JSON.parse(old) as Saved;
        setSaved({ ...fresh, level, unit, caddie, bag, tee: LEVELS[level].tee });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, ready]);

  const { bag, level, round } = saved;
  const hole = holeOf(round?.hole ?? saved.hole);
  const windSeed = round?.windSeed;
  const ball = round?.ball;
  const active = !!round && !round.done && !round.relief;

  // Tìm sẵn lựa chọn tốt nhất trong lúc người chơi đang ngắm
  useEffect(() => {
    if (!active || !ball || windSeed === undefined) return;
    let live = true;
    advice.current = findBest({ hole, bag, level, wind: drawWind(windSeed) }, ball, () => !live);
    return () => {
      live = false;
    };
  }, [active, ball, bag, level, windSeed, hole]);

  const patch = useCallback((p: Partial<Saved>) => setSaved((s) => ({ ...s, ...p })), []);

  const start = useCallback((sameWind: boolean) => {
    setPlayed(null);
    setSaved((s) => ({ ...s, round: newRound(s.hole, s.tee, sameWind && s.round ? s.round.windSeed : newSeed()) }));
  }, []);

  const shoot = useCallback(
    (choice: Choice, release: number) => {
      if (!round || round.done || round.relief) return;
      const world: World = { hole, bag, level, wind: drawWind(round.windSeed) };
      const from = round.ball;
      const seed = round.luckSeed + round.shots.length * 7919;
      const result = hit(world, from, choice, drawLuck(seeded(seed)), true, release);
      const penalty = result.end.surface === 'water' || result.end.surface === 'ob';
      const strokes = round.strokes + 1;
      const shot: Shot = { from, choice, club: bag.find((c) => c.id === choice.club) ?? null, level, wind: world.wind, seed, release, end: result.end, holed: result.holed, penalty, iq: null, loss: null };
      const index = round.shots.length;
      const luckSeed = round.luckSeed;
      const pending = advice.current;
      setPlayed({ from, choice, release, result, world, verdict: null });
      setSaved((s) => ({
        ...s,
        best: result.holed ? { ...s.best, [bestKey(round.hole, round.tee)]: Math.min(s.best[bestKey(round.hole, round.tee)] ?? 99, strokes) } : s.best,
        round: { ...round, strokes, shots: [...round.shots, shot], ball: penalty ? from : result.end, relief: penalty ? reliefs(hole, from, result) : null, done: result.holed },
      }));
      // Phân tích đang chạy dở bị hủy khi bóng đổi chỗ, nên tính lại nếu chưa kịp xong
      Promise.resolve(pending)
        .then((a) => a ?? findBest(world, from, () => false))
        .then((a) => {
          if (!a) return;
          const verdict = judge(world, from, choice, a);
          setPlayed((p) => (p?.result === result ? { ...p, verdict } : p));
          setSaved((s) =>
            s.round?.luckSeed === luckSeed ? { ...s, round: { ...s.round, shots: s.round.shots.map((x, i) => (i === index ? { ...x, iq: verdict.iq, loss: verdict.loss } : x)) } } : s,
          );
        });
    },
    [round, bag, level, hole],
  );

  const drop = useCallback((r: Relief) => {
    setPlayed(null);
    setSaved((s) => (s.round ? { ...s, round: { ...s.round, ball: r.ball, relief: null, strokes: s.round.strokes + 1 } } : s));
  }, []);

  /** Đổi trình độ và tee hợp với trình độ đó; túi chưa sửa tay thì đổi theo khoảng cách mẫu */
  const setLevel = useCallback((next: Level) => {
    setSaved((s) => ({ ...s, level: next, tee: LEVELS[next].tee, bag: JSON.stringify(s.bag) === JSON.stringify(defaultBag(s.level)) ? defaultBag(next) : s.bag }));
  }, []);

  const world: World | null = round ? { hole, bag, level, wind: drawWind(round.windSeed) } : null;
  return {
    ...saved, ready, hole, world, played, start, shoot, drop, setLevel, patch,
    /** Về màn hình chọn hố */
    leave: useCallback(() => {
      setPlayed(null);
      setSaved((s) => ({ ...s, round: null }));
    }, []),
    clearPlayed: useCallback(() => setPlayed(null), []),
    suggested: world && round?.relief ? bestRelief(world, round.relief) : null,
    canPlay: playable(bag).length > 0,
    levelLabel: LEVELS[level].label,
  };
}
export type RoundApi = ReturnType<typeof useRound>;
