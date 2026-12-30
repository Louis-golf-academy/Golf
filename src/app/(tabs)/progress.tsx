import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AbilityCard } from '../../components/AbilityCard';
import { PathCard } from '../../components/academy/PathCard';
import { ProgressBar } from '../../components/ProgressBar';
import { lessons, niceTitle, pageKey, pageLabel, videos } from '../../content';
import { PASS_SCORE } from '../../content/quizzes';
import { useAcademy } from '../../lib/academy';
import { confirmDestructive } from '../../lib/confirm';
import { kpiStatus } from '../../lib/coach';
import { useProgress } from '../../lib/progress';
import { Btn, ui } from '../../components/social/ui';
import { useSocial } from '../../lib/social';
import { colors, radius } from '../../lib/theme';

export default function ProgressScreen() {
  const { done, notes, totalProgress, reset, quiz, kpi, scores, checks, watched } = useProgress();
  const { off } = useSocial();
  const academy = useAcademy();
  const resetAll = () => {
    reset();
    if (!academy.off) academy.clearSessions().catch(() => {});
  };
  const quizPassed = lessons.filter((l) => (quiz[l.id]?.best ?? 0) >= PASS_SCORE).length;
  const kpiPassed = lessons.filter((l) => kpiStatus(l.id, { kpi, scores, checks }) === 'passed').length;
  const seen = videos.filter((v) => watched[v.url]).length;
  const completedLessons = lessons.filter((l) => l.pages.every((_, i) => done[pageKey(l.id, i)])).length;

  const trained = Object.values(scores).reduce((n, list) => n + list.length, 0);

  const confirmReset = () => confirmDestructive('Xóa tiến độ', 'Xóa toàn bộ tiến độ, ghi chú, kết quả luyện tập và kết quả ở tab Chiến thuật?', 'Xóa', resetAll);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' }}>
      <AbilityCard />
      <View style={st.summary}>
        <Text style={st.head}>Tiến độ học tập</Text>
        <Text style={st.big}>{Math.round(totalProgress * 100)}%</Text>
        <Text style={st.sumText}>{completedLessons}/12 buổi đã hoàn thành</Text>
        <ProgressBar value={totalProgress} height={8} />
        <View style={st.stats}>
          <Stat n={`${quizPassed}/12`} label="Kiểm tra đạt" />
          <Stat n={`${kpiPassed}/12`} label="KPI đạt" />
          <Stat n={`${seen}/${videos.length}`} label="Video đã xem" />
          <Stat n={String(trained)} label="Lượt tự luyện" />
        </View>
      </View>

      {!academy.off && <PathCard />}
      {!off && (
        <View style={[ui.card, { marginBottom: 14 }]}>
          <Text style={st.head}>Cùng bạn bè</Text>
          <Btn quiet icon="trophy-outline" text="Lịch sử thử thách" onPress={() => router.push('/challenges')} />
          <Btn quiet icon="share-social-outline" text="Bài tôi đã chia sẻ" onPress={() => router.push('/my-posts')} />
          <Btn quiet icon="create-outline" text="Ghi vòng chơi thật" onPress={() => router.push('/real-round')} />
        </View>
      )}

      {lessons.map((l) => {
        const n = notes[l.id];
        return (
          <Pressable key={l.id} style={st.card} onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(l.id) } })}>
            <Text style={st.title}>
              Buổi {l.id} · {niceTitle(l.title)}
            </Text>
            <View style={st.chips}>
              {quiz[l.id] && (
                <View style={[st.chip, quiz[l.id].best >= PASS_SCORE && st.chipDone]}>
                  <Text style={[st.chipText, quiz[l.id].best >= PASS_SCORE && { color: '#fff' }]}>
                    Kiểm tra {quiz[l.id].best}/{quiz[l.id].total}
                  </Text>
                </View>
              )}
              {kpiStatus(l.id, { kpi, scores, checks }) === 'passed' && (
                <View style={[st.chip, { backgroundColor: colors.gold }]}>
                  <Text style={[st.chipText, { color: '#fff' }]}>KPI đạt</Text>
                </View>
              )}
              {l.pages.map((pg, i) => {
                const ok = done[pageKey(l.id, i)];
                return (
                  <View key={i} style={[st.chip, ok && st.chipDone]}>
                    <Text style={[st.chipText, ok && { color: '#fff' }]}>{pageLabel(pg.kicker)}</Text>
                  </View>
                );
              })}
            </View>
            {!!(n?.result || n?.review) && (
              <Text style={st.note}>
                {n.result ? `Kết quả: ${n.result}` : ''}
                {n.result && n.review ? '\n' : ''}
                {n.review ? `Cần ôn: ${n.review}` : ''}
              </Text>
            )}
          </Pressable>
        );
      })}

      <Pressable onPress={confirmReset} style={st.reset}>
        <Text style={{ color: '#A33', fontWeight: '600' }}>Xóa tiến độ và ghi chú</Text>
      </Pressable>
    </ScrollView>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.green }}>{n}</Text>
      <Text style={{ fontSize: 13, color: colors.muted }}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  head: { fontSize: 17, fontWeight: '800', color: colors.green },
  stats: { flexDirection: 'row', marginTop: 8, gap: 8 },
  summary: { backgroundColor: colors.card, borderRadius: radius, padding: 18, gap: 8, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
  big: { fontSize: 36, fontWeight: '800', color: colors.green },
  sumText: { color: colors.muted, fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line, gap: 10 },
  title: { fontSize: 15, fontWeight: '700', color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.greenSoft },
  chipDone: { backgroundColor: colors.greenMid },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.green },
  note: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  reset: { alignSelf: 'center', padding: 14, marginTop: 10 },
});
