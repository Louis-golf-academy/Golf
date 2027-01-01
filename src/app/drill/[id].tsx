import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrillCounter } from '../../components/DrillCounter';
import { getLesson, niceTitle } from '../../content';
import { drillOf, type Drill } from '../../content/drills';
import { drillPhoto } from '../../content/photos';
import { passedBy } from '../../lib/coach';
import { LockedView } from '../../components/Locked';
import { drillPaywall } from '../../components/DrillRow';
import { usePremium } from '../../lib/premium';
import { useProgress } from '../../lib/progress';
import { Btn } from '../../components/social/ui';
import { useSocial } from '../../lib/social';
import { colors, radius } from '../../lib/theme';
import { dateOf, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const day = (iso: string) => dateOf(new Date(iso));

export default function DrillScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const drill = drillOf(id);
  if (!drill) return <Text style={{ padding: 20, fontSize: 16, color: colors.ink }}>{tr('Không tìm thấy bài tập này.')}</Text>;
  return <Practice key={drill.id} drill={drill} />;
}

/** Màn hình dùng ngay tại sân tập: đếm bằng nút to, lưu bằng một lần chạm */
function Practice({ drill }: { drill: Drill }) {
  useLang();
  const insets = useSafeAreaInsets();
  const { ready, scores, addScore } = useProgress();
  const [hit, setHit] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const { off } = useSocial();
  const { locked, quickLocked, openLesson, newDuel } = usePremium();
  const logs = scores[drill.id] ?? [];
  const lesson = getLesson(drill.lesson);
  const need = drill.target - (hit ?? 0);

  const change = (v: number) => {
    setHit(v);
    setSaved(false);
  };
  const save = () => {
    if (hit === null) return;
    addScore(drill.id, hit, drill.of);
    setSaved(true);
    setHit(null);
  };
  const note = saved
    ? tr('Đã lưu {0}/{1}, {2}.', logs[0]?.hit, drill.of, passedBy(drill, logs[0]) ? tr('đạt mức của bài') : tr('cần {0}/{1} để đạt', drill.target, drill.of))
    : hit === null
      ? tr('Đạt từ {0}/{1} {2}', drill.target, drill.of, drill.unit)
      : need > 0
        ? tr('Cần thêm {0} {1} để đạt', need, drill.unit)
        : tr('Đạt mức của bài');

  if (quickLocked(drill.id)) return <LockedView about={drillPaywall(drill)} title={drill.title} back="/practice" />;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Tự luyện') }} />
      <ScrollView contentContainerStyle={st.page}>
        <Image source={drillPhoto(drill)} style={st.photo} contentFit="cover" />
        <Text style={st.title}>{drill.title}</Text>
        <Text style={st.meta}>
          {[drill.minutes && tr('{0} phút', drill.minutes), drill.gear].filter(Boolean).join(' · ')}
        </Text>
        <Text style={st.how}>{drill.how}</Text>
        {drill.suggested && <Text style={st.meta}>{tr('Bài và mức đạt này do app đề xuất, không có trong giáo trình.')}</Text>}
        <View style={st.card}>
          <DrillCounter drill={drill} value={hit} onChange={change} big />
          <Text style={[st.note, (saved ? passedBy(drill, logs[0]) : hit !== null && need <= 0) && { color: colors.greenMid }]} accessibilityLiveRegion="polite">
            {note}
          </Text>
        </View>
        {!off && drill.skill && (
          <View style={{ gap: 8 }}>
            {saved && logs[0] && <Btn quiet icon="share-social-outline" text={tr('Chia sẻ kết quả {0}/{1}', logs[0].hit, logs[0].of)} onPress={() => router.push({ pathname: '/share', params: { kind: 'drill', data: JSON.stringify({ drill: drill.id, hit: logs[0].hit, of: logs[0].of }) } })} />}
            <Btn quiet icon={locked ? 'lock-closed' : 'trophy-outline'} text={tr('Thách bạn cùng tập bài này')} onPress={() => newDuel({ drill: drill.id })} />
          </View>
        )}
        {logs.length > 0 && (
          <View style={st.card}>
            <Text style={st.head}>{tr('Các lần tập')}</Text>
            {logs.slice(0, 8).map((s) => (
              <View key={s.date} style={st.log}>
                <Text style={st.logDay}>{day(s.date)}</Text>
                <View style={st.track}>
                  <View style={[st.fill, { width: `${(s.hit / s.of) * 100}%` }, !passedBy(drill, s) && { backgroundColor: colors.gold }]} />
                </View>
                <Text style={st.logHit}>
                  {s.hit}/{s.of}
                </Text>
              </View>
            ))}
          </View>
        )}
        {lesson && (
          <Pressable onPress={() => openLesson(lesson.id)} accessibilityRole="button" style={({ pressed }) => [st.lesson, pressed && { opacity: 0.85 }]}>
            <Ionicons name="book" size={22} color={colors.green} />
            <Text style={st.lessonText}>{tr('Xem lại kỹ thuật: Buổi {0} · {1}', lesson.id, niceTitle(lesson.title))}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      </ScrollView>
      <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable
          onPress={saved ? () => (router.canGoBack() ? router.back() : router.replace('/practice')) : save}
          disabled={!ready || (!saved && hit === null)}
          accessibilityRole="button"
          style={({ pressed }) => [st.save, !saved && hit === null && { opacity: 0.45 }, pressed && { opacity: 0.85 }]}
        >
          <Text style={st.saveText}>{saved ? tr('Xong') : hit === null ? tr('Nhập kết quả rồi lưu') : tr('Lưu {0}/{1}', hit, drill.of)}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  photo: { width: '100%', height: 160, borderRadius: radius, backgroundColor: colors.greenSoft },
  title: { fontSize: 24, lineHeight: 31, fontWeight: '800', color: colors.green },
  meta: { fontSize: 14, lineHeight: 20, color: colors.muted },
  how: { fontSize: 16, lineHeight: 24, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  note: { textAlign: 'center', fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  head: { fontSize: 16, fontWeight: '800', color: colors.green },
  log: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logDay: { width: 84, fontSize: 14, color: colors.muted },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.greenSoft, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: colors.greenMid },
  logHit: { width: 44, textAlign: 'right', fontSize: 15, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, backgroundColor: colors.greenSoft, borderRadius: radius, paddingHorizontal: 14, paddingVertical: 10 },
  lessonText: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.green },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  save: { width: '100%', maxWidth: 608, alignSelf: 'center', minHeight: 54, borderRadius: 27, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
