import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../../lib/theme';
import { bearing, dir, dist, plan, spreadOf } from '../../sim/engine.ts';
import { terrainOf } from '../../sim/terrain.ts';
import { far, near, SURFACE_LABEL, toUnit, windSide, windText } from '../../sim/text.ts';
import { HOLES } from '../../sim/holes.ts';
import type { Choice, Pt, ShotKind } from '../../sim/types.ts';
import { bestKey, defaultChoice, teeOf, useRound, type RoundApi } from '../../sim/useRound.ts';
import { BagEditor } from './BagEditor';
import { HoldButton } from './HoldButton';
import { HoleMap, IMAGES } from './HoleMap';
import { Button, ReliefChooser, Scorecard, ShotReport } from './ResultPanel';
import { ShotPanel } from './ShotPanel';

export function SimGame() {
  const api = useRound();
  const [bagOpen, setBagOpen] = useState(false);
  const insets = useSafeAreaInsets();
  if (!api.ready) return <View style={{ flex: 1 }} />;

  if (bagOpen)
    return (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={st.page} keyboardShouldPersistTaps="handled">
          <Text style={st.h1}>My Golf Bag</Text>
          <BagEditor bag={api.bag} level={api.level} unit={api.unit} onLevel={api.setLevel} onUnit={(unit) => api.patch({ unit })} onBag={(bag) => api.patch({ bag })} />
        </ScrollView>
        <View style={[st.foot, { paddingBottom: 12 + insets.bottom }]}>
          <Button text="Xong" onPress={() => setBagOpen(false)} />
        </View>
      </View>
    );
  if (!api.round) return <Lobby api={api} onBag={() => setBagOpen(true)} />;
  return <Play api={api} onBag={() => setBagOpen(true)} />;
}

function Lobby({ api, onBag }: { api: RoundApi; onBag: () => void }) {
  const { hole, unit, bag } = api;
  const on = bag.filter((c) => c.on);
  return (
    <ScrollView contentContainerStyle={st.page}>
      {HOLES.length > 1 && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {HOLES.map((h) => (
            <Pressable key={h.id} onPress={() => api.patch({ hole: h.id })} style={[st.pick, h.id === hole.id && st.pickOn]} accessibilityRole="radio" accessibilityState={{ checked: h.id === hole.id }}>
              <Text style={[st.teeName, h.id === hole.id && { color: '#fff' }]}>{h.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={st.cover}>
        <Image source={IMAGES[hole.id].green} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" />
        <View style={st.coverText}>
          <Text style={st.coverTitle}>{hole.name}</Text>
          <Text style={st.coverSub}>
            Par {hole.par}, {far(dist(teeOf(hole, api.tee).at, hole.pin), unit)}. {hole.about}
          </Text>
        </View>
      </View>
      <Text style={st.body}>Chọn gậy, hướng ngắm rồi canh thanh lực cho từng cú, rồi xem quyết định của bạn tốt đến đâu.</Text>
      <View style={st.card}>
        <Text style={st.cardHead}>Chọn tee</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {hole.tees.map((t, i) => (
            <Pressable key={t.label} onPress={() => api.patch({ tee: i })} style={[st.tee, i === api.tee && st.teeOn]} accessibilityRole="radio" accessibilityState={{ checked: i === api.tee }}>
              <View style={[st.teeDot, { backgroundColor: t.color }]} />
              <Text style={st.teeName}>{t.label}</Text>
              <Text style={st.teeYards}>{far(dist(t.at, hole.pin), unit)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={st.card}>
        <Text style={st.cardHead}>My Golf Bag</Text>
        <Text style={st.body}>
          {on.length} gậy, mức {api.levelLabel}. {on[0]?.name} bay {far(on[0]?.carry ?? 0, unit)}.
        </Text>
        <Button quiet text="Chỉnh túi gậy và trình độ" onPress={onBag} />
      </View>
      <Button text="Vào sân" onPress={() => api.start(false)} />
    </ScrollView>
  );
}

function Play({ api, onBag }: { api: RoundApi; onBag: () => void }) {
  const { hole, round, world, unit, played, relief, bag } = { ...api, relief: api.round!.relief };
  const { ball, strokes, shots, done, tee } = round!;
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
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  const flying = !!played && !landed;
  const waiting = !played && !relief && !done;
  const here = played ? played.from : ball;

  const viewNow = (): { pts: Pt[]; margin: number } => {
    if (whole) return { pts: [teeOf(hole, tee).at, hole.pin], margin: 24 };
    if (played) {
      const d = dist(played.from, played.result.end);
      return { pts: [played.from, played.result.land, played.result.end, ...(d < 40 ? [hole.pin] : [])], margin: d < 40 ? Math.max(1.5, d * 0.25) : 30 };
    }
    const d = dist(ball, hole.pin);
    if (d < 260) return { pts: [ball, hole.pin], margin: Math.max(1.2, Math.min(28, d * 0.3)) };
    const b = dir(bearing(ball, hole.pin));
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
    setWhole(false);
    setLanded(false);
    api.shoot(choice, release);
  };
  const restart = (sameWind: boolean) => {
    setLanded(false);
    setWhole(false);
    api.start(sameWind);
  };

  const leave = () => {
    setLanded(false);
    api.leave();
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
        <Pressable onPress={() => setWhole(!whole)} style={st.zoom} accessibilityRole="button">
          <Text style={st.zoomText}>{whole ? 'Xem gần' : 'Xem cả hố'}</Text>
        </Pressable>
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
            <Button text="Chơi lại, gió như cũ" onPress={() => restart(true)} />
            <Button quiet text="Chơi lại với gió khác" onPress={() => restart(false)} />
            <Button quiet text="Đổi hố hoặc tee" onPress={leave} />
          </>
        )}
      </View>
    );
  const cta = waiting ? (
    <HoldButton label={choice.kind === 'putt' ? 'Putt' : 'Đánh'} onRelease={shoot} />
  ) : played && landed && !relief ? <Button text={done ? 'Xem kết quả hố' : 'Đánh tiếp'} onPress={next} /> : null;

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
              {shots.length > 0 && (
                <Pressable onPress={() => restart(true)} hitSlop={6} style={st.link} accessibilityRole="button">
                  <Text style={st.linkText}>Chơi lại từ đầu</Text>
                </Pressable>
              )}
              <Pressable onPress={leave} hitSlop={6} style={st.link} accessibilityRole="button">
                <Text style={st.linkText}>Đổi hố, tee</Text>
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
  page: { padding: 16, paddingBottom: 32, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  h1: { fontSize: 24, fontWeight: '800', color: colors.green },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.line },
  cardHead: { fontSize: 17, fontWeight: '800', color: colors.green },
  pick: { flex: 1, minHeight: 48, paddingHorizontal: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenSoft },
  pickOn: { backgroundColor: colors.green },
  tee: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  teeOn: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  teeDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: '#9AA59E' },
  teeName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  teeYards: { fontSize: 13, color: colors.muted },
  cover: { height: 230, borderRadius: 18, overflow: 'hidden', justifyContent: 'flex-end' },
  coverText: { backgroundColor: 'rgba(14,77,47,0.88)', padding: 16 },
  coverTitle: { fontSize: 28, fontWeight: '800', color: '#fff' },
  coverSub: { fontSize: 15, lineHeight: 21, color: '#E4F1E8', marginTop: 2 },
  foot: { padding: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  panel: { backgroundColor: colors.card, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  hud: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  pill: { backgroundColor: 'rgba(12,40,26,0.82)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, flexShrink: 1 },
  pillBig: { color: '#fff', fontSize: 20, lineHeight: 24, fontWeight: '800' },
  pillText: { color: '#E4F1E8', fontSize: 13, lineHeight: 18 },
  wind: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  windArrow: { color: '#FFE08A', fontSize: 28, lineHeight: 34, width: 34, height: 34, textAlign: 'center', fontWeight: '800' },
  windText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  zoom: { position: 'absolute', right: 10, bottom: 26, minHeight: 40, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 20, paddingHorizontal: 14 },
  zoomText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  flying: { fontSize: 17, fontWeight: '700', color: colors.green, textAlign: 'center', paddingVertical: 16 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 4 },
  link: { minHeight: 36, justifyContent: 'center' },
  linkText: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
});
