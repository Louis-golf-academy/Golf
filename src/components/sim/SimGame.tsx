import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/theme';
import { bearing, dir, dist, nextTarget, plan, spreadOf, strikeOf } from '../../sim/engine.ts';
import { terrainOf } from '../../sim/terrain.ts';
import { far, near, SURFACE_LABEL, toUnit, windSide, windText } from '../../sim/text.ts';
import { NINE } from '../../sim/holes.ts';
import type { Choice, Pt, ShotKind } from '../../sim/types.ts';
import { bestKey, defaultChoice, teeOf, useGame, type SimApi } from '../../sim/SimProvider.tsx';
import { HoldButton } from './HoldButton';
import { HoleMap } from './HoleMap';
import { Button, ReliefChooser, Scorecard, ShotReport } from './ResultPanel';
import { RoundStrip } from './RoundSummary';
import { ShotPanel } from './ShotPanel';

const TRIAL = { soft: 'hơi sớm, bóng sẽ ngắn.', good: 'chuẩn, bóng đi đúng tầm.', over: 'hơi muộn, bóng dễ lệch.' };

/** Màn hình đánh một hố, dùng cho cả hố lẻ và vòng 9 hố */
export function SimGame({ onBag, onLeave, onResult }: { onBag: () => void; onLeave: () => void; onResult: (id: string) => void }) {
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
        <Text style={st.body}>Chưa chọn hố nào.</Text>
        <Button text="Chọn hố ở tab Chiến thuật" onPress={onLeave} />
      </View>
    );
  // Sang hố mới thì dựng lại màn hình từ đầu
  return <Play key={round.luckSeed} api={api} round={round} onBag={onBag} onLeave={onLeave} onResult={onResult} />;
}

function Play({ api, round, onBag, onLeave, onResult }: { api: SimApi; round: NonNullable<SimApi['round']>; onBag: () => void; onLeave: () => void; onResult: (id: string) => void }) {
  const { hole, world, unit, played, bag, tour, judged } = api;
  const { ball, strokes, shots, done, tee, relief } = round;
  const nine = api.mode === 'nine' ? tour : null;
  const upNext = nine ? NINE[nine.results.length] : undefined;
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
  const here = played ? played.from : ball;

  const viewNow = (): { pts: Pt[]; margin: number } => {
    if (whole) return { pts: [teeOf(hole, tee).at, ...(hole.path ?? []), hole.pin], margin: 24 };
    if (played) {
      const d = dist(played.from, played.result.end);
      return { pts: [played.from, played.result.land, played.result.end, ...(d < 40 ? [hole.pin] : [])], margin: d < 40 ? Math.max(1.5, d * 0.25) : 30 };
    }
    const d = dist(ball, hole.pin);
    if (d < 260) return { pts: [ball, hole.pin], margin: Math.max(1.2, Math.min(28, d * 0.3)) };
    const b = dir(bearing(ball, nextTarget(hole, ball)));
    return { pts: [ball, { x: ball.x + b.x * 265, y: ball.y + b.y * 265 }], margin: 20 };
  };
  const view = viewNow();

  if (!world) return null;
  const p = plan(world.bag, choice);
  const sd = spreadOf(world, ball.surface, choice);
  const left = dist(here, hole.pin);
  const t = terrainOf(hole);
  const rise = Math.round(toUnit(t.elevationAt(hole.pin.y) - t.elevationAt(here.y), unit));
  const onGreen = here.surface === 'green';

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
    <HoleMap
      hole={hole}
      unit={unit}
      ball={ball}
      view={view.pts}
      viewMargin={view.margin}
      aim={waiting ? { deg: choice.aim, carry: p.carry, total: p.carry + p.roll, side: sd.side, long: sd.long } : null}
      onAim={(deg) => setChoice({ ...choice, aim: deg })}
      trail={shots.slice(0, played ? -1 : undefined).map((s) => ({ from: s.from, to: s.end }))}
      shot={played ? { from: played.from, aim: played.choice.aim, result: played.result } : null}
      still={still}
      onLanded={() => setLanded(true)}
    >
      <View style={st.hud} pointerEvents="none">
        <View style={st.pill}>
          <Text style={st.pillBig}>{onGreen ? near(left, unit) : far(left, unit)}</Text>
          <Text style={st.pillText}>
            {hole.name.replace('Long Biên ', 'Hố ')} · par {hole.par}
          </Text>
          <Text style={st.pillText}>
            Cú {played || done ? strokes : strokes + 1} · {SURFACE_LABEL[here.surface]}
            {!onGreen && rise ? ` · cờ ${rise > 0 ? 'cao' : 'thấp'} hơn ${Math.abs(rise)} ${unit}` : ''}
          </Text>
        </View>
        <View style={[st.pill, st.wind]} accessibilityLabel={`Gió ${windText(world.wind, unit)}, ${windSide(world.wind, choice.aim)}`}>
          <Text style={[st.windArrow, { transform: [{ rotate: `${world.wind.to}deg` }] }]}>↑</Text>
          <View>
            <Text style={st.pillText}>Gió</Text>
            <Text style={st.windText}>{windText(world.wind, unit)}</Text>
          </View>
        </View>
      </View>
      {waiting && !onGreen && (
        <>
          {choice.kind === 'full' && (
            <View style={st.legend} pointerEvents="none">
              <View style={st.legendSpot} />
              <Text style={st.legendText}>Vùng dễ rơi</Text>
            </View>
          )}
          <Pressable onPress={() => setWhole(!whole)} style={st.zoom} accessibilityRole="button">
            <Text style={st.zoomText}>{whole ? 'Xem gần' : 'Xem cả hố'}</Text>
          </Pressable>
        </>
      )}
    </HoleMap>
  );

  let panel;
  if (flying) panel = <Text style={st.flying}>{played.choice.kind === 'putt' ? 'Bóng đang lăn…' : 'Bóng đang bay…'}</Text>;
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
                <RoundStrip results={nine.results} />
                <Button quiet text={upNext ? 'Nghỉ, chơi tiếp sau' : 'Về tab Chiến thuật'} onPress={onLeave} />
              </>
            ) : (
              <>
                <Button text="Chơi lại, gió như cũ" onPress={() => api.restart(true)} />
                <Button quiet text="Chơi lại với gió khác" onPress={() => api.restart(false)} />
                <Button quiet text="Chọn hố khác" onPress={onLeave} />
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
            {trial === null ? 'Lần đầu chơi? Tập thanh lực trước, không tính gậy.' : trial === 'on' ? 'Giữ nút vàng, thả tay khi thanh chạm vạch.' : `Thả ở ${Math.round(trial * 100)}%: ${TRIAL[strikeOf(trial).quality]}`}
          </Text>
          <Pressable onPress={() => setTrial(trial === null ? 'on' : null)} style={st.trialButton} accessibilityRole="button">
            <Text style={st.linkText}>{trial === null ? 'Tập thử' : 'Đánh thật'}</Text>
          </Pressable>
        </View>
      )}
      <HoldButton label={choice.kind === 'putt' ? 'Putt' : 'Đánh'} trial={trial !== null} onRelease={shoot} />
    </View>
  ) : played && landed && !relief ? <Button text={done ? 'Xem kết quả hố' : 'Đánh tiếp'} onPress={next} /> : !nine || !done || played ? null : !judged ? (
    <Text style={st.wait}>Đang chấm Strategy IQ…</Text>
  ) : upNext ? (
    <Button text={`Sang hố ${upNext.name.replace('Long Biên ', '')}`} onPress={api.nextHole} />
  ) : (
    <Button text="Xem kết quả vòng" onPress={() => onResult(nine.id)} />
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
                <Text style={st.linkText}>Túi gậy</Text>
              </Pressable>
              {shots.length > 0 && !nine && (
                <Pressable onPress={() => api.restart(true)} hitSlop={6} style={st.link} accessibilityRole="button">
                  <Text style={st.linkText}>Chơi lại từ đầu</Text>
                </Pressable>
              )}
              <Pressable onPress={onLeave} hitSlop={6} style={st.link} accessibilityRole="button">
                <Text style={st.linkText}>{nine ? 'Nghỉ, chơi tiếp sau' : 'Đổi hố, tee'}</Text>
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
  hud: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  pill: { backgroundColor: 'rgba(12,40,26,0.82)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, flexShrink: 1 },
  pillBig: { color: '#fff', fontSize: 20, lineHeight: 24, fontWeight: '800' },
  pillText: { color: '#E4F1E8', fontSize: 13, lineHeight: 18 },
  wind: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  windArrow: { color: '#FFE08A', fontSize: 28, lineHeight: 34, width: 34, height: 34, textAlign: 'center', fontWeight: '800' },
  windText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  legend: { position: 'absolute', left: 10, bottom: 26, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(12,40,26,0.82)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  legendSpot: { width: 20, height: 11, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', backgroundColor: 'rgba(255,255,255,0.35)' },
  legendText: { color: '#fff', fontSize: 13, lineHeight: 18 },
  trial: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trialText: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.ink },
  trialButton: { minHeight: 44, justifyContent: 'center' },
  zoom: { position: 'absolute', right: 10, bottom: 26, minHeight: 44, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 20, paddingHorizontal: 14 },
  zoomText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  flying: { fontSize: 17, fontWeight: '700', color: colors.green, textAlign: 'center', paddingVertical: 16 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 4 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
});
