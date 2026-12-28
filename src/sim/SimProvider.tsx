import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { bestRelief, findBest, judge, type Advice, type Verdict } from './advisor.ts';
import { clubFor, defaultBag, playable } from './bag.ts';
import { LEVELS, SIM } from './config.ts';
import { bearing, dist, drawLuck, drawWind, hit, kindsAt, nextTarget, reliefs, seeded, type Relief, type Result, type World } from './engine.ts';
import { HOLES, holeOf, NINE } from './holes.ts';
import { resultOf, type HoleResult, type RoundResult } from './round.ts';
import type { Ball, Choice, Club, Hole, Level, Shot, ShotKind, Unit } from './types.ts';

/** Một hố đang chơi */
type Round = { hole: string; tee: number; windSeed: number; luckSeed: number; ball: Ball; strokes: number; shots: Shot[]; relief: Relief[] | null; done: boolean };
/** Vòng 9 hố đang chơi */
type Tour = { id: string; date: string; tee: number; round: Round; results: HoleResult[] };
type Saved = {
  level: Level;
  unit: Unit;
  tee: number;
  caddie: boolean;
  bag: Club[];
  /** Đang mở hố lẻ hay vòng 9 hố. Mỗi bên giữ ván dở của mình */
  mode: 'single' | 'nine';
  round: Round | null;
  tour: Tour | null;
  /** Số gậy ít nhất theo từng hố và tee */
  best: Record<string, number>;
  /** Kết quả vừa xong, chờ chuyển vào lịch sử của tài khoản */
  outbox: RoundResult[];
};

const KEY = 'golf-louis/sim/v2';
const OLD_KEY = 'golf-louis/sim/v1';
const fresh: Saved = { level: 'b100', unit: 'yd', tee: LEVELS.b100.tee, caddie: false, bag: defaultBag('b100'), mode: 'single', round: null, tour: null, best: {}, outbox: [] };
const newSeed = () => Math.floor(Math.random() * 1e9);
export const teeOf = (hole: Hole, tee: number) => hole.tees[Math.min(tee, hole.tees.length - 1)];
export const bestKey = (hole: string, tee: number) => `${hole}/${tee}`;
const newRound = (hole: string, tee: number, windSeed = newSeed()): Round => ({ hole, tee, windSeed, luckSeed: newSeed(), ball: { ...teeOf(holeOf(hole), tee).at, surface: 'tee' }, strokes: 0, shots: [], relief: null, done: false });

const currentOf = (s: Saved) => (s.mode === 'nine' ? (s.tour?.round ?? null) : s.round);
const withRound = (s: Saved, round: Round): Saved => (s.mode === 'nine' ? (s.tour ? { ...s, tour: { ...s.tour, round } } : s) : { ...s, round });
const judged = (r: Round) => r.shots.every((x) => x.iq !== null);

/** Xong hố và đã chấm đủ mọi cú thì ghi kết quả */
function settle(s: Saved): Saved {
  const r = currentOf(s);
  if (!r?.done || !judged(r)) return s;
  const result = resultOf(holeOf(r.hole), r.shots);
  if (s.mode === 'single') return { ...s, outbox: [...s.outbox, { id: `h${r.luckSeed}`, date: new Date().toISOString(), tee: r.tee, level: s.level, holes: [result] }] };
  const tour = s.tour!;
  const results = [...tour.results, result];
  return { ...s, tour: { ...tour, results }, outbox: results.length === NINE.length ? [...s.outbox, { id: tour.id, date: tour.date, tee: tour.tee, level: s.level, holes: results }] : s.outbox };
}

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

export type Played = { index: number; from: Ball; choice: Choice; release: number; result: Result; world: World; verdict: Verdict | null };

/** `history` và `onFinish`: nơi cất kết quả các vòng đã chơi, do màn hình ngoài quyết định; `onFinish` là null khi nơi đó chưa sẵn sàng */
function useSim(history: Record<string, RoundResult>, onFinish: ((r: RoundResult) => void) | null) {
  const [saved, setSaved] = useState<Saved>(fresh);
  const [ready, setReady] = useState(false);
  const [played, setPlayed] = useState<Played | null>(null);
  /** Chỉ tính toán khi màn hình chơi đang mở */
  const [open, setOpen] = useState(false);
  const advice = useRef<{ from: Ball; found: Advice | null } | null>(null);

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

  const { outbox } = saved;
  useEffect(() => {
    if (!outbox.length || !onFinish) return;
    outbox.forEach(onFinish);
    Promise.resolve().then(() => setSaved((s) => ({ ...s, outbox: s.outbox.filter((r) => !outbox.includes(r)) })));
  }, [outbox, onFinish]);

  const { bag, level, tour } = saved;
  const round = currentOf(saved);
  const hole = holeOf(round?.hole ?? HOLES[0].id);
  const windSeed = round?.windSeed;
  const ball = round?.ball;
  const active = open && !!round && !round.done && !round.relief;

  // Tìm sẵn lựa chọn tốt nhất trong lúc người chơi đang ngắm
  useEffect(() => {
    if (!active || !ball || windSeed === undefined) return;
    let live = true;
    const mine: { from: Ball; found: Advice | null } = { from: ball, found: null };
    advice.current = mine;
    findBest({ hole, bag, level, wind: drawWind(windSeed) }, ball, () => !live).then((a) => {
      mine.found = a;
    });
    return () => {
      live = false;
    };
  }, [active, ball, bag, level, windSeed, hole]);

  // Chấm lần lượt những cú chưa có điểm, kể cả cú còn sót từ lần mở app trước
  const todo = round ? round.shots.findIndex((x) => x.iq === null) : -1;
  const shot = round?.shots[todo];
  const luckSeed = round?.luckSeed;
  useEffect(() => {
    if (!open || !shot) return;
    let live = true;
    const world: World = { hole, bag, level: shot.level, wind: shot.wind };
    const ahead = advice.current?.from === shot.from ? advice.current.found : null;
    Promise.resolve(ahead ?? findBest(world, shot.from, () => !live)).then((a) => {
      if (!a || !live) return;
      const verdict = judge(world, shot.from, shot.choice, a);
      setPlayed((p) => (p?.index === todo ? { ...p, verdict } : p));
      setSaved((s) => {
        const r = currentOf(s);
        if (r?.luckSeed !== luckSeed || r?.shots[todo]?.iq !== null) return s;
        return settle(withRound(s, { ...r, shots: r.shots.map((x, i) => (i === todo ? { ...x, iq: verdict.iq, loss: verdict.loss } : x)) }));
      });
    });
    return () => {
      live = false;
    };
  }, [open, shot, todo, luckSeed, hole, bag]);

  const patch = useCallback((p: Partial<Pick<Saved, 'unit' | 'caddie' | 'bag' | 'tee'>>) => setSaved((s) => ({ ...s, ...p })), []);

  const shoot = useCallback(
    (choice: Choice, release: number) => {
      if (!round || round.done || round.relief) return;
      const world: World = { hole, bag, level, wind: drawWind(round.windSeed) };
      const from = round.ball;
      const index = round.shots.length;
      const seed = round.luckSeed + index * 7919;
      const result = hit(world, from, choice, drawLuck(seeded(seed)), true, release);
      const penalty = result.end.surface === 'water' || result.end.surface === 'ob';
      const strokes = round.strokes + 1;
      const next: Shot = { from, choice, club: bag.find((c) => c.id === choice.club) ?? null, level, wind: world.wind, seed, release, end: result.end, holed: result.holed, penalty, iq: null, loss: null };
      const key = bestKey(round.hole, round.tee);
      setPlayed({ index, from, choice, release, result, world, verdict: null });
      setSaved((s) =>
        withRound(result.holed ? { ...s, best: { ...s.best, [key]: Math.min(s.best[key] ?? 99, strokes) } } : s, {
          ...round,
          strokes,
          shots: [...round.shots, next],
          ball: penalty ? from : result.end,
          relief: penalty ? reliefs(hole, from, result) : null,
          done: result.holed,
        }),
      );
    },
    [round, bag, level, hole],
  );

  const drop = useCallback((r: Relief) => {
    setPlayed(null);
    setSaved((s) => {
      const now = currentOf(s);
      return now ? withRound(s, { ...now, ball: r.ball, relief: null, strokes: now.strokes + 1 }) : s;
    });
  }, []);

  /** Mở một hố lẻ: đang chơi dở đúng hố và tee đó thì chơi tiếp */
  const openHole = useCallback((id: string) => {
    setPlayed(null);
    setSaved((s) => ({ ...s, mode: 'single', round: s.round && !s.round.done && s.round.hole === id && s.round.tee === s.tee ? s.round : newRound(id, s.tee) }));
  }, []);
  /** Chơi lại hố lẻ từ đầu */
  const restart = useCallback((sameWind: boolean) => {
    setPlayed(null);
    setSaved((s) => (s.mode === 'single' && s.round ? { ...s, round: newRound(s.round.hole, s.round.tee, sameWind ? s.round.windSeed : undefined) } : s));
  }, []);
  /** Vào vòng 9 hố: chơi tiếp vòng dở, không có thì bắt đầu vòng mới */
  const openNine = useCallback(() => {
    setPlayed(null);
    setSaved((s) => {
      if (s.tour && s.tour.results.length < NINE.length) return { ...s, mode: 'nine' };
      const date = new Date().toISOString();
      return { ...s, mode: 'nine', tour: { id: `n${newSeed()}`, date, tee: s.tee, round: newRound(NINE[0].id, s.tee), results: [] } };
    });
  }, []);
  const nextHole = useCallback(() => {
    setPlayed(null);
    setSaved((s) => {
      const t = s.tour;
      return s.mode === 'nine' && t && t.round.done && t.results.length < NINE.length ? { ...s, tour: { ...t, round: newRound(NINE[t.results.length].id, t.tee) } } : s;
    });
  }, []);
  const dropNine = useCallback(() => setSaved((s) => ({ ...s, tour: null, mode: 'single' })), []);

  /** Đổi trình độ và tee hợp với trình độ đó; túi chưa sửa tay thì đổi theo khoảng cách mẫu */
  const setLevel = useCallback((next: Level) => {
    setSaved((s) => ({ ...s, level: next, tee: LEVELS[next].tee, bag: JSON.stringify(s.bag) === JSON.stringify(defaultBag(s.level)) ? defaultBag(next) : s.bag }));
  }, []);
  const clearPlayed = useCallback(() => setPlayed(null), []);

  return useMemo(() => {
    const world: World | null = round ? { hole, bag, level, wind: drawWind(round.windSeed) } : null;
    return {
      ...saved, history, ready, round, hole, world, played, shoot, drop, openHole, restart, openNine, nextHole, dropNine, setLevel, patch, clearPlayed, setOpen,
      /** Vòng 9 hố còn chơi dở */
      going: tour && tour.results.length < NINE.length ? tour : null,
      /** Mọi cú của hố này đã chấm xong */
      judged: !!round && judged(round),
      suggested: world && round?.relief ? bestRelief(world, round.relief) : null,
      levelLabel: LEVELS[level].label,
    };
  }, [saved, history, ready, round, hole, bag, level, tour, played, shoot, drop, openHole, restart, openNine, nextHole, dropNine, setLevel, patch, clearPlayed]);
}
export type SimApi = ReturnType<typeof useSim>;

const SimContext = createContext<SimApi | null>(null);
export function SimProvider({ history, onFinish, children }: { history: Record<string, RoundResult>; onFinish: ((r: RoundResult) => void) | null; children: ReactNode }) {
  return <SimContext.Provider value={useSim(history, onFinish)}>{children}</SimContext.Provider>;
}
export function useGame() {
  const ctx = useContext(SimContext);
  if (!ctx) throw new Error('useGame must be used inside SimProvider');
  return ctx;
}
