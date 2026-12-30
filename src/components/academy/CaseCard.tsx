import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CaseOption } from '../../lib/academyRules.ts';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';
import { Btn, ui, type IconName } from '../social/ui';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const LOOK: Record<CaseOption['v'], { label: string; ink: string; bg: string; icon: IconName }> = {
  good: { get label() { return tr('Nên chọn'); }, ink: colors.greenMid, bg: '#DFF3E6', icon: 'checkmark-circle' },
  ok: { get label() { return tr('Cũng hợp lý'); }, ink: '#8A5200', bg: colors.warn, icon: 'ellipse' },
  bad: { get label() { return tr('Không nên'); }, ink: '#B3261E', bg: '#FBE6E4', icon: 'close-circle' },
};

/** Đọc tình huống, tự chọn rồi mới xem giải thích. Có thể có nhiều cách hợp lý nên không chấm đúng sai kiểu trắc nghiệm */
export function CaseCard({ id, situation, q, options, onAnswer }: { id: string; situation: string; q: string; options: CaseOption[]; onAnswer: (shown: boolean) => void }) {
  useLang();
  const { picks, savePick } = useProgress();
  const [pick, setPick] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const old = picks[id];
  // Trộn thứ tự theo mã để cách nên chọn không luôn đứng đầu, mà mỗi lần mở vẫn giống nhau
  const turn = [...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 0) % options.length;
  const order = options.map((_, i) => (i + turn) % options.length);
  const show = (v: boolean) => {
    setShown(v);
    onAnswer(v);
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={st.scene}>
        <Text style={ui.gold}>{tr('TÌNH HUỐNG')}</Text>
        <Text style={st.sceneText}>{situation}</Text>
      </View>
      <Text style={ui.head}>{q}</Text>
      {order.map((i) => {
        const o = options[i];
        const look = LOOK[o.v];
        const on = pick === i;
        return (
          <Pressable key={i} disabled={shown} onPress={() => setPick(i)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[st.option, on && st.on, shown && { backgroundColor: look.bg, borderColor: on ? look.ink : colors.line }]}>
            <Ionicons name={shown ? look.icon : on ? 'radio-button-on' : 'radio-button-off'} size={22} color={shown ? look.ink : on ? colors.green : colors.muted} />
            <View style={{ flex: 1, gap: 3 }}>
              {shown && (
                <Text style={[st.tag, { color: look.ink }]}>
                  {look.label}
                  {on ? tr(' · bạn chọn') : ''}
                </Text>
              )}
              <Text style={ui.text}>{o.text}</Text>
              {shown && <Text style={ui.muted}>{o.why}</Text>}
            </View>
          </Pressable>
        );
      })}
      {shown ? (
        <Btn
          quiet
          text={tr('Làm lại')}
          onPress={() => {
            setPick(null);
            show(false);
          }}
        />
      ) : (
        <Btn
          text={tr('Xem giải thích')}
          disabled={pick === null}
          onPress={() => {
            savePick(id, pick!);
            show(true);
          }}
        />
      )}
      {!!old && !shown && (
        <Text style={ui.muted}>{tr('Lần trước bạn chọn cách “{0}”. Đã làm {1} lần.', LOOK[options[old.last]?.v ?? 'ok'].label.toLowerCase(), old.n)}</Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  scene: { backgroundColor: colors.green, borderRadius: radius, padding: 16, gap: 6 },
  sceneText: { fontSize: 17, lineHeight: 26, color: '#fff' },
  option: { flexDirection: 'row', gap: 10, minHeight: 56, alignItems: 'flex-start', padding: 14, borderRadius: radius, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  on: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  tag: { fontSize: 14, fontWeight: '800' },
});
