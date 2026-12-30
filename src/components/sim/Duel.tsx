import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playCall, SocialError } from '../../lib/socialApi';
import { errorText } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { capOf, contestHole, contestWorld, type Command, type ContestConfig, type ContestState, type Outcome } from '../../sim/contest.ts';
import { defaultChoice } from '../../sim/defaultChoice.ts';
import { spreadOf } from '../../sim/engine.ts';
import { useGame } from '../../sim/SimProvider.tsx';
import { near, outcomeTitle, scoreName, SURFACE_LABEL } from '../../sim/text.ts';
import type { Choice, ShotKind } from '../../sim/types.ts';
import { CourseView } from './CourseView';
import { HoldButton } from './HoldButton';
import { Button, ReliefChooser } from './ResultPanel';
import { ShotPanel } from './ShotPanel';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

type View_ = { config: ContestConfig; state: ContestState; version: number; status: string; output: Outcome | null };
type Pending = { id: string; version: number; command: Command };
type Fly = { index: number; outcome: Extract<Outcome, { type: 'shot' }>; before: ContestState };

/** Lượt thi đấu 2D. Máy này chỉ gửi lựa chọn; máy chủ tính đường bóng và số gậy */
export function Duel({ challenge, onDone }: { challenge: string; onDone: () => void }) {
  useLang();
  const { unit } = useGame();
  const [now, setNow] = useState<View_ | null>(null);
  const [fly, setFly] = useState<Fly | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pending = useRef<Pending | null>(null);
  const key = `golf-louis/duel/${challenge}`;

  const accept = useCallback((next: View_, before: View_ | null) => {
    if (next.output?.type === 'shot' && before) setFly({ index: before.version, outcome: next.output, before: before.state });
    setNow(next);
  }, []);

  /** Gửi lệnh đang chờ. Cùng mã lệnh nên gửi lại bao nhiêu lần cũng chỉ tính một cú */
  const flush = useCallback(
    async (before: View_) => {
      if (!pending.current) return;
      setSending(true);
      setProblem(null);
      try {
        const next = await playCall<View_>({ challenge, ...pending.current });
        pending.current = null;
        await AsyncStorage.removeItem(key).catch(() => {});
        accept(next, before);
      } catch (e) {
        const code = e instanceof SocialError ? e.code : 'NETWORK';
        // Mất mạng thì giữ lệnh để gửi lại; máy chủ từ chối thì bỏ lệnh và tải lại đúng trạng thái
        if (code !== 'NETWORK') {
          pending.current = null;
          await AsyncStorage.removeItem(key).catch(() => {});
          const fresh = await playCall<View_>({ challenge }).catch(() => null);
          if (fresh) setNow(fresh);
        }
        setProblem(code);
      } finally {
        setSending(false);
      }
    },
    [accept, challenge, key],
  );

  const open = useCallback(async () => {
    setProblem(null);
    try {
      const fresh = await playCall<View_>({ challenge });
      setNow(fresh);
      const saved = JSON.parse((await AsyncStorage.getItem(key).catch(() => null)) ?? 'null') as Pending | null;
      if (!saved || pending.current) return;
      pending.current = saved;
      await flush(fresh);
    } catch (e) {
      setProblem(e instanceof SocialError ? e.code : 'NETWORK');
    }
  }, [challenge, flush, key]);
  useEffect(() => {
    Promise.resolve().then(open);
  }, [open]);

  const send = async (command: Command) => {
    if (!now || sending || pending.current) return;
    pending.current = { id: Crypto.randomUUID(), version: now.version, command };
    setSending(true);
    await AsyncStorage.setItem(key, JSON.stringify(pending.current)).catch(() => {});
    await flush(now);
  };

  if (!now)
    return (
      <View style={st.center}>
        {problem ? (
          <>
            <Text style={st.text}>{errorText(problem)}</Text>
            <Button text={tr('Thử lại')} onPress={open} />
            <Button quiet text={tr('Về trang thử thách')} onPress={onDone} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.green} />
        )}
      </View>
    );
  if (!fly && (now.status !== 'playing' && now.status !== 'accepted'))
    return (
      <View style={st.center}>
        <Text style={st.text}>{problem ? errorText(problem) : tr('Bạn đã chơi xong lượt này.')}</Text>
        <Button text={tr('Xem thử thách')} onPress={onDone} />
      </View>
    );
  // Đang diễn cú vừa đánh thì vẽ theo trạng thái trước cú đó, kể cả khi hố đã xong
  const state = fly ? fly.before : now.state;
  return <Turn key={state.done.length} config={now.config} state={state} after={now.state} over={now.status === 'finished'} fly={fly} unit={unit} sending={sending} problem={problem} onRetry={() => flush(now)} onSend={send} onNext={() => setFly(null)} onDone={onDone} />;
}

function Turn({ config, state, after, over, fly, unit, sending, problem, onRetry, onSend, onNext, onDone }: {
  config: ContestConfig;
  state: ContestState;
  after: ContestState;
  over: boolean;
  fly: Fly | null;
  unit: ReturnType<typeof useGame>['unit'];
  sending: boolean;
  problem: string | null;
  onRetry: () => void;
  onSend: (c: Command) => void;
  onNext: () => void;
  onDone: () => void;
}) {
  useLang();
  const index = state.done.length;
  const world = contestWorld(config, index);
  const { hole, bag } = world;
  const { ball } = state;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 640 && width > height * 0.8;

  const [turn, setTurn] = useState(() => ({ shots: state.shots, x: ball.x, y: ball.y, choice: defaultChoice(hole, bag, ball) }));
  if (turn.shots !== state.shots || turn.x !== ball.x || turn.y !== ball.y) setTurn({ shots: state.shots, x: ball.x, y: ball.y, choice: defaultChoice(hole, bag, ball) });
  const { choice } = turn;
  const setChoice = (c: Choice) => setTurn((t) => ({ ...t, choice: c }));
  const [whole, setWhole] = useState(false);
  const [caddie, setCaddie] = useState(false);
  const [landed, setLanded] = useState<number | null>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  const down = !!fly && landed === fly.index;
  const waiting = !fly && !state.relief;
  const ended = fly?.outcome.hole ?? null;
  const played = fly ? { from: fly.outcome.from, choice: fly.outcome.choice, result: fly.outcome.result } : null;
  const total = after.done.reduce((n, h) => n + h.strokes, 0);
  const side = spreadOf(world, ball.surface, choice).side;

  let panel;
  if (fly && !down) panel = <Text style={st.flying}>{fly.outcome.choice.kind === 'putt' ? tr('Bóng đang lăn…') : tr('Bóng đang bay…')}</Text>;
  else if (fly && ended)
    panel = (
      <View style={{ gap: 6 }}>
        <Text style={st.big}>{ended.pickup ? tr('Nhặt bóng ở {0} gậy', ended.strokes) : scoreName(ended.strokes, hole.par)}</Text>
        <Text style={st.text}>
          {ended.pickup ? tr('Đã chạm giới hạn {0} gậy của hố par {1}.', capOf(hole), hole.par) : tr('{0} gậy, par {1}, {2} putt{3}.', ended.strokes, hole.par, ended.putts, ended.penalties ? tr(', {0} gậy phạt', ended.penalties) : '')}
        </Text>
        <Text style={st.muted}>{tr('Tổng của bạn sau {0} hố: {1} gậy. Điểm của bạn bè hiện khi mọi người chơi xong.', after.done.length, total)}</Text>
      </View>
    );
  else if (fly)
    panel = (
      <View style={{ gap: 4 }}>
        <Text style={st.title}>{outcomeTitle(world, fly.outcome.result, unit)}</Text>
        <Text style={st.muted}>{after.relief ? tr('Mất 1 gậy phạt. Chọn cách xử lý ở bước tiếp theo.') : tr('Bóng nằm ở {0}, còn {1} tới cờ.', SURFACE_LABEL[after.ball.surface].toLowerCase(), near(Math.hypot(after.ball.x - hole.pin.x, after.ball.y - hole.pin.y), unit))}</Text>
      </View>
    );
  else if (state.relief) panel = <ReliefChooser options={state.relief} suggested={null} hole={hole} unit={unit} onPick={(r) => onSend({ type: 'drop', relief: r.id })} />;
  else
    panel = (
      <ShotPanel world={world} ball={ball} choice={choice} unit={unit} caddie={caddie} side={side * 1.5} wide={wide} onChoice={setChoice} onKind={(k: ShotKind) => setChoice({ ...defaultChoice(hole, bag, ball, k), aim: choice.aim })} onCaddie={() => setCaddie(!caddie)} />
    );

  let cta = null;
  if (problem === 'NETWORK')
    cta = (
      <View style={{ gap: 8 }}>
        <Text style={st.text}>{tr('Mất mạng khi gửi cú đánh. Lựa chọn của bạn vẫn được giữ và chỉ tính một lần.')}</Text>
        <Button text={sending ? tr('Đang gửi lại…') : tr('Gửi lại')} onPress={onRetry} />
      </View>
    );
  else if (sending) cta = <Text style={st.flying}>{tr('Đang gửi cú đánh…')}</Text>;
  else if (waiting) cta = config.bar ? <HoldButton label={choice.kind === 'putt' ? 'Putt' : tr('Đánh')} onRelease={(release) => onSend({ type: 'shot', choice, release })} /> : <Button text={choice.kind === 'putt' ? 'Putt' : tr('Đánh')} onPress={() => onSend({ type: 'shot', choice, release: 0.8 })} />;
  else if (fly && down) cta = over ? <Button text={tr('Xem thử thách')} onPress={onDone} /> : <Button text={ended ? tr('Sang {0}', contestHole(config, after.done.length).name.replace(tr('Long Biên'), tr('hố'))) : tr('Đánh tiếp')} onPress={onNext} />;

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      <CourseView
        world={world}
        unit={unit}
        ball={played ? { ...(fly!.outcome.result.end) } : ball}
        choice={choice}
        stroke={state.strokes + 1}
        waiting={waiting && !sending}
        played={played}
        trail={state.trail}
        start={hole.tees[config.tee].at}
        whole={whole}
        still={still}
        onWhole={() => setWhole(!whole)}
        onAim={(deg) => setChoice({ ...choice, aim: deg })}
        onLanded={() => fly && setLanded(fly.index)}
      />
      <View style={[st.panel, wide ? { width: Math.min(420, width * 0.46), borderTopLeftRadius: 0, borderTopRightRadius: 0 } : { maxHeight: '62%', marginTop: -14 }]}>
        <ScrollView style={wide ? { flex: 1 } : { flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 8, gap: 10 }}>
          <Text style={st.muted}>{tr('Hố {0}/{1} · tối đa {2} gậy · túi gậy chuẩn', index + 1, config.holes.length, capOf(hole))}</Text>
          {!!problem && problem !== 'NETWORK' && <Text style={[st.text, { color: '#A33' }]}>{errorText(problem)}</Text>}
          {panel}
        </ScrollView>
        {cta && <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12 + insets.bottom }}>{cta}</View>}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: 14, padding: 24 },
  panel: { backgroundColor: colors.card, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  text: { fontSize: 15, lineHeight: 22, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: colors.ink },
  big: { fontSize: 28, lineHeight: 36, fontWeight: '800', color: colors.green },
  flying: { fontSize: 17, fontWeight: '700', color: colors.green, textAlign: 'center', paddingVertical: 16 },
});
