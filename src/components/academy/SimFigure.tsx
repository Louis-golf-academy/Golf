import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { figureOf } from '../../content/figures';
import { buildScene, type BarsSim, type Label, type Mover, type Sim } from '../../lib/simScene.ts';
import { colors, radius } from '../../lib/theme';
import { ui } from '../social/ui';
import { decimal, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const base64 = (s: string) => btoa(s);
const INK: Record<string, string> = { good: '#8A5200', ok: '#1558A8', bad: '#B3261E', info: '#fff', dark: '#fff', plain: '#24412F' };
const PILL: Record<string, string> = { good: '#FFF1C9', ok: '#DCEBFB', bad: '#FFE3DE', info: 'rgba(18,48,31,0.75)', dark: 'rgba(18,48,31,0.75)', plain: '#fff' };

/** Hình mô phỏng: cảnh vẽ, bóng chạy theo đường và nhãn. Chạy một lượt khi mở, bấm để xem lại */
export function SimFigure({ sim, label }: { sim: Sim; label: string }) {
  if (sim.k === 'fig') return <Still src={sim.src} label={label} />;
  if (sim.k === 'steps') return <Steps items={sim.items} />;
  if (sim.k === 'bars') return <Bars sim={sim} />;
  return <Drawn sim={sim} label={label} />;
}

function Still({ src, label }: { src: string; label: string }) {
  useLang();
  const pic = figureOf(src);
  if (!pic) return null;
  return (
    <View style={st.frame}>
      <Image source={pic.src} style={{ width: '100%', aspectRatio: pic.ar }} contentFit="contain" accessibilityLabel={label} />
    </View>
  );
}

function Drawn({ sim, label }: { sim: Sim; label: string }) {
  const lang = useLang();
  const scene = useMemo(() => buildScene(sim)!, [sim, lang]);
  const uri = useMemo(() => `data:image/svg+xml;base64,${base64(scene.svg)}`, [scene]);
  const [width, setWidth] = useState(0);
  const [clock] = useState(() => new Animated.Value(1));
  const run = useRef<Animated.CompositeAnimation | null>(null);
  const play = useCallback(() => {
    if (!scene.total) return;
    run.current?.stop();
    clock.setValue(0);
    run.current = Animated.timing(clock, { toValue: 1, duration: scene.total + 200, easing: Easing.linear, useNativeDriver: true });
    run.current.start();
  }, [clock, scene]);
  useEffect(() => {
    let on = true;
    // Ai tắt hiệu ứng chuyển động trong máy thì chỉ thấy hình tĩnh, vẫn bấm xem được
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => on && !still && play());
    return () => {
      on = false;
      run.current?.stop();
    };
  }, [play]);
  const k = width / scene.w;
  return (
    <Pressable onPress={play} disabled={!scene.total} accessibilityRole={scene.total ? 'button' : 'image'} accessibilityLabel={scene.total ? tr('{0}. Bấm để xem lại', label) : label} style={st.frame} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Image source={uri} style={{ width: '100%', aspectRatio: scene.w / scene.h }} contentFit="fill" />
      {width > 0 && scene.movers.map((m, i) => <Moving key={i} m={m} k={k} clock={clock} total={scene.total + 200} />)}
      {width > 0 && scene.labels.map((l, i) => <Tag key={i} l={l} k={k} />)}
      {scene.total > 0 && (
        <View style={[st.replay, sim.k === 'face' && { bottom: 52 * k }]}>
          <Ionicons name="refresh" size={16} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

function Moving({ m, k, clock, total }: { m: Mover; k: number; clock: Animated.Value; total: number }) {
  const n = m.pts.length;
  const at = m.pts.map((_, i) => (m.delay + (m.ms * i) / (n - 1)) / total);
  const map = (f: (i: number) => number) => clock.interpolate({ inputRange: at, outputRange: m.pts.map((_, i) => f(i)), extrapolate: 'clamp' });
  const r = (m.r ?? 5) * k;
  const e = 0.0005;
  // Chỉ hiện trong lúc đang chạy; cuối đường đã có dấu bóng dừng trong cảnh vẽ
  const opacity = clock.interpolate({ inputRange: [at[0] - e, at[0], at[n - 1], at[n - 1] + e], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' });
  const move = [{ translateX: map((i) => m.pts[i][0] * k) }, { translateY: map((i) => m.pts[i][1] * k) }];
  if (m.kind === 'club')
    return (
      <Animated.View style={[st.mover, { opacity, transform: [...move, { rotate: clock.interpolate({ inputRange: at, outputRange: (m.rot ?? m.pts.map(() => 0)).map((v) => `${v}deg`), extrapolate: 'clamp' }) }] }]}>
        <View style={{ position: 'absolute', left: -r * 0.9 - 2, top: -r * 6, width: 3 * k, height: r * 5, backgroundColor: '#9BA6AC' }} />
        <View style={{ position: 'absolute', left: -r * 1.6, top: -r * 1.5, width: r * 1.6, height: r * 1.7, backgroundColor: '#2A343B', borderTopLeftRadius: r, borderBottomLeftRadius: r * 0.7, borderRightWidth: 3 * k, borderRightColor: '#FFD75A' }} />
      </Animated.View>
    );
  return (
    <Animated.View style={[st.mover, { opacity, transform: [...move, { scale: m.lift ? map((i) => m.lift![i]) : 1 }] }]}>
      <View style={[st.ball, { left: -r, top: -r, width: r * 2, height: r * 2, borderRadius: r }]} />
    </Animated.View>
  );
}

function Tag({ l, k }: { l: Label; k: number }) {
  const tone = l.tone ?? 'plain';
  const size = Math.max(11, Math.min(15, (l.size ?? 12) * k));
  const box = 200;
  const left = l.align === 'left' ? l.x * k : l.align === 'right' ? l.x * k - box : l.x * k - box / 2;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top: l.y * k - 30, width: box, height: 60, justifyContent: 'center', alignItems: l.align === 'left' ? 'flex-start' : l.align === 'right' ? 'flex-end' : 'center' }}>
      <Text style={[{ fontSize: size, lineHeight: size * 1.35, fontWeight: '700', color: INK[tone], textAlign: 'center' }, l.pill ? [st.pill, { backgroundColor: PILL[tone] }] : (tone === 'info' && st.shade)]}>{l.text}</Text>
    </View>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <View style={[st.frame, st.steps]}>
      {items.map((t, i) => (
        <View key={t} style={st.step}>
          <View style={{ alignItems: 'center' }}>
            <View style={st.num}>
              <Text style={st.numText}>{i + 1}</Text>
            </View>
            {i < items.length - 1 && <View style={st.rail} />}
          </View>
          <Text style={[ui.strong, { flex: 1, paddingTop: 3, paddingBottom: 14 }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

function Bars({ sim }: { sim: BarsSim }) {
  const max = sim.max ?? Math.max(...sim.rows.map((r) => r.v));
  return (
    <View style={[st.frame, st.steps, { gap: 12 }]}>
      {sim.rows.map((r) => (
        <View key={r.name} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <Text style={[ui.strong, { flex: 1 }]}>{r.name}</Text>
            <Text style={ui.strong}>{r.text ?? decimal(r.v)}</Text>
          </View>
          <View style={st.track}>
            <View style={{ width: `${Math.max(2, Math.min(100, (r.v / max) * 100))}%`, height: '100%', borderRadius: 6, backgroundColor: r.tone === 'bad' ? '#D9573F' : r.tone === 'ok' ? '#3B7FC4' : colors.greenMid }} />
            {sim.line !== undefined && <View style={[st.mark, { left: `${(sim.line / max) * 100}%` }]} />}
          </View>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  frame: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: radius, overflow: 'hidden', backgroundColor: '#EAF2E6' },
  mover: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  ball: { position: 'absolute', backgroundColor: '#fff', borderWidth: 1, borderColor: '#7C8A82' },
  replay: { position: 'absolute', right: 8, bottom: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(14,77,47,0.8)', alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9, overflow: 'hidden' },
  shade: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  steps: { padding: 16, backgroundColor: colors.greenSoft },
  step: { flexDirection: 'row', gap: 12 },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  rail: { flex: 1, width: 3, minHeight: 8, backgroundColor: '#B9D6C4' },
  track: { height: 14, borderRadius: 6, backgroundColor: '#fff' },
  mark: { position: 'absolute', top: -3, width: 3, height: 20, backgroundColor: colors.gold },
});
