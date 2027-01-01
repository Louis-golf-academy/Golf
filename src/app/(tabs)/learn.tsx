import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LearnHome } from '../../components/academy/LearnHome';
import { ProgressBar } from '../../components/ProgressBar';
import { PHASES, lessons, niceTitle, videos } from '../../content';
import { lessonPhoto } from '../../content/photos';
import { useAcademy } from '../../lib/academy';
import { nextLesson, todayDrill } from '../../lib/coach';
import { usePremium } from '../../lib/premium';
import { FREE_LESSONS } from '../../lib/premiumRules.ts';
import { LockTag } from '../../components/Locked';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function Learn() {
  useLang();
  const { off } = useAcademy();
  return off ? <Classic /> : <LearnHome newbie={<Newbie />} />;
}

/** Tab Học khi máy chủ chưa có giáo trình 5 cấp độ */
function Classic() {
  useLang();
  const insets = useSafeAreaInsets();
  const { totalProgress, lessonProgress, last, profile, scores, watched } = useProgress();
  const { locked } = usePremium();
  const next = nextLesson(last, lessonProgress, profile, todayDrill(profile, scores).drill, locked ? FREE_LESSONS : lessons.length);
  const upNext = lessons.find((l) => l.id === next.lesson) ?? lessons[0];

  const seen = videos.filter((v) => watched[v.url]).length;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[st.hero, { paddingTop: insets.top + 20 }]}>
        <View style={st.heroInner}>
          <Text style={st.kicker}>ALOUIS GOLF</Text>
          <Text style={st.heroTitle}>{tr('Golf cho người mới')}</Text>
          <Text style={st.heroSub}>{tr('Từ hiểu nguyên lý đến tự thực hiện cú đánh. 12 buổi, mỗi buổi 4 bài đọc, video thị phạm, bài thực hành và kiểm tra.')}</Text>
          <View style={st.heroProgress}>
            <Text style={st.heroPct}>{tr('{0}% hoàn thành', Math.round(totalProgress * 100))}</Text>
            <ProgressBar value={totalProgress} track="rgba(255,255,255,0.25)" fill={colors.gold} height={8} />
          </View>
          <Pressable
            style={({ pressed }) => [st.cta, pressed && { opacity: 0.85 }]}
            onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(upNext.id), page: String(next.page) } })}
          >
            <Ionicons name="play" size={18} color={colors.green} />
            <Text style={st.ctaText}>{tr('{0}: Buổi {1} · {2}', !next.started ? tr('Bắt đầu') : totalProgress > 0 ? tr('Học tiếp') : tr('Đang xem'), upNext.id, niceTitle(upNext.title))}</Text>
          </Pressable>
        </View>
      </View>

      <View style={[st.body, st.shortcuts]}>
        <Shortcut icon="play-circle" title={tr('Video học')} note={tr('Đã xem {0}/{1}', seen, videos.length)} onPress={() => router.push('/videos')} />
        <Shortcut icon="search" title={tr('Tra cứu')} note={tr('Setup, từ điển, nhật ký')} onPress={() => router.push('/reference')} />
      </View>

      <Newbie />
      <Text style={st.footer}>{tr('Tài liệu đào tạo nội bộ · Không phải giáo trình cấp chứng chỉ PGA.')}</Text>
      <Pressable onPress={() => router.push('/credits')} accessibilityRole="link" style={st.credits}>
        <Text style={st.creditsText}>{tr('Nguồn ảnh')}</Text>
      </Pressable>
    </ScrollView>
  );
}

/** 12 buổi nền tảng, có sẵn trong app */
function Newbie() {
  useLang();
  const { lessonProgress, quiz } = useProgress();
  const { lessonLocked, openLesson } = usePremium();
  return (
    <>
      {PHASES.map((ph) => (
        <View key={ph.label} style={st.body}>
          <Text style={st.phase}>{ph.label.toUpperCase()}</Text>
          {lessons
            .filter((l) => l.id >= ph.from && l.id <= ph.to)
            .map((l) => {
              const p = lessonProgress(l.id);
              return (
                <Pressable
                  key={l.id}
                  style={({ pressed }) => [st.card, pressed && { opacity: 0.8 }]}
                  onPress={() => openLesson(l.id)}
                >
                  <View style={st.photo}>
                    <Image source={lessonPhoto(l.id)} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <View style={[st.num, p === 1 && { backgroundColor: colors.greenMid }]}>
                      {p === 1 ? <Ionicons name="checkmark" size={16} color="#fff" /> : <Text style={st.numText}>{l.id}</Text>}
                    </View>
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={st.cardTitle}>{niceTitle(l.title)}</Text>
                    {!!quiz[l.id] && <Text style={st.quizTag}>{tr('Kiểm tra {0}/{1}', quiz[l.id].best, quiz[l.id].total)}</Text>}
                    <Text style={st.cardSub} numberOfLines={1}>
                      {l.pages.slice(0, 4).map((pg) => pg.title).join(' · ')}
                    </Text>
                    <ProgressBar value={p} height={4} />
                  </View>
                  {lessonLocked(l.id) ? <LockTag /> : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
                </Pressable>
              );
            })}
        </View>
      ))}
    </>
  );
}

function Shortcut({ icon, title, note, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; title: string; note: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.shortcut, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={26} color={colors.green} />
      <View style={{ flex: 1 }}>
        <Text style={st.cardTitle}>{title}</Text>
        <Text style={st.cardSub}>{note}</Text>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  body: { paddingHorizontal: 16, width: '100%', maxWidth: 860, alignSelf: 'center' },
  shortcuts: { flexDirection: 'row', gap: 10, marginTop: 16 },
  shortcut: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
  hero: { backgroundColor: colors.green, paddingHorizontal: 20, paddingBottom: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  heroInner: { width: '100%', maxWidth: 820, alignSelf: 'center' },
  kicker: { color: colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  heroTitle: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 6 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 22, marginTop: 8 },
  heroProgress: { marginTop: 18, gap: 8 },
  heroPct: { color: '#fff', fontWeight: '700' },
  cta: { marginTop: 18, backgroundColor: '#fff', borderRadius: 999, minHeight: 48, paddingVertical: 10, paddingHorizontal: 18, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctaText: { color: colors.green, fontWeight: '700', fontSize: 15, flexShrink: 1 },
  phase: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: colors.muted, marginTop: 22, marginBottom: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  photo: { width: 96, height: 80, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.greenSoft },
  num: { position: 'absolute', left: 6, top: 6, minWidth: 28, height: 28, borderRadius: 14, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  numText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  quizTag: { fontSize: 13, fontWeight: '700', color: colors.greenMid },
  cardSub: { fontSize: 14, lineHeight: 19, color: colors.muted },
  credits: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  creditsText: { color: colors.greenMid, fontSize: 14, fontWeight: '700' },
  footer: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 20, paddingHorizontal: 24 },
});
