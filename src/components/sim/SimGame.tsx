import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/theme';
import { spreadOf, strikeOf } from '../../sim/engine.ts';
import { courseOf, shortName } from '../../sim/holes.ts';
import type { Choice, ShotKind } from '../../sim/types.ts';
import { bestKey, defaultChoice, teeOf, useGame, type SimApi } from '../../sim/SimProvider.tsx';
import { HoldButton } from './HoldButton';
import { CourseView } from './CourseView';
import { Button, ReliefChooser, Scorecard, ShotReport } from './ResultPanel';
import { RoundStrip } from './RoundSummary';
import { ShotPanel } from './ShotPanel';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const TRIAL = { get soft() { return tr('hơi sớm, bóng sẽ ngắn.'); }, get good() { return tr('chuẩn, bóng đi đúng tầm.'); }, get over() { return tr('hơi muộn, bóng dễ lệch.'); } };

/** Màn hình đánh một hố, dùng cho cả hố lẻ và vòng 9 hố */
export function SimGame({ onBag, onLeave, onResult }: { onBag: () => void; onLeave: () => void; onResult: (id: string) => void }) {
  useLang();
  const api = useGame();
  const { setOpen, round, ready } = api;
  useEffect(() => {
    setOpen(true);
    return () => setOpen(false);
  }, [setOpen]);
  if (!ready) return <View style={{ flex: 1 }} />;
  if (!round)
    return (
      <View style={{ padding: 16, gap: 14 }}>
        <Text style={st.body}>{tr('Chưa chọn hố nào.')}</Text>
        <Button text={tr('Chọn hố ở tab Chiến thuật')} onPress={onLeave} />
      </View>
    );
  // Sang hố mới thì dựng lại màn hình từ đầu
  return <Play key={round.luckSeed} api={api} round={round} onBag={onBag} onLeave={onLeave} onResult={onResult} />;
}

function Play({ api, round, onBag, onLeave, onResult }: { api: SimApi; round: NonNullable<SimApi['round']>; onBag: () => void; onLeave: () => void; onResult: (id: string) => void }) {
  useLang();
  const { hole, world, unit, played, bag, tour, judged } = api;
  const { ball, strokes, shots, done, tee, relief } = round;
  const nine = api.mode === 'nine' ? tour : null;
  const upNext = nine ? courseOf(round.hole).holes[nine.results.length] : undefined;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Máy gập mở ra hoặc màn hình ngang: bản đồ bên trái, bảng điều khiển bên phải
  const wide = width >= 640 && width > height * 0.8;

  const [turn, setTurn] = useState(() => ({ ball, bag, choice: defaultChoice(hole, bag, ball) }));
  if (turn.ball !== ball || turn.bag !== bag) setTurn({ ball, bag, choice: turn.ball === ball && bag.some((c) => c.on && c.id === turn.choice.club) ? turn.choice : defaultChoice(hole, bag, ball) });
  const { choice } = turn;
  const setChoice = (c: Choice) => setTurn((t) => ({ ...t, choice: c }));

  const [landed, setLanded] = useState(false);
  const [whole, setWhole] = useState(false);
  /** Người chưa chơi hố nào được tập thanh lực trước; số là chỗ vừa thả */
  const [trial, setTrial] = useState<number | 'on' | null>(null);
  const newcomer = shots.length === 0 && Object.keys(api.history).length === 0;
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  const flying = !!played && !landed;
  const waiting = !played && !relief && !done;

  if (!world) return null;
  const sd = spreadOf(world, ball.surface, choice);

  const next = () => {
    api.clearPlayed();
    setLanded(false);
  };
  const shoot = (release: number) => {
    if (trial !== null) return setTrial(release);
    setWhole(false);
    setLanded(false);
    api.shoot(choice, release);
  };
  const map = (
    <CourseView
      world={world}
      unit={unit}
      ball={ball}
      choice={choice}
      stroke={played || done ? strokes : strokes + 1}
      waiting={waiting}
      played={played}
      trail={shots.slice(0, played ? -1 : undefined).map((s) => ({ from: s.from, to: s.end }))}
      start={teeOf(hole, tee).at}
      whole={whole}
      still={still}
      onWhole={() => setWhole(!whole)}
      onAim={(deg) => setChoice({ ...choice, aim: deg })}
      onLanded={() => setLanded(true)}
    />
  );

  let panel;
  if (flying) panel = <Text style={st.flying}>{played.choice.kind === 'putt' ? tr('Bóng đang lăn…') : tr('Bóng đang bay…')}</Text>;
  else if (waiting)
    panel = (
      <ShotPanel
        world={world}
        ball={ball}
        choice={choice}
        unit={unit}
        caddie={api.caddie}
        side={sd.side * 1.5}
        wide={wide}
        onChoice={setChoice}
        onKind={(k: ShotKind) => setChoice({ ...defaultChoice(hole, bag, ball, k), aim: choice.aim })}
        onCaddie={() => api.patch({ caddie: !api.caddie })}
      />
    );
  else
    panel = (
      <View style={{ gap: 16 }}>
        {played && <ShotReport key={shots.length} played={played} unit={unit} />}
        {relief && (
          <ReliefChooser
            options={relief}
            suggested={api.suggested}
            hole={hole}
            unit={unit}
            onPick={(r) => {
              setLanded(false);
              api.drop(r);
            }}
          />
        )}
        {done && !played && (
          <>
            <Scorecard hole={hole} strokes={strokes} shots={shots} best={api.best[bestKey(hole.id, tee)] ?? null} unit={unit} />
            {nine ? (
              <>
                <RoundStrip holes={courseOf(round.hole).holes} results={nine.results} />
                <Button quiet text={upNext ? tr('Nghỉ, chơi tiếp sau') : tr('Về tab Chiến thuật')} onPress={onLeave} />
              </>
            ) : (
              <>
                <Button text={tr('Chơi lại, gió như cũ')} onPress={() => api.restart(true)} />
                <Button quiet text={tr('Chơi lại với gió khác')} onPress={() => api.restart(false)} />
                <Button quiet text={tr('Chọn hố khác')} onPress={onLeave} />
              </>
            )}
          </>
        )}
      </View>
    );
  const cta = waiting ? (
    <View style={{ gap: 4 }}>
      {(newcomer || trial !== null) && (
        <View style={st.trial}>
          <Text style={st.trialText} accessibilityLiveRegion="polite">
            {trial === null ? tr('Lần đầu chơi? Tập thanh lực trước, không tính gậy.') : trial === 'on' ? tr('Giữ nút vàng, thả tay khi thanh chạm vạch.') : tr('Thả ở {0}%: {1}', Math.round(trial * 100), TRIAL[strikeOf(trial).quality])}
          </Text>
          <Pressable onPress={() => setTrial(trial === null ? 'on' : null)} style={st.trialButton} accessibilityRole="button">
            <Text style={st.linkText}>{trial === null ? tr('Tập thử') : tr('Đánh thật')}</Text>
          </Pressable>
        </View>
      )}
      <HoldButton label={choice.kind === 'putt' ? 'Putt' : tr('Đánh')} trial={trial !== null} onRelease={shoot} />
    </View>
  ) : played && landed && !relief ? <Button text={done ? tr('Xem kết quả hố') : tr('Đánh tiếp')} onPress={next} /> : !nine || !done || played ? null : !judged ? (
    <Text style={st.wait}>{tr('Đang chấm Strategy IQ…')}</Text>
  ) : upNext ? (
    <Button text={tr('Sang hố {0}', shortName(upNext))} onPress={api.nextHole} />
  ) : (
    <Button text={tr('Xem kết quả vòng')} onPress={() => onResult(nine.id)} />
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      {map}
      <View style={[st.panel, wide ? { width: Math.min(420, width * 0.46), borderTopLeftRadius: 0, borderTopRightRadius: 0 } : { maxHeight: '62%', marginTop: -14 }]}>
        <ScrollView key={waiting ? 'aim' : flying ? 'fly' : done && !played ? 'card' : 'report'} style={wide ? { flex: 1 } : { flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: cta ? 8 : 14 + insets.bottom }}>
          {panel}
          {waiting && (
            <View style={st.links}>
              <Pressable onPress={onBag} hitSlop={6} style={st.link} accessibilityRole="button">
                <Text style={st.linkText}>{tr('Túi gậy')}</Text>
              </Pressable>
              {shots.length > 0 && !nine && (
                <Pressable onPress={() => api.restart(true)} hitSlop={6} style={st.link} accessibilityRole="button">
                  <Text style={st.linkText}>{tr('Chơi lại từ đầu')}</Text>
                </Pressable>
              )}
              <Pressable onPress={onLeave} hitSlop={6} style={st.link} accessibilityRole="button">
                <Text style={st.linkText}>{nine ? tr('Nghỉ, chơi tiếp sau') : tr('Đổi hố, tee')}</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
        {cta && <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12 + insets.bottom }}>{cta}</View>}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  wait: { fontSize: 15, color: colors.muted, textAlign: 'center', paddingVertical: 14 },
  panel: { backgroundColor: colors.card, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  trial: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trialText: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.ink },
  trialButton: { minHeight: 44, justifyContent: 'center' },
  flying: { fontSize: 17, fontWeight: '700', color: colors.green, textAlign: 'center', paddingVertical: 16 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 4 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
});
