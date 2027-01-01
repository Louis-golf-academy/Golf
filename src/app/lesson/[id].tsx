import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageView } from '../../components/PageView';
import { PracticeCard } from '../../components/PracticeCard';
import { Quiz } from '../../components/Quiz';
import { getLesson, isPlanPage, lessons, niceTitle, pageKey, pageLabel, type Lesson } from '../../content';
import { lessonPhoto } from '../../content/photos';
import { quizzes, type Question } from '../../content/quizzes';
import { SourceNote } from '../../components/academy/SourceNote';
import { useAcademy, type FullItem } from '../../lib/academy';
import { lessonPaywall, usePremium } from '../../lib/premium';
import { FREE_LESSONS, newbieItem } from '../../lib/premiumRules.ts';
import { LockedView } from '../../components/Locked';
import { useProgress } from '../../lib/progress';
import { Btn, ui } from '../../components/social/ui';
import { useLoad, useSocial } from '../../lib/social';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

type Shown = { lesson: Lesson; questions: Question[]; /** Mục trên máy chủ, để báo bản dịch thiếu hoặc sai */ from?: FullItem };

export default function LessonScreen() {
  useLang();
  const params = useLocalSearchParams<{ id: string; page?: string }>();
  const id = Number(params.id);
  const lesson = getLesson(id);
  const { full } = usePremium();
  const item = newbieItem(id);

  if (!lesson) return <Text style={{ padding: 20 }}>{tr('Không tìm thấy buổi học.')}</Text>;
  const first = Number(params.page ?? 0) || 0;
  if (!item) return <Reader key={id} first={first} lesson={lesson} questions={quizzes[id] ?? []} />;
  if (full) return <FromServer key={id} id={item} first={first} lesson={lesson} />;
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <Stack.Screen options={{ title: tr('Buổi {0}', id) }} />
      {full === null ? <ActivityIndicator size="large" color={colors.green} accessibilityLabel={tr('Đang tải')} /> : <Locked lesson={lesson} />}
    </View>
  );
}

const Locked = ({ lesson }: { lesson: Lesson }) => <LockedView about={lessonPaywall(lesson.id)} title={tr('Buổi {0} · {1}', lesson.id, niceTitle(lesson.title))} back="/learn" />;

/** Buổi 4 đến 12: nội dung do máy chủ gửi khi tài khoản có quyền. Buổi đã tải vẫn mở được khi mất mạng */
function FromServer({ id, first, lesson }: { id: string; first: number; lesson: Lesson }) {
  const { loadItem } = useAcademy();
  const load = useCallback(() => loadItem(id), [loadItem, id]);
  const { data, error, code, loading, reload } = useLoad(load);
  if (data?.body.pages?.length && code !== 'MEMBERS') return <Reader first={first} lesson={{ id: lesson.id, title: data.title, pages: data.body.pages }} questions={data.body.quiz ?? []} from={data} />;
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
      <Stack.Screen options={{ title: tr('Buổi {0}', lesson.id) }} />
      {code === 'MEMBERS' ? (
        <Locked lesson={lesson} />
      ) : loading ? (
        <ActivityIndicator size="large" color={colors.green} accessibilityLabel={tr('Đang tải')} />
      ) : (
        <>
          <Text style={[ui.text, { textAlign: 'center' }]}>{code === 'NOT_FOUND' || !error ? tr('Bài này đã được gỡ hoặc đang chờ duyệt lại.') : error}</Text>
          <Btn text={tr('Thử lại')} onPress={reload} />
        </>
      )}
    </View>
  );
}

function Reader({ first, lesson, questions, from }: Shown & { first: number }) {
  useLang();
  const id = lesson.id;
  const insets = useSafeAreaInsets();
  const { done, toggleDone, setLast, notes, setNotes, quiz } = useProgress();
  const { off } = useSocial();
  const [page, setPage] = useState(() => Math.min(first, lesson.pages.length));
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { full, openLesson } = usePremium();

  useEffect(() => {
    setLast(id, page);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [id, page, setLast]);

  const isQuiz = page === lesson.pages.length;
  const current = lesson.pages[Math.min(page, lesson.pages.length - 1)];
  const isPlan = !isQuiz && isPlanPage(current);
  const isDone = isQuiz ? !!quiz[id] : !!done[pageKey(id, page)];
  const isLastPage = isQuiz;
  const nextLesson = lessons.find((l) => l.id === id + 1);

  const goNext = () => {
    if (!isQuiz) toggleDone(id, page, true);
    if (!isLastPage) setPage(page + 1);
    // Hết phần miễn phí thì popup hiện ngay trên buổi vừa học xong
    else if (nextLesson && !full && nextLesson.id > FREE_LESSONS) openLesson(nextLesson.id);
    else if (nextLesson) router.replace({ pathname: '/lesson/[id]', params: { id: String(nextLesson.id) } });
    else router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Buổi {0}', id) }} />
      <View style={st.header}>
        <Text style={st.lessonTitle}>{niceTitle(lesson.title)}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs}>
          {lesson.pages.map((pg, i) => {
            const active = i === page;
            const ok = done[pageKey(id, i)];
            return (
              <Pressable key={i} onPress={() => setPage(i)} style={[st.tab, active && st.tabActive]}>
                {ok && <Ionicons name="checkmark-circle" size={14} color={active ? colors.green : colors.gold} />}
                <Text style={[st.tabText, active && st.tabTextActive]}>{pageLabel(pg)}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setPage(lesson.pages.length)} style={[st.tab, isQuiz && st.tabActive]}>
            {!!quiz[id] && <Ionicons name="checkmark-circle" size={14} color={isQuiz ? colors.green : colors.gold} />}
            <Text style={[st.tabText, isQuiz && st.tabTextActive]}>{tr('Kiểm tra{0}', quiz[id] ? ` ${quiz[id].best}/${quiz[id].total}` : '')}</Text>
          </Pressable>
        </ScrollView>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 18, paddingBottom: 24, width: '100%', maxWidth: 860, alignSelf: 'center' }}>
        {from && <SourceNote id={from.id} version={from.v} source={from.source} />}
        {page === 0 && <Image source={lessonPhoto(id)} style={st.photo} contentFit="cover" />}
        {isQuiz ? <Quiz lesson={id} questions={questions} /> : <PageView page={current} lesson={id} />}
        {isQuiz && !off && lesson.pages.every((_, i) => done[pageKey(id, i)]) && (
          <View style={{ marginTop: 14 }}>
            <Btn quiet icon="share-social-outline" text={tr('Chia sẻ đã học xong buổi này')} onPress={() => router.push({ pathname: '/share', params: { kind: 'lesson', data: JSON.stringify({ lesson: id }) } })} />
          </View>
        )}
        {isPlan && <PracticeCard of={lesson} />}
        {isPlan && (
          <View style={st.notes}>
            <Text style={st.notesTitle}>{tr('Ghi chú của bạn')}</Text>
            <Text style={st.label}>{tr('Kết quả')}</Text>
            <TextInput
              style={st.input}
              placeholder={tr('Ví dụ: 7/10 bóng chạm tốt')}
              placeholderTextColor={colors.muted}
              value={notes[id]?.result ?? ''}
              onChangeText={(t) => setNotes(id, { result: t, review: notes[id]?.review ?? '' })}
            />
            <Text style={st.label}>{tr('Lỗi cần ôn')}</Text>
            <TextInput
              style={[st.input, { minHeight: 70 }]}
              multiline
              placeholder={tr('Một lỗi ưu tiên cần sửa ở buổi sau')}
              placeholderTextColor={colors.muted}
              value={notes[id]?.review ?? ''}
              onChangeText={(t) => setNotes(id, { result: notes[id]?.result ?? '', review: t })}
            />
          </View>
        )}
      </ScrollView>

      <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {isQuiz ? (
          <Pressable onPress={() => setPage(page - 1)} style={st.doneBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.muted} />
            <Text style={{ color: colors.ink, fontWeight: '600' }}>{tr('Trang trước')}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => toggleDone(id, page)} style={st.doneBtn} accessibilityRole="checkbox" accessibilityState={{ checked: isDone }}>
            <Ionicons name={isDone ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isDone ? colors.greenMid : colors.muted} />
            <Text style={{ color: colors.ink, fontWeight: '600' }}>{tr('Đã học')}</Text>
          </Pressable>
        )}
        <Pressable onPress={goNext} style={({ pressed }) => [st.next, pressed && { opacity: 0.85 }]}>
          <Text style={st.nextText}>{page === lesson.pages.length - 1 ? tr('Làm kiểm tra') : !isLastPage ? tr('Trang tiếp') : nextLesson ? tr('Sang buổi {0}', nextLesson.id) : tr('Hoàn thành khóa học')}</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  header: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line, paddingTop: 12 },
  lessonTitle: { fontSize: 15, fontWeight: '700', color: colors.muted, paddingHorizontal: 18 },
  tabs: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, minHeight: 44, borderRadius: 999, backgroundColor: colors.greenSoft },
  tabActive: { backgroundColor: colors.green },
  tabText: { color: colors.green, fontWeight: '600', fontSize: 14 },
  tabTextActive: { color: '#fff' },
  photo: { width: '100%', height: 190, borderRadius: radius, marginBottom: 16, backgroundColor: colors.greenSoft },
  notes: { backgroundColor: colors.card, borderRadius: radius, padding: 16, marginTop: 14, borderWidth: 1, borderColor: colors.line },
  notesTitle: { fontSize: 16, fontWeight: '700', color: colors.green, marginBottom: 6 },
  label: { fontSize: 13, color: colors.muted, marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 10, fontSize: 15, color: colors.ink, backgroundColor: '#FBFCFB', textAlignVertical: 'top' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  doneBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, minHeight: 48 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.green, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999 },
  nextText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
