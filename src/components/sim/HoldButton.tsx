import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { SIM } from '../../sim/config.ts';
import { noScroll } from './Slider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const { ms, target, perfect, ignore } = SIM.bar;
const pct = (v: number) => `${v * 100}%` as const;

/** Thanh lực với vạch đích; `at` là chỗ thanh đang chạy tới hoặc đã thả */
export function PowerBar({ at }: { at: number }) {
  return (
    <View style={st.bar} pointerEvents="none">
      <View style={[st.over, { left: pct(target + perfect), right: 0 }]} />
      <View style={[st.fill, { width: pct(at), backgroundColor: at > target + perfect ? '#C4473A' : colors.greenMid }]} />
      <View style={[st.zone, { left: pct(target - perfect), width: pct(perfect * 2) }]} />
    </View>
  );
}

/** Nhấn giữ để thanh lực chạy, thả tay để đánh */
/** `trial`: đang tập thử, chỉ đổi chữ trên nút */
export function HoldButton({ label, trial = false, onRelease }: { label: string; trial?: boolean; onRelease: (at: number) => void }) {
  useLang();
  const [at, setAt] = useState<number | null>(null);
  const [early, setEarly] = useState(false);
  const start = useRef(0);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const finish = (v: number) => {
    if (!start.current) return;
    start.current = 0;
    cancelAnimationFrame(frame.current);
    setAt(null);
    if (v < ignore) setEarly(true);
    else onRelease(v);
  };
  // Đo bằng đồng hồ chứ không đếm khung hình, để máy chậm vẫn thả đúng chỗ
  const now = () => Math.min(1, (performance.now() - start.current) / ms);
  const press = () => {
    setEarly(false);
    start.current = performance.now();
    const tick = () => {
      if (!start.current) return;
      const v = now();
      setAt(v);
      if (v >= 1) finish(1);
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  return (
    <View style={{ gap: 4 }}>
      <View style={st.labels}>
        <Text style={st.hint}>{early ? tr('Giữ nút lâu hơn, thả ở vạch vàng') : tr('Thả tay ở vạch vàng 80%')}</Text>
        <Text style={st.hint}>{tr('Quá lực')}</Text>
      </View>
      <PowerBar at={at ?? 0} />
      <View
        style={[st.button, at !== null && { backgroundColor: '#A98632' }, noScroll]}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={press}
        onResponderRelease={() => finish(now())}
        onResponderTerminate={() => finish(now())}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={tr('Nhấn giữ để chạy thanh lực, thả ở 80 phần trăm')}
        // Người dùng trình đọc màn hình không canh vạch được, nên đánh đúng lực
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => onRelease(target)}
      >
        <Text style={st.text} selectable={false}>{at === null ? tr('Giữ để {0}', trial ? tr('thử') : label.toLowerCase()) : tr('Thả tay!')}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  hint: { fontSize: 13, color: colors.muted },
  bar: { height: 24, borderRadius: 8, backgroundColor: '#E3E8E3', overflow: 'hidden' },
  over: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#F3CFC9' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  zone: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#F2C230', borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.ink },
  button: { minHeight: 60, borderRadius: radius, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  text: { fontSize: 19, fontWeight: '800', color: colors.ink },
});
