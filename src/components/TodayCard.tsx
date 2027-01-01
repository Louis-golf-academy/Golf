import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { drillPhoto } from '../content/photos';
import { todayDrill } from '../lib/coach';
import { usePremium } from '../lib/premium';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { openDrill } from './DrillRow';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Bài tự luyện nên làm hôm nay */
export function TodayCard() {
  useLang();
  const { profile, scores } = useProgress();
  const { quickLocked } = usePremium();
  const { drill, reason, doneToday } = todayDrill(profile, scores, undefined, (id) => !quickLocked(id));
  return (
    <View style={st.card}>
      <Image source={drillPhoto(drill)} style={st.photo} contentFit="cover" />
      <View style={st.body}>
      <Text style={st.title}>{drill.title}</Text>
      <Text style={st.meta}>{tr('{0} phút · {1}', drill.minutes, drill.gear)}</Text>
      <Text style={st.reason}>{reason}</Text>
      <Pressable onPress={() => openDrill(drill.id)} accessibilityRole="button" style={({ pressed }) => [st.button, pressed && { opacity: 0.85 }]}>
        <Text style={st.buttonText}>{doneToday ? tr('Tập thêm một lượt') : tr('Bắt đầu luyện tập')}</Text>
      </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexGrow: 1, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  photo: { width: '100%', height: 150, backgroundColor: colors.greenSoft },
  body: { flexGrow: 1, padding: 16, gap: 3 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 14, lineHeight: 20, color: colors.muted },
  reason: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.greenMid, flexGrow: 1 },
  button: { minHeight: 48, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
