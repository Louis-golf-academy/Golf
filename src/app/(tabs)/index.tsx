import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips } from '../../components/Chips';
import { Leaderboard } from '../../components/Leaderboard';
import { NewsCard } from '../../components/NewsCard';
import { NewsVideoCard } from '../../components/NewsVideoCard';
import { TournamentCard } from '../../components/TournamentCard';
import { lessons, niceTitle } from '../../content';
import { byDate, domesticFirst, timeAgo, tournamentStatus, type NewsItem } from '../../content/live';
import { VIDEO_GROUPS, vietnameseFirst, type SavedVideo, type VideoGroup } from '../../content/live/videos';
import { alertsSupported } from '../../lib/alerts';
import { authEnabled } from '../../lib/auth';
import { eventDates, type TourKey } from '../../lib/golfStats';
import { useLive } from '../../lib/live';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';

type Tab = 'all' | 'video' | 'vn' | 'intl' | 'scores';
const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'video', label: 'Video' },
  { key: 'vn', label: 'Việt Nam' },
  { key: 'intl', label: 'Quốc tế' },
  { key: 'scores', label: 'Leaderboard' },
];
type VideoFilter = 'all' | 'saved' | VideoGroup;
type ScoreTab = TourKey | 'vga';
const SCORE_TABS: { key: ScoreTab; label: string }[] = [
  { key: 'pga', label: 'PGA Tour' },
  { key: 'eur', label: 'DP World Tour' },
  { key: 'lpga', label: 'LPGA' },
  { key: 'vga', label: 'VGA' },
];

/** Số tin nổi bật nằm trên bảng điểm và lịch giải */
const TOP_NEWS = 3;
/** Video dưới video nổi bật ở mục Tất cả */
const TOP_VIDEOS = 3;

type Entry = { type: 'news'; item: NewsItem } | { type: 'video'; item: SavedVideo };

export default function Home() {
  const insets = useSafeAreaInsets();
  const { news, videos, scores, tournaments, loading, failed, refresh } = useLive();
  const { last, saved } = useProgress();
  const [tab, setTab] = useState<Tab>('all');
  const [group, setGroup] = useState<VideoFilter>('all');
  const [tour, setTour] = useState<ScoreTab>('pga');
  const [pulling, setPulling] = useState(false);

  const articles = useMemo(() => (tab === 'vn' || tab === 'intl' ? news.items.filter((i) => i.region === tab) : domesticFirst(news.items)), [news, tab]);
  const clips = useMemo(() => {
    if (tab === 'vn' || tab === 'intl') return videos.items.filter((v) => v.region === tab);
    return vietnameseFirst(videos.items);
  }, [videos, tab]);
  const upcoming = useMemo(
    () => tournaments.tournaments.filter((t) => t.region === 'vn' && tournamentStatus(t) !== 'past').sort(byDate).slice(0, 6),
    [tournaments],
  );
  const filters = useMemo(
    () => [
      { key: 'all' as VideoFilter, label: 'Mới nhất' },
      { key: 'saved' as VideoFilter, label: 'Đã lưu' },
      ...VIDEO_GROUPS.filter((g) => videos.items.some((v) => v.groups.includes(g.key))),
    ],
    [videos],
  );
  const picked: SavedVideo[] = useMemo(() => {
    if (group === 'all') return clips;
    if (group === 'saved') return Object.values(saved).filter((v) => !!v).reverse();
    return clips.filter((v) => v.groups.includes(group));
  }, [clips, group, saved]);

  const lesson = lessons.find((l) => l.id === last?.lesson) ?? lessons[0];
  const summary = scores.tours.find((t) => t.key === tour);
  // Trang chủ hiện tour đang đấu, không có thì giải vừa xong gần nhất
  const headline = [...scores.tours]
    .filter((t) => t.current)
    .sort((a, b) => Number(b.current!.state === 'in') - Number(a.current!.state === 'in') || b.current!.end.localeCompare(a.current!.end))[0];

  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  const rest: Entry[] =
    tab === 'video'
      ? picked.slice(1).map((item) => ({ type: 'video', item }))
      : tab === 'scores'
        ? []
        : articles.slice(TOP_NEWS).map((item) => ({ type: 'news', item }));

  const vietnamSchedule = upcoming.length > 0 && (
    <>
      <Section title="Giải golf tại Việt Nam" more="Xem lịch đầy đủ" onMore={() => router.push('/tournaments')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {upcoming.map((t) => (
          <TournamentCard key={t.id} item={t} compact />
        ))}
      </ScrollView>
    </>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={[st.top, { paddingTop: insets.top + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={st.brand}>ALOUIS GOLF</Text>
          <Text style={st.heading}>Golf hôm nay</Text>
          <Text style={st.updated}>{failed ? 'Chưa kết nối được, đang xem bản đã lưu' : `Cập nhật ${timeAgo(news.generatedAt).toLowerCase()}`}</Text>
        </View>
        {authEnabled && (
          <Pressable onPress={() => router.push('/account')} style={st.refresh} accessibilityRole="button" accessibilityLabel="Tài khoản">
            <Ionicons name="person-outline" size={22} color="#fff" />
          </Pressable>
        )}
        {alertsSupported && (
          <Pressable onPress={() => router.push('/alerts')} style={st.refresh} accessibilityRole="button" accessibilityLabel="Cài đặt thông báo">
            <Ionicons name="notifications-outline" size={22} color="#fff" />
          </Pressable>
        )}
        <Pressable onPress={refresh} disabled={loading} style={st.refresh} accessibilityRole="button" accessibilityLabel="Tải bản tin mới">
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="refresh" size={22} color="#fff" />}
        </Pressable>
      </View>
      <View style={st.tabs}>
        <Chips options={TABS} value={tab} onChange={setTab} />
      </View>

      <FlatList
        // Đổi mục thì về đầu danh sách
        key={tab}
        data={rest}
        keyExtractor={(e) => `${e.type}-${e.item.id}`}
        contentContainerStyle={st.list}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.green} colors={[colors.green]} />}
        renderItem={({ item: e }) => (e.type === 'news' ? <NewsCard item={e.item} /> : <NewsVideoCard item={e.item} />)}
        ListHeaderComponent={
          <View>
            {tab === 'video' && (
              <>
                <Chips options={filters} value={group} onChange={setGroup} />
                {picked[0] ? (
                  <NewsVideoCard item={picked[0]} lead />
                ) : (
                  <Text style={st.empty}>{group === 'saved' ? 'Bấm biểu tượng dấu trang ở một video để lưu vào đây.' : loading ? 'Đang tải video…' : 'Chưa có video mới. Bạn quay lại sau nhé.'}</Text>
                )}
              </>
            )}

            {tab === 'scores' && (
              <>
                <Chips options={SCORE_TABS} value={tour} onChange={setTour} />
                {tour === 'vga' ? (
                  <>
                    <Text style={st.note}>VGA chưa có bảng điểm trực tuyến để kết nối vào app. Dưới đây là lịch giải trong nước, kết quả có trong tin Việt Nam.</Text>
                    {upcoming.map((t) => (
                      <TournamentCard key={t.id} item={t} />
                    ))}
                    <More label="Xem lịch đầy đủ" onPress={() => router.push('/tournaments')} />
                  </>
                ) : (
                  <>
                    {summary?.current ? (
                      <Leaderboard event={summary.current} tour={tour} limit={10} />
                    ) : (
                      <Text style={st.empty}>{loading ? 'Đang tải bảng điểm…' : 'Chưa có bảng điểm của tour này.'}</Text>
                    )}
                    <More label="Bảng điểm đầy đủ và thành tích theo mùa" onPress={() => router.push({ pathname: '/scores', params: { tour } })} />
                    {!!summary?.upcoming.length && <Section title="Sắp diễn ra" />}
                    {summary?.upcoming.map((c) => (
                      <View key={c.id} style={st.next}>
                        <Text style={st.nextDate}>{eventDates(c)}</Text>
                        <Text style={st.nextName}>{c.name}</Text>
                      </View>
                    ))}
                  </>
                )}
              </>
            )}

            {tab !== 'video' && tab !== 'scores' && (
              <>
                {clips[0] && (
                  <>
                    <Section title="Video nổi bật" first />
                    <NewsVideoCard item={clips[0]} lead />
                  </>
                )}
                {clips.length > 1 && (
                  <>
                    <Section
                      title="Video golf mới nhất"
                      more="Xem tất cả"
                      onMore={() => {
                        setGroup('all');
                        setTab('video');
                      }}
                    />
                    {clips.slice(1, 1 + TOP_VIDEOS).map((v) => (
                      <NewsVideoCard key={v.id} item={v} />
                    ))}
                  </>
                )}

                {tab === 'all' && headline && (
                  <>
                    <Section title={`Bảng điểm ${headline.name}`} more="Xem thêm" onMore={() => {
                      setTour(headline.key);
                      setTab('scores');
                    }} />
                    <Leaderboard event={headline.current!} tour={headline.key} limit={5} />
                  </>
                )}

                <Section title={tab === 'vn' ? 'Tin golf Việt Nam' : tab === 'intl' ? 'Tin golf quốc tế' : 'Tin nổi bật'} first={!clips.length} />
                {articles.slice(0, TOP_NEWS).map((n, i) => (
                  <NewsCard key={n.id} item={n} lead={i === 0} />
                ))}
                {articles.length === 0 && <Text style={st.empty}>Chưa có tin trong mục này.</Text>}

                {tab !== 'intl' && vietnamSchedule}

                {tab === 'all' && (
                  <Pressable
                    style={({ pressed }) => [st.learn, pressed && { opacity: 0.85 }]}
                    onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson.id), page: String(last?.page ?? 0) } })}
                  >
                    <Ionicons name="play-circle" size={28} color={colors.green} />
                    <Text style={st.learnText} numberOfLines={2}>
                      {last ? 'Học tiếp' : 'Bắt đầu học'}: Buổi {lesson.id} · {niceTitle(lesson.title)}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}
                {rest.length > 0 && <Section title="Tin khác" />}
              </>
            )}
          </View>
        }
      />
    </View>
  );
}

function Section({ title, more, onMore, first = false }: { title: ReactNode; more?: string; onMore?: () => void; first?: boolean }) {
  return (
    <View style={[st.sectionRow, first && { marginTop: 4 }]}>
      <Text style={st.section}>{title}</Text>
      {!!more && (
        <Pressable onPress={onMore} hitSlop={10} accessibilityRole="link">
          <Text style={st.more}>{more}</Text>
        </Pressable>
      )}
    </View>
  );
}

function More({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.learn, { marginTop: 4 }, pressed && { opacity: 0.85 }]} accessibilityRole="link">
      <Text style={st.learnText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.green, paddingHorizontal: 20, paddingBottom: 16 },
  brand: { color: colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  heading: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 2 },
  updated: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  refresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  tabs: { paddingHorizontal: 16, width: '100%', maxWidth: 860, alignSelf: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  learn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.greenSoft, borderRadius: radius, padding: 12, marginTop: 16, minHeight: 48 },
  learnText: { flex: 1, color: colors.green, fontWeight: '700', fontSize: 15 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18, marginBottom: 10 },
  section: { flexShrink: 1, fontSize: 18, fontWeight: '800', color: colors.ink },
  more: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  empty: { color: colors.muted, textAlign: 'center', padding: 24, lineHeight: 20 },
  next: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4, marginBottom: 8 },
  nextDate: { fontSize: 13, fontWeight: '800', color: colors.greenMid },
  nextName: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.ink },
});
