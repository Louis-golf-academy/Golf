import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { defaultBag, playable } from '../../sim/bag.ts';
import { LEVELS } from '../../sim/config.ts';
import { fromUnit, toUnit } from '../../sim/text.ts';
import type { Club, Level, Unit } from '../../sim/types.ts';
import { Chips } from '../Chips';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Bản web có màu riêng cho nút gạt đang bật */
const WEB_THUMB = { activeThumbColor: '#fff' };

/** Ô số: giữ nguyên chữ đang gõ, chỉ nhận khi là số hợp lệ */
function Num({ value, min, max, label, onChange }: { value: number; min: number; max: number; label: string; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const n = Number(text?.replace(',', '.'));
  const bad = text !== null && !(text !== '' && n >= min && n <= max);
  return (
    <TextInput
      style={[st.num, bad && { borderColor: '#B3261E' }]}
      value={text ?? String(value)}
      onChangeText={(t) => {
        setText(t);
        const v = Number(t.replace(',', '.'));
        if (t !== '' && v >= min && v <= max) onChange(v);
      }}
      onBlur={() => setText(null)}
      keyboardType="numeric"
      maxLength={5}
      selectTextOnFocus
      accessibilityLabel={label}
    />
  );
}

export function BagEditor({ bag, level, unit, onLevel, onUnit, onBag }: { bag: Club[]; level: Level; unit: Unit; onLevel: (l: Level) => void; onUnit: (u: Unit) => void; onBag: (b: Club[]) => void }) {
  useLang();
  const set = (id: string, p: Partial<Club>) => onBag(bag.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const sample = JSON.stringify(bag) === JSON.stringify(defaultBag(level));
  const show = (yd: number) => Math.round(toUnit(yd, unit));
  const count = bag.filter((c) => c.on).length;
  return (
    <View style={{ gap: 12 }}>
      <View style={st.card}>
        <Text style={st.head}>{tr('Trình độ')}</Text>
        <Chips options={(Object.keys(LEVELS) as Level[]).map((key) => ({ key, label: LEVELS[key].label }))} value={level} onChange={onLevel} />
        <Text style={st.note}>{tr('Trình độ quyết định bóng lệch nhiều hay ít khi chip, pitch, putt, và khoảng cách trong túi mẫu.')}</Text>
        <Text style={[st.head, { marginTop: 14 }]}>{tr('Đơn vị đo')}</Text>
        <Chips options={[{ key: 'yd', label: 'Yard' }, { key: 'm', label: tr('Mét') }]} value={unit} onChange={onUnit} />
      </View>
      <View style={st.card}>
        <Text style={st.head}>{tr('{0} gậy trong túi', count)}</Text>
        <Text style={st.note}>{tr('Carry là quãng bóng bay trước khi chạm đất. Độ lệch là khoảng trái phải mà 2 trong 3 cú đánh của bạn nằm trong đó. Chưa biết thì cứ dùng số mẫu.')}</Text>
        <View style={[st.row, { borderTopWidth: 0, paddingBottom: 0 }]}>
          <Text style={[st.col, { flex: 1 }]}>{tr('Gậy')}</Text>
          <Text style={[st.col, st.numCol]}>Carry ({unit})</Text>
          <Text style={[st.col, st.numCol]}>{tr('Độ lệch (±{0})', unit)}</Text>
          <View style={{ width: 48 }} />
        </View>
        {bag.map((c) => (
          <View key={c.id} style={st.row}>
            <TextInput style={[st.name, !c.on && { color: colors.muted }]} value={tr(c.name)} onChangeText={(name) => set(c.id, { name })} maxLength={14} accessibilityLabel={tr('Tên gậy {0}', tr(c.name))} />
            {c.group === 'putter' ? (
              <Text style={[st.note, { flex: 2, textAlign: 'center' }]}>{tr('Dùng trên green')}</Text>
            ) : (
              <>
                <Num key={`c${unit}`} label={`Carry ${tr(c.name)}`} value={show(c.carry)} min={show(15)} max={show(350)} onChange={(v) => set(c.id, { carry: fromUnit(v, unit) })} />
                <Num key={`s${unit}`} label={tr('Độ lệch {0}', tr(c.name))} value={show(c.spread)} min={1} max={show(70)} onChange={(v) => set(c.id, { spread: fromUnit(v, unit) })} />
              </>
            )}
            <View style={{ width: 48, alignItems: 'flex-end' }}>
              {c.group !== 'putter' && (
                <Switch
                  value={c.on}
                  // Luôn phải còn ít nhất một gậy để đánh
                  disabled={c.on && playable(bag).length === 1}
                  onValueChange={(on) => set(c.id, { on })}
                  trackColor={{ true: colors.greenMid, false: colors.line }}
                  thumbColor="#fff"
                  {...WEB_THUMB}
                  accessibilityLabel={tr('Mang theo {0}', tr(c.name))}
                />
              )}
            </View>
          </View>
        ))}
        {!sample && (
          <Pressable onPress={() => onBag(defaultBag(level))} style={st.link} accessibilityRole="button">
            <Text style={st.linkText}>{tr('Dùng lại số mẫu của mức {0}', LEVELS[level].label)}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line },
  head: { fontSize: 16, fontWeight: '800', color: colors.green },
  note: { fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#EEF1EE' },
  col: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 10 },
  numCol: { width: 76, textAlign: 'center' },
  name: { flex: 1, minWidth: 0, fontSize: 16, fontWeight: '600', color: colors.ink, paddingVertical: 8 },
  num: { width: 76, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingVertical: 9, textAlign: 'center', fontSize: 16, color: colors.ink, backgroundColor: '#FBFCFB' },
  link: { paddingVertical: 12, alignSelf: 'flex-start' },
  linkText: { color: colors.greenMid, fontWeight: '700', fontSize: 15 },
});
