import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Axis } from '../lib/ability';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

// Vẽ bằng View thường: thêm thư viện SVG là thêm phần native, học viên sẽ phải cài lại APK.
type P = { x: number; y: number };
const LABEL_W = 86;
const LABEL_H = 42;
const ROW = 2;

const at = (i: number, r: number, c: P): P => {
  const a = (Math.PI / 3) * i - Math.PI / 2;
  return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
};

function Line({ a, b, color, width, dashed = false }: { a: P; b: P; color: string; width: number; dashed?: boolean }) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const base = { position: 'absolute', left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - width / 2, width: len, height: width, transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }] } as const;
  if (!dashed) return <View style={[base, { backgroundColor: color, borderRadius: width / 2 }]} />;
  const n = Math.max(1, Math.round(len / 11));
  return (
    <View style={[base, { flexDirection: 'row' }]}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flex: 1, paddingHorizontal: 2 }}>
          <View style={{ height: width, backgroundColor: color, borderRadius: width / 2 }} />
        </View>
      ))}
    </View>
  );
}

/** Phần tô: các dải ngang nằm trong từng tam giác giữa hai trục liền nhau đều đã đo */
function strips(values: (number | null)[], c: P, r: number) {
  const out: { x: number; y: number; w: number }[] = [];
  const polys = values.flatMap((v, i) => {
    const w = values[(i + 1) % 6];
    return v === null || w === null ? [] : [[c, at(i, (r * v) / 100, c), at((i + 1) % 6, (r * w) / 100, c)]];
  });
  for (let y = Math.floor(c.y - r); y < c.y + r; y += ROW) {
    const m = y + ROW / 2;
    const spans = polys.flatMap((p) => {
      const xs = p.flatMap((a, i) => {
        const b = p[(i + 1) % 3];
        return a.y <= m !== b.y <= m ? [a.x + ((m - a.y) / (b.y - a.y)) * (b.x - a.x)] : [];
      });
      return xs.length === 2 ? [[Math.min(...xs), Math.max(...xs)]] : [];
    });
    spans.sort((a, b) => a[0] - b[0]);
    // Nối các đoạn liền nhau để không lộ đường ráp
    const joined: number[][] = [];
    for (const s of spans) {
      const last = joined[joined.length - 1];
      if (last && s[0] <= last[1] + 0.5) last[1] = Math.max(last[1], s[1]);
      else joined.push([...s]);
    }
    for (const [a, b] of joined) out.push({ x: a, y, w: b - a });
  }
  return out;
}

export function AbilityChart({ now, before }: { now: Axis[]; before: Axis[] }) {
  useLang();
  const [width, setWidth] = useState(0);
  const r = Math.min(150, Math.max(60, (width / 2 - LABEL_W + 8) / 0.866));
  const c = { x: width / 2, y: r + LABEL_H + 8 };
  const fill = useMemo(() => strips(now.map((a) => a.value), { x: width / 2, y: r + LABEL_H + 8 }, r), [now, width, r]);
  const outline = (axes: Axis[], color: string, w: number, dashed = false) =>
    axes.map((a, i) => {
      const b = axes[(i + 1) % 6];
      return a.value === null || b.value === null ? null : <Line key={a.key} a={at(i, (r * a.value) / 100, c)} b={at((i + 1) % 6, (r * b.value) / 100, c)} color={color} width={w} dashed={dashed} />;
    });

  const spoken = now.map((a) => `${a.label}: ${a.value ?? tr('chưa đo')}`).join(', ');
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: c.y + r + LABEL_H + 8 }} accessible accessibilityRole="image" accessibilityLabel={tr('Biểu đồ năng lực. {0}', spoken)}>
      {width > 0 && (
        <>
          {[0.25, 0.5, 0.75, 1].map((k) => now.map((a, i) => <Line key={`${a.key}${k}`} a={at(i, r * k, c)} b={at((i + 1) % 6, r * k, c)} color={k === 1 ? '#B9C4BC' : colors.line} width={k === 1 ? 1.5 : 1} />))}
          {now.map((a, i) => (
            <Line key={a.key} a={c} b={at(i, r, c)} color={colors.line} width={1} />
          ))}
          <View style={[StyleSheet.absoluteFill, { opacity: 0.2 }]}>
            {fill.map((s) => (
              <View key={`${s.y}-${s.x}`} style={{ position: 'absolute', left: s.x, top: s.y, width: s.w, height: ROW, backgroundColor: colors.greenMid }} />
            ))}
          </View>
          {outline(before, colors.gold, 2.5, true)}
          {outline(now, colors.greenMid, 3.5)}
          {before.map((a, i) => a.value !== null && <Dot key={a.key} p={at(i, (r * a.value) / 100, c)} size={7} color={colors.gold} />)}
          {now.map((a, i) => a.value !== null && <Dot key={a.key} p={at(i, (r * a.value) / 100, c)} size={12} color={colors.greenMid} hollow={a.key === 'tactics'} />)}
          {now.map((a, i) => {
            const p = at(i, r, c);
            const side = i === 0 || i === 3 ? 'center' : i < 3 ? 'left' : 'right';
            const left = side === 'center' ? p.x - LABEL_W / 2 : side === 'left' ? Math.min(p.x - 8, width - LABEL_W) : Math.max(p.x + 8 - LABEL_W, 0);
            const top = i === 0 || i === 1 || i === 5 ? p.y - LABEL_H - 5 : p.y + 5;
            return (
              <View key={a.key} style={{ position: 'absolute', left, top, width: LABEL_W, height: LABEL_H }}>
                <Text style={[st.label, { textAlign: side }]} numberOfLines={1}>
                  {a.label}
                </Text>
                <Text style={[st.value, { textAlign: side }, a.value === null && st.none]} numberOfLines={1}>
                  {a.value === null ? tr('Chưa đo') : a.key === 'tactics' ? `${a.value} (2D)` : a.value}
                </Text>
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

const Dot = ({ p, size, color, hollow = false }: { p: P; size: number; color: string; hollow?: boolean }) => (
  <View style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: hollow ? '#fff' : color, borderWidth: hollow ? 3 : 0, borderColor: color }} />
);

const st = StyleSheet.create({
  label: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: colors.ink },
  value: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: colors.greenMid, fontVariant: ['tabular-nums'] },
  none: { fontSize: 13, fontWeight: '400', color: colors.muted },
});
