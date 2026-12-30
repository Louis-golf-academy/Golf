import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { bearing, dir, dist, type Result } from '../../sim/engine.ts';
import { terrainOf } from '../../sim/terrain.ts';
import { ARCS } from '../../sim/config.ts';
import { far } from '../../sim/text.ts';
import type { Hole, Pt, Unit } from '../../sim/types.ts';
import { colors } from '../../lib/theme';
import { noScroll } from './Slider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export const IMAGES: Record<string, { hole: number; green: number; mini: number }> = {
  'lb-1a': { hole: require('../../../assets/sim/lb-1a-hole.webp'), green: require('../../../assets/sim/lb-1a-green.webp'), mini: require('../../../assets/sim/lb-1a-mini.webp') },
  'lb-2a': { hole: require('../../../assets/sim/lb-2a-hole.webp'), green: require('../../../assets/sim/lb-2a-green.webp'), mini: require('../../../assets/sim/lb-2a-mini.webp') },
  'lb-3a': { hole: require('../../../assets/sim/lb-3a-hole.webp'), green: require('../../../assets/sim/lb-3a-green.webp'), mini: require('../../../assets/sim/lb-3a-mini.webp') },
  'lb-4a': { hole: require('../../../assets/sim/lb-4a-hole.webp'), green: require('../../../assets/sim/lb-4a-green.webp'), mini: require('../../../assets/sim/lb-4a-mini.webp') },
  'lb-5a': { hole: require('../../../assets/sim/lb-5a-hole.webp'), green: require('../../../assets/sim/lb-5a-green.webp'), mini: require('../../../assets/sim/lb-5a-mini.webp') },
  'lb-6a': { hole: require('../../../assets/sim/lb-6a-hole.webp'), green: require('../../../assets/sim/lb-6a-green.webp'), mini: require('../../../assets/sim/lb-6a-mini.webp') },
  'lb-7a': { hole: require('../../../assets/sim/lb-7a-hole.webp'), green: require('../../../assets/sim/lb-7a-green.webp'), mini: require('../../../assets/sim/lb-7a-mini.webp') },
  'lb-8a': { hole: require('../../../assets/sim/lb-8a-hole.webp'), green: require('../../../assets/sim/lb-8a-green.webp'), mini: require('../../../assets/sim/lb-8a-mini.webp') },
  'lb-9a': { hole: require('../../../assets/sim/lb-9a-hole.webp'), green: require('../../../assets/sim/lb-9a-green.webp'), mini: require('../../../assets/sim/lb-9a-mini.webp') },
  'lb-1b': { hole: require('../../../assets/sim/lb-1b-hole.webp'), green: require('../../../assets/sim/lb-1b-green.webp'), mini: require('../../../assets/sim/lb-1b-mini.webp') },
  'lb-2b': { hole: require('../../../assets/sim/lb-2b-hole.webp'), green: require('../../../assets/sim/lb-2b-green.webp'), mini: require('../../../assets/sim/lb-2b-mini.webp') },
  'lb-3b': { hole: require('../../../assets/sim/lb-3b-hole.webp'), green: require('../../../assets/sim/lb-3b-green.webp'), mini: require('../../../assets/sim/lb-3b-mini.webp') },
  'lb-4b': { hole: require('../../../assets/sim/lb-4b-hole.webp'), green: require('../../../assets/sim/lb-4b-green.webp'), mini: require('../../../assets/sim/lb-4b-mini.webp') },
  'lb-5b': { hole: require('../../../assets/sim/lb-5b-hole.webp'), green: require('../../../assets/sim/lb-5b-green.webp'), mini: require('../../../assets/sim/lb-5b-mini.webp') },
  'lb-6b': { hole: require('../../../assets/sim/lb-6b-hole.webp'), green: require('../../../assets/sim/lb-6b-green.webp'), mini: require('../../../assets/sim/lb-6b-mini.webp') },
  'lb-7b': { hole: require('../../../assets/sim/lb-7b-hole.webp'), green: require('../../../assets/sim/lb-7b-green.webp'), mini: require('../../../assets/sim/lb-7b-mini.webp') },
  'lb-8b': { hole: require('../../../assets/sim/lb-8b-hole.webp'), green: require('../../../assets/sim/lb-8b-green.webp'), mini: require('../../../assets/sim/lb-8b-mini.webp') },
  'lb-9b': { hole: require('../../../assets/sim/lb-9b-hole.webp'), green: require('../../../assets/sim/lb-9b-green.webp'), mini: require('../../../assets/sim/lb-9b-mini.webp') },
  'lb-1c': { hole: require('../../../assets/sim/lb-1c-hole.webp'), green: require('../../../assets/sim/lb-1c-green.webp'), mini: require('../../../assets/sim/lb-1c-mini.webp') },
  'lb-2c': { hole: require('../../../assets/sim/lb-2c-hole.webp'), green: require('../../../assets/sim/lb-2c-green.webp'), mini: require('../../../assets/sim/lb-2c-mini.webp') },
  'lb-3c': { hole: require('../../../assets/sim/lb-3c-hole.webp'), green: require('../../../assets/sim/lb-3c-green.webp'), mini: require('../../../assets/sim/lb-3c-mini.webp') },
  'lb-4c': { hole: require('../../../assets/sim/lb-4c-hole.webp'), green: require('../../../assets/sim/lb-4c-green.webp'), mini: require('../../../assets/sim/lb-4c-mini.webp') },
  'lb-5c': { hole: require('../../../assets/sim/lb-5c-hole.webp'), green: require('../../../assets/sim/lb-5c-green.webp'), mini: require('../../../assets/sim/lb-5c-mini.webp') },
  'lb-6c': { hole: require('../../../assets/sim/lb-6c-hole.webp'), green: require('../../../assets/sim/lb-6c-green.webp'), mini: require('../../../assets/sim/lb-6c-mini.webp') },
  'lb-7c': { hole: require('../../../assets/sim/lb-7c-hole.webp'), green: require('../../../assets/sim/lb-7c-green.webp'), mini: require('../../../assets/sim/lb-7c-mini.webp') },
  'lb-8c': { hole: require('../../../assets/sim/lb-8c-hole.webp'), green: require('../../../assets/sim/lb-8c-green.webp'), mini: require('../../../assets/sim/lb-8c-mini.webp') },
  'lb-9c': { hole: require('../../../assets/sim/lb-9c-hole.webp'), green: require('../../../assets/sim/lb-9c-green.webp'), mini: require('../../../assets/sim/lb-9c-mini.webp') },
  'thu-1': { hole: require('../../../assets/sim/thu-1-hole.webp'), green: require('../../../assets/sim/thu-1-green.webp'), mini: require('../../../assets/sim/thu-1-mini.webp') },
};

type Camera = { x: number; y: number; s: number };
export type Aim = { deg: number; carry: number; total: number; side: number; long: number };

/** Khung nhìn chứa đủ các điểm, và không lộ ra ngoài bản đồ */
function frameOf(hole: Hole, pts: Pt[], w: number, h: number, margin: number): Camera {
  const { x0, y0, x1, y1 } = hole.frame;
  const [ax, bx] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [ay, by] = [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))];
  const top = 78; // chỗ cho bảng thông tin phía trên
  const fit = Math.min(w / (bx - ax + margin * 2), Math.max(80, h - top) / (by - ay + margin * 2));
  const s = Math.min(46, Math.max(fit, Math.min(w / (x1 - x0), h / (y1 - y0))));
  const clamp = (c: number, lo: number, hi: number, half: number) => (hi - lo < half * 2 ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, c)));
  return { x: clamp((ax + bx) / 2, x0, x1, w / 2 / s), y: clamp((ay + by) / 2 + top / 2 / s, y0, y1, h / 2 / s), s };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Vị trí bóng và độ cao sau `ms` kể từ lúc đánh; null khi bóng đã dừng */
function flight(from: Pt, aim: number, r: Result, ms: number): { p: Pt; z: number } | null {
  const carry = dist(from, r.land);
  const air = carry > 0.1 ? 700 + Math.min(1600, carry * 8) : 0;
  if (ms < air) {
    const t = ms / air;
    // Bóng xuất phát theo hướng ngắm rồi cong dần về chỗ rơi
    const straight = dir(aim);
    const guide = { x: from.x + straight.x * carry * 0.5, y: from.y + straight.y * carry * 0.5 };
    const q = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
    return { p: { x: q(from.x, guide.x, r.land.x), y: q(from.y, guide.y, r.land.y) }, z: 4 * t * (1 - t) * Math.min(1, r.apex / 26) };
  }
  if (r.roll.length < 2) return null;
  const full = r.roll.length * 100;
  const time = Math.min(full * 0.55, 2600);
  const u = (ms - air) / time;
  if (u >= 1) return null;
  const k = u * (r.roll.length - 1);
  const i = Math.floor(k);
  const [a, b] = [r.roll[i], r.roll[i + 1]];
  return { p: { x: mix(a.x, b.x, k - i), y: mix(a.y, b.y, k - i) }, z: 0 };
}

export function HoleMap({ hole, unit, ball, view, viewMargin, aim, onAim, trail, shot, still, onLanded, children }: {
  hole: Hole;
  unit: Unit;
  ball: Pt;
  /** Các điểm phải nằm trong khung nhìn */
  view: Pt[];
  viewMargin: number;
  aim: Aim | null;
  onAim: (deg: number) => void;
  trail: { from: Pt; to: Pt }[];
  shot: { from: Pt; aim: number; result: Result } | null;
  /** Máy đặt giảm chuyển động */
  still: boolean;
  onLanded: () => void;
  children?: ReactNode;
}) {
  useLang();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [flying, setFlying] = useState<{ p: Pt; z: number } | null>(null);
  const key = view.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('|') + `|${viewMargin}|${size.w}|${size.h}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const goal = useMemo(() => frameOf(hole, view, size.w || 1, size.h || 1, viewMargin), [hole, key]);
  const [moving, setMoving] = useState<Camera | null>(null);
  const cam = moving ?? goal;
  const shown = useRef<{ cam: Camera; size: { w: number; h: number } } | null>(null);

  // Khung nhìn trượt êm tới chỗ mới
  useEffect(() => {
    const from = shown.current;
    if (!from || still || from.size.w !== size.w || from.size.h !== size.h) {
      shown.current = { cam: goal, size };
      return;
    }
    let id = 0;
    let t0 = 0;
    const start = from.cam;
    const tick = (now: number) => {
      t0 ||= now;
      const t = Math.min(1, (now - t0) / 550);
      const k = ease(t);
      const next = t === 1 ? goal : { x: mix(start.x, goal.x, k), y: mix(start.y, goal.y, k), s: start.s * (goal.s / start.s) ** k };
      shown.current = { cam: next, size };
      setMoving(t === 1 ? null : next);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [goal, still, size]);

  const landed = useRef(onLanded);
  useEffect(() => {
    landed.current = onLanded;
  });
  const result = shot?.result;
  useEffect(() => {
    if (!shot || !result) return;
    if (still) {
      landed.current();
      return;
    }
    let id = 0;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const f = flight(shot.from, shot.aim, result, now - t0);
      setFlying(f);
      if (f) id = requestAnimationFrame(tick);
      else landed.current();
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
    // Chỉ chạy lại khi có cú đánh mới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, still]);

  const offset = useRef({ x: 0, y: 0 });
  const point = (x: number, y: number) => {
    const p = { x: cam.x + (x - size.w / 2) / cam.s, y: cam.y - (y - size.h / 2) / cam.s };
    // Chạm sát bóng thì hướng nhảy lung tung, nên bỏ qua
    if (dist(p, ball) * cam.s > 24) onAim(bearing(ball, p));
  };

  const X = (x: number) => (x - cam.x) * cam.s + size.w / 2;
  const Y = (y: number) => (cam.y - y) * cam.s + size.h / 2;
  const box = (f: Hole['frame']) => ({ position: 'absolute' as const, left: X(f.x0), top: Y(f.y1), width: (f.x1 - f.x0) * cam.s, height: (f.y1 - f.y0) * cam.s });
  const img = IMAGES[hole.id];
  const g = hole.greenFrame;
  const insideGreen = X(g.x0) <= 0 && X(g.x1) >= size.w && Y(g.y1) <= 0 && Y(g.y0) >= size.h;

  const line = (a: Pt, b: Pt, color: string, width: number, key?: string | number) => {
    const [ax, ay, bx, by] = [X(a.x), Y(a.y), X(b.x), Y(b.y)];
    const len = Math.hypot(bx - ax, by - ay);
    return <View key={key} style={{ position: 'absolute', left: (ax + bx) / 2 - len / 2, top: (ay + by) / 2 - width / 2, width: len, height: width, borderRadius: width, backgroundColor: color, transform: [{ rotate: `${Math.atan2(by - ay, bx - ax)}rad` }] }} />;
  };

  const now = flying?.p ?? (shot ? shot.from : ball);
  const at = shot && !flying ? null : now;
  const pos = at ?? (shot ? shot.result.end : ball);
  const lift = (flying?.z ?? 0) * 46;
  const r = 6 + (flying?.z ?? 0) * 5;

  let aimMarks: ReactNode = null;
  if (aim && !shot) {
    const d = dir(aim.deg);
    const spot = (len: number) => ({ x: ball.x + d.x * len, y: ball.y + d.y * len });
    const land = spot(aim.carry || aim.total);
    const end = spot(aim.total);
    // Vòng này chứa khoảng 2/3 số cú đánh
    const rx = Math.max(5, aim.side * 1.5 * cam.s);
    const ry = Math.max(5, aim.long * 1.5 * cam.s);
    aimMarks = (
      <>
        {line(ball, land, 'rgba(255,255,255,0.95)', 2.5)}
        {aim.carry > 0 && line(land, end, 'rgba(255,255,255,0.55)', 2.5)}
        <View style={{ position: 'absolute', left: X(land.x) - 50, top: Y(land.y) - 50, width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', transform: [{ rotate: `${aim.deg}deg` }, { scaleX: rx / 50 }, { scaleY: ry / 50 }] }} />
        <View style={[st.dot, { left: X(land.x) - 4, top: Y(land.y) - 4 }]} />
      </>
    );
  }

  const arcX = (d: number) => Math.min(d * 0.9, hole.labelsLeft);
  const gap = cam.s > 25 ? 1.5 : 3;
  const arrows = useMemo(() => {
    const t = terrainOf(hole);
    const out: Pt[] = [];
    for (let y = g.y0; y < g.y1; y += gap) for (let x = g.x0; x < g.x1; x += gap) if (t.surfaceAt(x, y) === 'green') out.push({ x, y });
    return out;
  }, [hole, g, gap]);
  const slopeDeg = bearing({ x: 0, y: 0 }, hole.greenSlope);
  const pinTall = Math.max(26, Math.min(44, cam.s * 6));

  return (
    <View style={[st.map, noScroll]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View
        onStartShouldSetResponder={() => !!aim}
        onMoveShouldSetResponder={() => !!aim}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const { locationX, locationY, pageX, pageY } = e.nativeEvent;
          offset.current = { x: locationX - pageX, y: locationY - pageY };
          point(locationX, locationY);
        }}
        onResponderMove={(e) => point(e.nativeEvent.pageX + offset.current.x, e.nativeEvent.pageY + offset.current.y)}
        style={StyleSheet.absoluteFill} accessibilityLabel={tr('Bản đồ hố. Chạm hoặc kéo để đổi hướng ngắm')}
      >
        {size.w > 0 && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {!insideGreen && <Image source={img.hole} style={box(hole.frame)} resizeMode="stretch" fadeDuration={0} />}
            {cam.s > 3 && <Image source={img.green} style={box(g)} resizeMode="stretch" fadeDuration={0} />}
            {cam.s > 9 &&
              arrows.filter((p) => X(p.x) > -20 && X(p.x) < size.w + 20 && Y(p.y) > -20 && Y(p.y) < size.h + 20).map((p) => (
                <Text key={`${p.x},${p.y}`} style={[st.arrow, { left: X(p.x) - 9, top: Y(p.y) - 9, transform: [{ rotate: `${slopeDeg}deg` }] }]}>
                  ↑
                </Text>
              ))}
            {cam.s < 9 &&
              ARCS.map((d) => (
                <Text key={d} style={[st.arcText, { left: X(hole.pin.x - arcX(d)) - 30, top: Y(hole.pin.y - Math.sqrt(d * d - arcX(d) ** 2)) - 9 }]}>
                  {far(d, unit)}
                </Text>
              ))}
            {hole.tees.map((t) =>
              [-4, 4].map((dx) => <View key={t.label + dx} style={{ position: 'absolute', left: X(t.at.x + dx) - 4, top: Y(t.at.y) - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: t.color, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' }} />),
            )}
            {trail.map((s, i) => line(s.from, s.to, 'rgba(255,255,255,0.45)', 2, i))}
            {shot && !flying && line(shot.from, shot.result.end, '#FFE08A', 2.5)}
            {/* Lỗ và cờ */}
            <View style={[st.hole, { left: X(hole.pin.x) - 4, top: Y(hole.pin.y) - 4 }]} />
            <View style={{ position: 'absolute', left: X(hole.pin.x) - 1, top: Y(hole.pin.y) - pinTall, width: 2, height: pinTall, backgroundColor: '#fff' }} />
            <View style={{ position: 'absolute', left: X(hole.pin.x) + 1, top: Y(hole.pin.y) - pinTall, width: pinTall * 0.5, height: pinTall * 0.34, backgroundColor: '#D7263D', borderTopRightRadius: 3, borderBottomRightRadius: 3 }} />
            {aimMarks}
            {/* Bóng đổ và bóng */}
            {lift > 0 && <View style={{ position: 'absolute', left: X(pos.x) - 5, top: Y(pos.y) - 3, width: 10, height: 6, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.35)' }} />}
            {!(shot && !flying && (shot.result.holed || shot.result.end.surface === 'water')) && (
              <View style={{ position: 'absolute', left: X(pos.x) - r, top: Y(pos.y) - r - lift, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.ink }} />
            )}
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  map: { flex: 1, minHeight: 200, overflow: 'hidden', backgroundColor: '#3f7f42' },
  dot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.ink },
  hole: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#14251a' },
  arcText: { position: 'absolute', width: 60, textAlign: 'center', fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#fff', textShadowColor: 'rgba(0,40,20,0.8)', textShadowRadius: 3 },
  arrow: { position: 'absolute', width: 18, height: 18, lineHeight: 18, textAlign: 'center', fontSize: 15, color: 'rgba(14,77,47,0.42)' },
});
