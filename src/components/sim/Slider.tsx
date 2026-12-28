import { useRef, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors } from '../../lib/theme';

/** Chặn trình duyệt cuộn trang khi đang kéo; app cài trên máy không cần */
export const noScroll = { touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle;

/** Thanh kéo chọn giá trị, bấm vào đâu nhảy tới đó */
export function Slider({ value, min, max, step, onChange, label, text }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string; text: string }) {
  const [width, setWidth] = useState(1);
  const offset = useRef(0);
  const set = (x: number) => {
    const v = min + (Math.max(0, Math.min(width, x)) / width) * (max - min);
    onChange(Math.max(min, Math.min(max, Math.round(v / step) * step)));
  };
  const at = ((value - min) / (max - min)) * width;
  const nudge = (d: number) => onChange(Math.max(min, Math.min(max, value + d * step)));
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const { locationX, pageX } = e.nativeEvent;
        offset.current = locationX - THUMB / 2 - pageX;
        set(locationX - THUMB / 2);
      }}
      onResponderMove={(e) => set(e.nativeEvent.pageX + offset.current)}
      style={[st.hit, noScroll]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View pointerEvents="none" style={st.track} onLayout={(e) => setWidth(Math.max(1, e.nativeEvent.layout.width))}>
        <View style={[st.fill, { width: at }]} />
        <View style={[st.thumb, { left: at - THUMB / 2 }]} />
      </View>
    </View>
  );
}

const THUMB = 26;
const st = StyleSheet.create({
  hit: { height: 44, justifyContent: 'center', paddingHorizontal: THUMB / 2, flex: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.line },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.greenMid },
  thumb: { position: 'absolute', top: 4 - THUMB / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: colors.green, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.35)' },
});
