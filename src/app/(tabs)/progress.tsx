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
import { openPaywall, usePremium } from '../../lib/premium';
import { LockTag } from '../../components/Locked';
import { useProgress } from '../../lib/progress';
import { Btn, ui } from '../../components/social/ui';
import { useSocial } from '../../lib/social';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function ProgressScreen() {
  useLang();
  const { done, notes, totalProgress, reset, quiz, kpi, scores, checks, watched } = useProgress();
  const { off } = useSocial();
  const academy = useAcademy();
  const { locked, lessonLocked, openLesson } = usePremium();
  const resetAll = () => {
    reset();
    if (!academy.off) academy.clearSessions().catch(() => {});
  };
  const quizPassed = lessons.filter((l) => (quiz[l.id]?.best ?? 0) >= PASS_SCORE).length;
  const kpiPassed = lessons.filter((l) => kpiStatus(l.id, { kpi, scores, checks }) === 'passed').length;
  const seen = videos.filter((v) => watched[v.url]).length;
  const completedLessons = lessons.filter((l) => l.pages.every((_, i) => done[pageKey(l.id, i)])).length;

  const trained = Object.values(scores).reduce((n, list) => n + list.length, 0);

  const confirmReset = () => confirmDestructive(tr('Xóa tiến độ'), tr('Xóa toàn bộ tiến độ, ghi chú, kết quả luyện tập và kết quả ở tab Chiến thuật?'), tr('Xóa'), resetAll);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' }}>
      {locked ? <LockedAnalysis /> : <AbilityCard />}
      <View style={st.summary}>
        <Text style={st.head}>{tr('Tiến độ học tập')}</Text>
        <Text style={st.big}>{Math.round(totalProgress * 100)}%</Text>
        <Text style={st.sumText}>{tr('{0}/12 buổi đã hoàn thành', completedLessons)}</Text>
        <ProgressBar value={totalProgress} height={8} />
        <View style={st.stats}>
          <Stat n={`${quizPassed}/12`} label={tr('Kiểm tra đạt')} />
          <Stat n={`${kpiPassed}/12`} label={tr('KPI đạt')} />
          <Stat n={`${seen}/${videos.length}`} label={tr('Video đã xem')} />
          <Stat n={String(trained)} label={tr('Lượt tự luyện')} />
        </View>
      </View>

      {!academy.off && !locked && <PathCard />}
      {!off && (
        <View style={[ui.card, { marginBottom: 14 }]}>
          <Text style={st.head}>{tr('Cùng bạn bè')}</Text>
          <Btn quiet icon="trophy-outline" text={tr('Lịch sử thử thách')} onPress={() => router.push('/challenges')} />
          <Btn quiet icon="share-social-outline" text={tr('Bài tôi đã chia sẻ')} onPress={() => router.push('/my-posts')} />
          <Btn quiet icon="create-outline" text={tr('Ghi vòng chơi thật')} onPress={() => router.push('/real-round')} />
        </View>
      )}

      {lessons.map((l) => {
        const n = notes[l.id];
        return (
          <Pressable key={l.id} style={st.card} onPress={() => openLesson(l.id)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[st.title, { flex: 1 }]}>{tr('Buổi {0} · {1}', l.id, niceTitle(l.title))}</Text>
              {lessonLocked(l.id) && <LockTag />}
            </View>
            <View style={st.chips}>
              {quiz[l.id] && (
                <View style={[st.chip, quiz[l.id].best >= PASS_SCORE && st.chipDone]}>
                  <Text style={[st.chipText, quiz[l.id].best >= PASS_SCORE && { color: '#fff' }]}>{tr('Kiểm tra {0}/{1}', quiz[l.id].best, quiz[l.id].total)}</Text>
                </View>
              )}
              {kpiStatus(l.id, { kpi, scores, checks }) === 'passed' && (
                <View style={[st.chip, { backgroundColor: colors.gold }]}>
                  <Text style={[st.chipText, { color: '#fff' }]}>{tr('KPI đạt')}</Text>
                </View>
              )}
              {l.pages.map((pg, i) => {
                const ok = done[pageKey(l.id, i)];
                return (
                  <View key={i} style={[st.chip, ok && st.chipDone]}>
                    <Text style={[st.chipText, ok && { color: '#fff' }]}>{pageLabel(pg)}</Text>
                  </View>
                );
              })}
            </View>
            {!!(n?.result || n?.review) && (
              <Text style={st.note}>
                {n.result ? tr('Kết quả: {0}', n.result) : ''}
                {n.result && n.review ? '\n' : ''}
                {n.review ? tr('Cần ôn: {0}', n.review) : ''}
              </Text>
            )}
          </Pressable>
        );
      })}

      <Pressable onPress={confirmReset} style={st.reset}>
        <Text style={{ color: '#A33', fontWeight: '600' }}>{tr('Xóa tiến độ và ghi chú')}</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Phân tích sáu kỹ năng và lộ trình thuộc Premium; kết quả đã ghi vẫn hiện bên dưới */
function LockedAnalysis() {
  useLang();
  return (
    <Pressable onPress={() => openPaywall({ kind: 'progress' })} accessibilityRole="button" style={({ pressed }) => [st.summary, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[st.head, { flex: 1 }]}>{tr('Phân tích kỹ năng')}</Text>
        <LockTag />
      </View>
      <Text style={st.sumText}>{tr('Biểu đồ sáu kỹ năng, kỹ năng nên ưu tiên và lộ trình tới mốc điểm của bạn.')}</Text>
    </Pressable>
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
