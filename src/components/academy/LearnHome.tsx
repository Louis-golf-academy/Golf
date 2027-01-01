import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { videos } from '../../content';
import { useAcademy } from '../../lib/academy';
import { itemProgress, nextSteps } from '../../lib/academyRules.ts';
import { TRACKS, trackByHandicap, trackLabel, type Track } from '../../lib/practiceRules.ts';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';
import { Btn, Section, ui, type IconName } from '../social/ui';
import { ItemRow, SearchBox, StepRow } from './parts';
import { decimal, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Cấp độ đang theo: người dùng tự chọn trước, rồi tới handicap, rồi tới trình độ đã khai */
export function useTrack(): { track: Track; reason: string | null } {
  const { profile } = useProgress();
  if (profile?.track) return { track: profile.track, reason: null };
  const byHcp = trackByHandicap(profile?.handicap ?? null);
  if (byHcp) return { track: byHcp, reason: tr('Gợi ý theo handicap {0}{1}', decimal(profile!.handicap!), profile!.source === 'estimate' ? tr(' ước lượng') : '') };
  if (profile && profile.level !== 'beginner') return { track: profile.level, reason: tr('Gợi ý theo trình độ trong hồ sơ') };
  return { track: 'newbie', reason: profile ? null : tr('Bạn chưa có hồ sơ golfer nên app mở từ cấp đầu') };
}

/** Tab Học khi đã có giáo trình 5 cấp độ. `newbie` là 12 buổi có sẵn trong app */
export function LearnHome({ newbie }: { newbie: ReactNode }) {
  useLang();
  const insets = useSafeAreaInsets();
  const { items, sessions, catalog } = useAcademy();
  const { done, lastItem, watched, totalProgress } = useProgress();
  const { track, reason } = useTrack();
  const [chosen, setChosen] = useState<Track | null>(null);
  const level = chosen ?? track;
  // Đưa cấp độ đang theo vào tầm nhìn
  const row = useRef<ScrollViewInstance>(null);
  const steps = nextSteps(items, track, done, sessions, lastItem);
  const lessonsOf = (t: Track) => items.filter((i) => (i.type === 'session' || i.type === 'expert') && i.levels[0] === t);
  const list = lessonsOf(level);
  const tip = items.find((i) => i.id === catalog?.daily);
  const count = (type: string) => items.filter((i) => i.type === type).length;
  const go = (type: string) => router.push({ pathname: '/library', params: { type } });
  const tiles: { icon: IconName; title: string; note: string; show: boolean; onPress: () => void }[] = [
    { icon: 'build', title: tr('Sửa lỗi'), note: tr('{0} lỗi', count('diagnostic')), show: count('diagnostic') > 0, onPress: () => go('diagnostic') },
    { icon: 'bulb', title: 'Tips', note: tr('{0} mẹo', count('tip')), show: count('tip') > 0, onPress: () => go('tip') },
    { icon: 'git-branch', title: tr('Tình huống'), note: tr('{0} bài', count('case')), show: count('case') > 0, onPress: () => go('case') },
    { icon: 'library', title: tr('Chuyên luận'), note: tr('{0} bài', count('mechanism')), show: count('mechanism') > 0, onPress: () => go('mechanism') },
    { icon: 'play-circle', title: tr('Video học'), note: `${videos.filter((v) => watched[v.url]).length}/${videos.length}`, show: true, onPress: () => router.push('/videos') },
    { icon: 'reader', title: tr('Tra cứu'), note: tr('Từ điển'), show: true, onPress: () => router.push('/reference') },
  ];
  const doneOf = (t: Track) => {
    if (t === 'newbie') return tr('{0}% đã học', Math.round(totalProgress * 100));
    const all = lessonsOf(t);
    return all.length ? `${all.filter((i) => itemProgress(i, done) === 1).length}/${all.length} ${t === 'expert' ? tr('chuyên đề') : tr('buổi')}` : tr('Đang duyệt nội dung');
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[st.hero, { paddingTop: insets.top + 18 }]}>
        <View style={st.inner}>
          <Text style={st.kicker}>{tr('LỘ TRÌNH CỦA BẠN')}</Text>
          <Text style={st.big}>{trackLabel(track)}</Text>
          <Text style={st.sub}>{reason ?? TRACKS.find((t) => t.key === track)!.sub}</Text>
          <Pressable onPress={() => router.push('/setup')} accessibilityRole="button" style={st.change}>
            <Text style={st.changeText}>{tr('Đổi cấp độ hoặc hồ sơ')}</Text>
            <Ionicons name="chevron-forward" size={16} color="#fff" />
          </Pressable>
        </View>
      </View>
      <View style={st.body}>
        <SearchBox value="" placeholder={tr('Tìm bài học, lỗi, tip…')} onPress={() => router.push('/library')} />
        {steps.length > 0 && track !== 'newbie' && (
          <View style={[ui.card, { gap: 2 }]}>
            <Text style={ui.head}>{tr('Nên làm tiếp')}</Text>
            {steps.map((s) => (
              <StepRow key={s.key} step={s} />
            ))}
          </View>
        )}
        {tip && (
          <View>
            <Section title={tr('Mẹo hôm nay')} />
            <ItemRow item={tip} />
          </View>
        )}
        <View style={st.tiles}>
          {tiles
            .filter((t) => t.show)
            .map((t) => (
              <Pressable key={t.title} onPress={t.onPress} accessibilityRole="button" style={({ pressed }) => [st.tile, pressed && { opacity: 0.8 }]}>
                <Ionicons name={t.icon} size={24} color={colors.green} />
                <Text style={[ui.strong, { textAlign: 'center' }]}>{t.title}</Text>
                <Text style={ui.muted}>{t.note}</Text>
              </Pressable>
            ))}
        </View>
        <Section title={tr('Năm cấp độ')} />
        <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {TRACKS.map((t) => {
            const on = t.key === level;
            return (
              <Pressable key={t.key} onPress={() => setChosen(t.key)} onLayout={(e) => t.key === track && row.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 60), animated: false })} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.level, on && st.levelOn]}>
                <Text style={[ui.strong, on && { color: '#fff' }]}>{t.label}</Text>
                <Text style={[ui.muted, on && { color: '#D7EBDD' }]}>{doneOf(t.key)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={ui.muted}>
          {TRACKS.find((t) => t.key === level)!.sub}.{level === 'newbie' || list.some((i) => i.locked) ? '' : tr(' Bạn mở được mọi cấp độ, không phải học hết cấp trước.')}
        </Text>
      </View>
      {level === 'newbie' ? (
        newbie
      ) : (
        <View style={st.body}>
          <View>
            {list.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </View>
          {list.length === 0 && <Text style={ui.text}>{tr('Nội dung cấp độ này đang được HLV duyệt. Hãy quay lại sau.')}</Text>}
        </View>
      )}
      {catalog?.admin && (
        <View style={[st.body, { paddingTop: 16 }]}>
          <Btn quiet icon="shield-checkmark-outline" text={tr('Duyệt giáo trình')} onPress={() => router.push('/admin-content')} />
        </View>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.green, paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center' },
  kicker: { color: '#E2BF6A', fontSize: 13, fontWeight: '800' },
  big: { color: '#fff', fontSize: 30, lineHeight: 38, fontWeight: '800' },
  sub: { color: '#D7EBDD', fontSize: 15, lineHeight: 22 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  changeText: { color: '#fff', fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  body: { paddingHorizontal: 16, paddingTop: 14, gap: 12, width: '100%', maxWidth: 860, alignSelf: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: 98, alignItems: 'center', gap: 2, minHeight: 92, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 6, paddingVertical: 12 },
  level: { minWidth: 118, minHeight: 64, justifyContent: 'center', borderRadius: radius, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 8 },
  levelOn: { backgroundColor: colors.green, borderColor: colors.green },
});
