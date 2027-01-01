import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ComponentProps } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTrack } from '../../components/academy/LearnHome';
import { openStep, skillPhoto } from '../../components/academy/parts';
import { LocaleButton } from '../../components/LocaleButton';
import { NewsCard } from '../../components/NewsCard';
import { NewsVideoCard } from '../../components/NewsVideoCard';
import { Scoreboard } from '../../components/Scoreboard';
import { TodayCard } from '../../components/TodayCard';
import { IMAGES } from '../../components/sim/HoleMap';
import { parOf } from '../../components/sim/RoundSummary';
import { getLesson, lessons, niceTitle } from '../../content';
import { isLocalNews, remixNews, shortsFeed, videoFront } from '../../content/live';
import { lessonPhoto } from '../../content/photos';
import { recentHoles } from '../../lib/ability';
import { useAcademy } from '../../lib/academy';
import { itemLabel, nextSteps } from '../../lib/academyRules.ts';
import { alertsSupported } from '../../lib/alerts';
import { authEnabled } from '../../lib/auth';
import { hcpText, nextLesson, todayDrill } from '../../lib/coach';
import { useLive } from '../../lib/live';
import { usePrefs } from '../../lib/prefs';
import { trackLabel } from '../../lib/practiceRules.ts';
import { usePremium } from '../../lib/premium';
import { FREE_LESSONS } from '../../lib/premiumRules.ts';
import { useProgress } from '../../lib/progress';
import { useSocial } from '../../lib/social';
import { colors, radius } from '../../lib/theme';
import { LEVELS } from '../../sim/config.ts';
import { COURSES, holeOf } from '../../sim/holes.ts';
import { totalsOf } from '../../sim/round.ts';
import { useGame } from '../../sim/SimProvider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const TOP_VIDEOS = { picks: 3, latest: 3 };
const TOP_NEWS = 2;
const openNews = (show?: 'video' | 'scores') => router.push({ pathname: '/news', params: show ? { show } : {} });

export default function Today() {
  useLang();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const { refresh } = useLive();
  const { off, waiting, me } = useSocial();
  const [pulling, setPulling] = useState(false);
  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={[st.top, { paddingTop: insets.top + 12 }]}>
        <View style={st.inner}>
          <View style={st.bar}>
            <Text style={st.brand} numberOfLines={1}>ALOUIS GOLF</Text>
            <LocaleButton from="today" />
            {!off && <HeaderButton icon="people-outline" label={waiting ? tr('Bạn bè, {0} lời mời chờ trả lời', waiting) : tr('Bạn bè')} badge={waiting} onPress={() => router.push('/friends')} />}
            {alertsSupported && <HeaderButton icon="notifications-outline" label={tr('Cài đặt thông báo')} onPress={() => router.push('/alerts')} />}
            {authEnabled && <HeaderButton icon="person-outline" label={tr('Tài khoản')} onPress={() => router.push('/account')} />}
          </View>
          <Me />
        </View>
      </View>
      <ScrollView contentContainerStyle={st.page} refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.green} colors={[colors.green]} />}>
        {!off && !!me?.invites && (
          <Pressable onPress={() => router.push('/friends')} accessibilityRole="button" style={({ pressed }) => [st.duel, pressed && { opacity: 0.85 }]}>
            <Ionicons name="trophy" size={22} color="#8A6A1C" />
            <Text style={st.duelText}>{me.invites === 1 ? tr('Bạn golf đang thách đấu bạn') : tr('Có {0} lời thách đấu đang chờ', me.invites)}</Text>
            <Ionicons name="chevron-forward" size={20} color="#8A6A1C" />
          </Pressable>
        )}
        <Text style={st.section}>{tr('Kế hoạch hôm nay')}</Text>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 10 }}>
          <View style={{ flex: wide ? 1 : undefined }}>
            <TodayCard />
          </View>
          <View style={{ flex: wide ? 1.1 : undefined, flexDirection: 'row', gap: 10 }}>
            <LessonTile />
            <GameTile />
          </View>
        </View>
        <News />
      </ScrollView>
    </View>
  );
}

/** Trình độ, mục tiêu và Strategy IQ. Chưa có hồ sơ thì mời thiết lập */
function Me() {
  useLang();
  const { ready, profile } = useProgress();
  const { history } = useGame();
  const holes = recentHoles(history);
  if (!ready) return <View style={{ height: 96 }} />;
  if (!profile)
    return (
      <View style={{ gap: 10 }}>
        <Text style={st.heading}>{tr('Sẵn sàng cải thiện cuộc chơi?')}</Text>
        <Pressable onPress={() => router.push('/setup')} accessibilityRole="button" style={({ pressed }) => [st.invite, pressed && { opacity: 0.85 }]}>
          <Text style={st.inviteText}>{tr('Thiết lập hồ sơ golfer để có bài tập hợp với bạn')}</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.green} />
        </Pressable>
      </View>
    );
  const { handicap, goal } = profile;
  const left = handicap !== null && goal !== null ? Math.round((handicap - goal) * 10) / 10 : null;
  return (
    <Pressable onPress={() => router.push('/setup')} accessibilityRole="button" accessibilityHint={tr('Mở để sửa hồ sơ')} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <View style={st.stats}>
        <Stat label="Handicap" value={handicap === null ? null : hcpText(handicap)} note={profile.track === 'expert' ? trackLabel('expert') : LEVELS[profile.level].label} />
        <Stat label={tr('Mục tiêu')} value={goal === null ? null : hcpText(goal)} note={left === null ? tr('Đặt mục tiêu') : left > 0 ? tr('Còn {0} gậy', hcpText(left)) : tr('Đã tới mục tiêu')} />
        <Stat label="Strategy IQ" value={holes.length ? String(totalsOf(holes, parOf).iq) : null} note={holes.length ? tr('{0} hố gần nhất', holes.length) : tr('Chưa chơi hố nào')} gold />
      </View>
    </Pressable>
  );
}

function Stat({ label, value, note, gold = false }: { label: string; value: string | null; note: string; gold?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.statLabel}>{label}</Text>
      <Text style={[st.stat, gold && { color: '#E2BF6A' }]}>{value ?? '–'}</Text>
      <Text style={st.statNote}>{note}</Text>
    </View>
  );
}

function LessonTile() {
  useLang();
  const { last, lessonProgress, profile, scores, done, lastItem } = useProgress();
  const { locked } = usePremium();
  const next = nextLesson(last, lessonProgress, profile, todayDrill(profile, scores).drill, locked ? FREE_LESSONS : lessons.length);
  const lesson = getLesson(next.lesson) ?? lessons[0];
  const { items } = useAcademy();
  const { track } = useTrack();
  // Đã qua Newbie thì mở bài kế tiếp của cấp độ đang theo
  const step = track === 'newbie' ? undefined : nextSteps(items, track, done, {}, lastItem).find((s) => s.kind === 'study');
  const item = step && items.find((i) => i.id === step.id);
  if (step && item) return <Tile image={skillPhoto(item.skill)} title={step.key === 'reading' ? tr('Học tiếp') : tr('Bài học kế tiếp')} text={`${itemLabel(item)}: ${item.title}`} onPress={() => openStep(step)} />;
  return (
    <Tile
      image={lessonPhoto(lesson.id)}
      title={next.started ? tr('Học tiếp') : tr('Bắt đầu học')}
      text={tr('Buổi {0} · {1}', lesson.id, niceTitle(lesson.title))}
      onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson.id), page: String(next.page) } })}
    />
  );
}

/** Vào thẳng một hố: chơi tiếp hố lẻ hoặc vòng đang dở, không có thì hố chưa chơi đầu tiên */
function GameTile() {
  useLang();
  const { going, round, mode, history, openHole, openNine } = useGame();
  const { holeLocked } = usePremium();
  const single = mode === 'single' && round && !holeLocked(round.hole) && !round.done && round.shots.length > 0 ? round.hole : null;
  const played = new Set(Object.values(history).flatMap((r) => r.holes.map((h) => h.hole)));
  // Tài khoản Free chỉ được mời vào ba hố chơi thử
  const real = COURSES.flatMap((c) => c.holes).filter((h) => !holeLocked(h.id));
  const hole = single ? holeOf(single) : going ? holeOf(going.round.hole) : (real.find((h) => !played.has(h.id)) ?? real[0]);
  return (
    <Tile
      image={IMAGES[hole.id].mini}
      title={single || going ? tr('Chơi tiếp trên sân 2D') : tr('Thử thách 2D')}
      text={`${!single && going ? tr('Vòng 9 hố, ') : ''}${hole.name}, par ${hole.par}`}
      onPress={() => {
        if (!single && going) openNine();
        else openHole(hole.id);
        router.push('/simulation');
      }}
    />
  );
}

function Tile({ image, title, text, onPress }: { image: number; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.tile, pressed && { opacity: 0.85 }]}>
      <View style={st.tileImg}><Image source={image} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" /></View>
      <View style={{ padding: 12, gap: 2 }}>
        <Text style={st.tileTitle}>{title}</Text>
        <Text style={st.tileText} numberOfLines={3}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
}

/** Video và tin mới nhất; bản đầy đủ ở màn hình /news */
function News() {
  useLang();
  const { news, videos, results, scores, loading, failed, turn } = useLive();
  const { country } = usePrefs();
  const { featured, picks, latest } = useMemo(() => videoFront(videos, turn, TOP_VIDEOS, country), [videos, turn, country]);
  const shorts = useMemo(() => shortsFeed(videos.items, turn, country).slice(0, 10), [videos, turn, country]);
  const items = useMemo(() => remixNews(news.items, turn, (i) => isLocalNews(i, country)).slice(0, TOP_NEWS), [news, turn, country]);
  return (
    <View>
      <SectionLink title={tr('Golf hôm nay')} link={tr('Tất cả video và tin')} onPress={() => openNews()} />
      {failed && <Text style={st.muted}>{tr('Chưa kết nối được, đang xem bản đã lưu.')}</Text>}
      {featured ? <NewsVideoCard item={featured} variant="hero" featured /> : <Text style={[st.muted, { marginBottom: 10 }]}>{loading ? tr('Đang tải video…') : tr('Chưa tải được video. Kéo xuống để thử lại.')}</Text>}
      {picks.length > 0 && <Text style={st.section}>{tr('Tin tức và highlights')}</Text>}
      {picks.map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      {latest.length > 0 && <Text style={st.section}>{tr('Video mới nhất')}</Text>}
      {latest.map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      {shorts.length > 0 && (
        <>
          <SectionLink title={tr('Video ngắn')} link={tr('Xem thêm video')} onPress={() => openNews('video')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
            {shorts.map((v) => (
              <NewsVideoCard key={v.id} item={v} variant="short" />
            ))}
          </ScrollView>
        </>
      )}
      <SectionLink title={tr('Bảng điểm')} link={tr('Xem đầy đủ')} onPress={() => openNews('scores')} />
      <Scoreboard data={results} scores={scores} compact />
      <SectionLink title={tr('Tin tức')} link={tr('Xem thêm tin')} onPress={() => openNews()} />
      {items.map((n) => (
        <NewsCard key={n.id} item={n} />
      ))}
    </View>
  );
}

function SectionLink({ title, link, onPress }: { title: string; link: string; onPress: () => void }) {
  return (
    <View style={st.sectionRow}>
      <Text style={[st.section, { marginTop: 0, marginBottom: 0 }]}>{title}</Text>
      <Pressable onPress={onPress} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={st.more}>{link}</Text>
      </Pressable>
    </View>
  );
}

function HeaderButton({ icon, label, badge = 0, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; badge?: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.icon} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={22} color="#fff" />
      {badge > 0 && (
        <View style={st.badge}>
          <Text style={st.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

const st = StyleSheet.create({
  top: { backgroundColor: colors.green, paddingHorizontal: 16, paddingBottom: 16 },
  inner: { width: '100%', maxWidth: 828, alignSelf: 'center', gap: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  brand: { flex: 1, color: '#E2BF6A', fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  badge: { position: 'absolute', right: -3, top: -3, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: '#C62839', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 12, lineHeight: 16, fontWeight: '800' },
  duel: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, marginTop: 14, borderRadius: radius, backgroundColor: colors.warn, paddingHorizontal: 14, paddingVertical: 10 },
  duelText: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  heading: { color: '#fff', fontSize: 24, lineHeight: 31, fontWeight: '800' },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderRadius: radius, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10 },
  inviteText: { flex: 1, color: colors.green, fontSize: 15, lineHeight: 21, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 10 },
  statLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  stat: { color: '#fff', fontSize: 30, lineHeight: 38, fontWeight: '800' },
  statNote: { color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 18 },
  page: { paddingHorizontal: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  section: { fontSize: 19, fontWeight: '800', color: colors.ink, marginTop: 16, marginBottom: 10 },
  sectionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, marginTop: 14 },
  more: { color: colors.greenMid, fontWeight: '700', fontSize: 15 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  tileImg: { flexGrow: 1, minHeight: 110, overflow: 'hidden', backgroundColor: colors.greenSoft },
  tileTitle: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: colors.ink },
  tileText: { fontSize: 14, lineHeight: 19, color: colors.muted },
});
