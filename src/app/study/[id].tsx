import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { CaseCard } from '../../components/academy/CaseCard';
import { GuideView, GuideVideos, SceneBefore } from '../../components/academy/GuideView';
import { ItemRow, LessonRow, lockedItem, skillPhoto } from '../../components/academy/parts';
import { SourceNote } from '../../components/academy/SourceNote';
import { PageView } from '../../components/PageView';
import { Btn, Footer, Section, ui } from '../../components/social/ui';
import { pageLabel } from '../../content';
import { useAcademy, type FullItem } from '../../lib/academy';
import { drillsFor, itemKey, itemLabel, SKILL_LESSON, type Item } from '../../lib/academyRules.ts';
import { openPaywall } from '../../lib/premium';
import { useProgress } from '../../lib/progress';
import { useLoad } from '../../lib/social';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function Study() {
  useLang();
  const { id, page } = useLocalSearchParams<{ id: string; page?: string }>();
  const { loadItem, byId } = useAcademy();
  const load = useCallback(() => loadItem(id), [loadItem, id]);
  const { data, error, code, loading, reload } = useLoad(load);
  const meta = byId.get(id);
  if (code === 'MEMBERS')
    return (
      <View style={st.center}>
        <Stack.Screen options={{ title: meta ? itemLabel(meta) : tr('Bài học') }} />
        <Ionicons name="lock-closed" size={40} color={colors.gold} />
        <Text style={[ui.head, { textAlign: 'center' }]}>{meta?.title ?? tr('Bài học')}</Text>
        {!!meta?.summary && <Text style={[ui.muted, { textAlign: 'center' }]}>{meta.summary}</Text>}
        <Text style={[ui.text, { textAlign: 'center' }]}>{tr('Phần này thuộc gói Premium. Kết quả và ghi chú cũ của bạn vẫn còn.')}</Text>
        <Btn text={tr('Xem quyền lợi Premium')} onPress={() => (meta ? lockedItem(meta) : openPaywall({ kind: 'plan' }))} />
        <Btn quiet text={tr('Về kho bài học')} onPress={() => router.replace('/learn')} />
      </View>
    );
  if (code === 'NOT_FOUND')
    return (
      <View style={st.center}>
        <Stack.Screen options={{ title: meta ? itemLabel(meta) : tr('Bài học') }} />
        <Ionicons name="document-outline" size={40} color={colors.greenMid} />
        <Text style={[ui.head, { textAlign: 'center' }]}>{meta?.title ?? tr('Không mở được bài này')}</Text>
        <Text style={[ui.text, { textAlign: 'center' }]}>{tr('Bài này đã được gỡ hoặc đang chờ duyệt lại.')}</Text>
        <Btn quiet text={tr('Về kho bài học')} onPress={() => router.replace('/learn')} />
      </View>
    );
  if (!data)
    return (
      <View style={st.center}>
        {error && !loading ? (
          <>
            <Text style={[ui.text, { textAlign: 'center' }]}>{error}</Text>
            <Btn text={tr('Thử lại')} onPress={reload} />
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.green} accessibilityLabel={tr('Đang tải')} />
        )}
      </View>
    );
  return <Reader key={id} item={data} first={Number(page) || 0} />;
}

function Reader({ item, first }: { item: FullItem; first: number }) {
  useLang();
  const { items, byId } = useAcademy();
  const { done, marks, toggleMark, readItem, setLastItem } = useProgress();
  const pages = item.body.pages ?? [];
  const [page, setPage] = useState(Math.min(first, Math.max(0, pages.length - 1)));
  const [answered, setAnswered] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const long = item.type === 'session' || item.type === 'expert';
  const last = page >= pages.length - 1;
  const isCase = !!item.body.case;
  const guide = item.body.guide;
  // Mỗi bài con có hình, lời diễn giải và video của riêng nó
  const own = page > 0 ? pages[page]?.guide : undefined;
  const saved = !!marks[item.id]?.on;

  useEffect(() => {
    if (long) setLastItem(item.id, page);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [long, item.id, page, setLastItem]);

  const drills = drillsFor(items, item.id);
  const workshop = item.type === 'session' ? byId.get(`W-${item.id}`) : undefined;
  const related = item.rel.filter((r) => !drills.some((d) => d.id === r) && r !== workshop?.id);
  const siblings = items.filter((i) => i.type === item.type && i.levels[0] === item.levels[0]);
  const following = siblings[siblings.findIndex((i) => i.id === item.id) + 1] as Item | undefined;

  const next = () => {
    readItem(item.id, page);
    if (!last) setPage(page + 1);
    else if (following?.locked) lockedItem(following);
    else if (following) router.replace({ pathname: '/study/[id]', params: { id: following.id } });
    else router.back();
  };
  // Mục ngắn không có nút Đã học, mở ra đọc là tính
  useEffect(() => {
    if (!long && !isCase) readItem(item.id, 0);
  }, [long, isCase, item.id, readItem]);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: itemLabel(item) }} />
      {pages.length > 1 && (
        <View style={st.tabs}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 10 }}>
            {pages.map((p, i) => {
              const on = i === page;
              return (
                <Pressable key={i} onPress={() => setPage(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.tab, on && { backgroundColor: '#fff' }]}>
                  {done[itemKey(item.id, i)] && <Ionicons name="checkmark-circle" size={15} color={on ? colors.green : '#E2BF6A'} />}
                  <Text style={[st.tabText, on && { color: colors.green }]}>{/BÀI ĐỌC/.test(p.raw ?? p.kicker) ? pageLabel(p) : p.kicker.length > 18 ? tr('Phần {0}', i + 1) : p.kicker.charAt(0) + p.kicker.slice(1).toLocaleLowerCase('vi')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
      <ScrollView ref={scroll} contentContainerStyle={st.page}>
        {page === 0 && long && !guide && <Image source={skillPhoto(item.skill)} style={st.photo} contentFit="cover" />}
        {item.source && <SourceNote id={item.id} version={item.v} source />}
        {page === 0 && <Text style={ui.big}>{item.title}</Text>}
        {page === 0 && long && !!item.summary && <Text style={ui.muted}>{item.summary}</Text>}
        {isCase && !answered && !!guide && <SceneBefore guide={guide} />}
        {isCase && <CaseCard id={item.id} situation={item.summary} q={item.body.case!.q} options={item.body.case!.options} onAnswer={setAnswered} />}
        {page === 0 && !!guide && (!isCase || answered) && <GuideView guide={guide} />}
        {!!own && <GuideView key={page} guide={own} />}
        {/* Lời giải chỉ hiện sau khi đã tự chọn */}
        {(!isCase || answered) && pages[page] && <PageView page={pages[page]} showTitle={pages.length > 1 && pages[page].title !== item.title} lesson={SKILL_LESSON[item.skill]} />}
        {(!isCase || answered) && page === 0 && !!guide && <GuideVideos videos={guide.videos} lesson={SKILL_LESSON[item.skill]} />}
        {!!own && <GuideVideos videos={own.videos} lesson={SKILL_LESSON[item.skill]} />}
        {(!isCase || answered) && last && (
          <>
            {!!workshop && (
              <View>
                <Section title={tr('Xưởng thực hành')} />
                <ItemRow item={workshop} />
              </View>
            )}
            {drills.length > 0 && (
              <View>
                <Section title={tr('Tập và đo kết quả')} />
                {drills.map((d) => (
                  <ItemRow key={d.id} item={d} />
                ))}
              </View>
            )}
            {related.length > 0 && (
              <View>
                <Section title={tr('Bài liên quan')} />
                {related.map((r) => (/^N-\d+$/.test(r) ? <LessonRow key={r} id={Number(r.slice(2))} /> : byId.get(r) && <ItemRow key={r} item={byId.get(r)!} />))}
              </View>
            )}
          </>
        )}
        {!item.source && <SourceNote id={item.id} version={item.v} />}
      </ScrollView>
      <Footer>
        <View style={{ flexDirection: 'row', gap: 10, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <Btn quiet icon={saved ? 'bookmark' : 'bookmark-outline'} text={saved ? tr('Đã lưu') : tr('Lưu')} onPress={() => toggleMark(item.id)} />
          <View style={{ flex: 1 }}>
            <Btn
              text={!last ? tr('Đã học, sang phần sau') : long ? tr('Hoàn thành') : following ? (item.type === 'case' ? tr('Tình huống sau') : tr('Mục sau')) : tr('Xong')}
              disabled={isCase && !answered && !done[itemKey(item.id, 0)]}
              onPress={next}
            />
          </View>
        </View>
      </Footer>
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 },
  tabs: { backgroundColor: colors.green },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, borderRadius: 22, paddingHorizontal: 14, backgroundColor: 'rgba(255,255,255,0.14)' },
  tabText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  page: { padding: 16, paddingBottom: 28, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  photo: { width: '100%', height: 160, borderRadius: 14, backgroundColor: colors.greenSoft },
});
