import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Drill } from '../content/drills';
import { colors } from '../lib/theme';

/** Nhập kết quả bằng nút cộng trừ hoặc chạm thẳng vào ô. `null` là chưa nhập */
export function DrillCounter({ drill, value, onChange, big = false }: { drill: Drill; value: number | null; onChange: (v: number) => void; big?: boolean }) {
  const hit = value ?? 0;
  const ok = hit >= drill.target;
  const set = (v: number) => onChange(Math.max(0, Math.min(drill.of, v)));
  return (
    <View style={{ gap: 10 }}>
      <View style={st.row}>
        <Round icon="remove" label={`Bớt một ${drill.unit}`} onPress={() => set(hit - 1)} disabled={hit === 0} big={big} />
        <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite" accessibilityLabel={`${hit} trên ${drill.of} ${drill.unit}`}>
          <Text style={[st.value, big && st.valueBig, { color: value === null ? colors.muted : ok ? colors.greenMid : '#9A6206' }]}>
            {value === null ? '–' : hit}
            <Text style={big ? st.ofBig : st.of}>/{drill.of}</Text>
          </Text>
        </View>
        <Round icon="add" label={`Thêm một ${drill.unit}`} onPress={() => set(hit + 1)} disabled={hit === drill.of} big={big} filled />
      </View>
      {big && (
        <View style={st.dots}>
          {Array.from({ length: drill.of }, (_, i) => (
            // Chạm lại ô cuối thì bỏ ô đó
            <Pressable key={i} onPress={() => set(hit === i + 1 ? i : i + 1)} style={st.dotHit} accessibilityRole="button" accessibilityLabel={`Ghi ${i + 1} ${drill.unit}`}>
              <View style={[st.dot, i < hit && { backgroundColor: colors.greenMid, borderColor: colors.greenMid }, i === drill.target - 1 && st.dotTarget]}>{i < hit && <Ionicons name="checkmark" size={16} color="#fff" />}</View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function Round({ icon, label, onPress, disabled, big, filled = false }: { icon: 'add' | 'remove'; label: string; onPress: () => void; disabled: boolean; big: boolean; filled?: boolean }) {
  const size = big ? 72 : 48;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [st.round, { width: size, height: size, borderRadius: size / 2 }, filled && { backgroundColor: colors.green }, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={big ? 34 : 24} color={filled ? '#fff' : colors.green} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.green, backgroundColor: '#fff' },
  value: { fontSize: 28, lineHeight: 34, fontWeight: '800', fontVariant: ['tabular-nums'] },
  valueBig: { fontSize: 64, lineHeight: 72 },
  of: { fontSize: 18, color: colors.muted },
  ofBig: { fontSize: 28, color: colors.muted },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  // Năm ô một hàng trên màn hình hẹp, vùng chạm đủ rộng cho ngón tay
  dotHit: { width: '20%', maxWidth: 64, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#B9C2BB', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  dotTarget: { borderColor: colors.gold, borderWidth: 3 },
});
