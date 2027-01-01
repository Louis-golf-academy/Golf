import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Drill } from '../content/drills';
import { drillPhoto } from '../content/photos';
import { passedBy } from '../lib/coach';
import { openPaywall, usePremium } from '../lib/premium';
import type { Paywall } from '../lib/premiumRules.ts';
import { LockTag } from './Locked';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

export const openDrill = (id: string) => router.push({ pathname: '/drill/[id]', params: { id } });

export const drillPaywall = (d: Drill): Paywall => ({ kind: 'drill', title: d.title, goal: tr('Đạt từ {0}/{1} {2}', d.target, d.of, d.unit), photo: drillPhoto(d) as number });

/** Một bài tự luyện trong danh sách, kèm kết quả lần gần nhất */
export function DrillRow({ drill }: { drill: Drill }) {
  useLang();
  const { scores } = useProgress();
  const locked = usePremium().quickLocked(drill.id);
  const last = scores[drill.id]?.[0];
  const ok = !!last && passedBy(drill, last);
  return (
    <Pressable onPress={() => (locked ? openPaywall(drillPaywall(drill)) : openDrill(drill.id))} accessibilityRole="button" style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}>
      <Image source={drillPhoto(drill)} style={st.photo} contentFit="cover" />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.title}>{drill.title}</Text>
        <Text style={st.meta}>{tr('{0} phút · {1}', drill.minutes, drill.gear)}</Text>
        <Text style={st.meta}>{tr('Đạt từ {0}/{1} {2}', drill.target, drill.of, drill.unit)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {last ? (
          <>
            <Text style={[st.last, { color: ok ? colors.greenMid : '#9A6206' }]}>
              {last.hit}/{last.of}
            </Text>
            <Text style={st.meta}>{ok ? tr('Đạt') : tr('Chưa đạt')}</Text>
          </>
        ) : (
          !locked && <Text style={st.meta}>{tr('Chưa tập')}</Text>
        )}
      </View>
      {locked ? <LockTag /> : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  photo: { width: 76, height: 76, borderRadius: 10, backgroundColor: colors.greenSoft },
  title: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 14, lineHeight: 19, color: colors.muted },
  last: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
