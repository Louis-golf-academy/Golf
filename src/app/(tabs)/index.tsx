import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type FlatListInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips } from '../../components/Chips';
import { NewsCard } from '../../components/NewsCard';
import { NewsVideoCard } from '../../components/NewsVideoCard';
import { Scoreboard } from '../../components/Scoreboard';
import { TournamentCard } from '../../components/TournamentCard';
import { lessons, niceTitle } from '../../content';
import {
  VIDEO_GROUPS,
  byDate,
  domesticFirst,
  pickFeatured,
  savedVideos,
  timeAgo,
  tournamentStatus,
  type NewsItem,
  type NewsVideo,
  type Region,
  type SavedVideo,
  type VideoGroup,
} from '../../content/live';
import { alertsSupported } from '../../lib/alerts';
import { authEnabled } from '../../lib/auth';
import { useLive } from '../../lib/live';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';

type Filter = 'all' | 'video' | Region | 'scores';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'video', label: 'Video' },
  { key: 'vn', label: 'Việt Nam' },
  { key: 'intl', label: 'Quốc tế' },
  { key: 'scores', label: 'Bảng điểm' },
];

type GroupFilter = 'all' | 'saved' | VideoGroup;
const GROUP_FILTERS: { key: GroupFilter; label: string }[] = [{ key: 'all', label: 'Mới nhất' }, ...VIDEO_GROUPS, { key: 'saved', label: 'Đã lưu' }];

/** Số video dài và số tin nằm ở phần đầu trang, trước lịch giải */
const TOP_VIDEOS = 4;
const TOP_NEWS = 3;

/** Phần cuối trang trộn tin và video để cuộn tiếp vẫn có cái để xem: cứ 2 mục video thì 1 tin */
type Row = { key: string; video: SavedVideo } | { key: string; news: NewsItem };
function mix(videos: NewsVideo[], news: NewsItem[]): Row[] {
  const v = videos.map((video) => ({ key: video.id, video }));
  const n = news.map((item) => ({ key: item.id, news: item }));
  const out: Row[] = [];
  while (v.length || n.length) out.push(...v.splice(0, 2), ...n.splice(0, 1));
  return out;
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { news, tournaments, videos, results, scores, loading, failed, refresh } = useLive();
  const { last, saved } = useProgress();
  const [filter, setFilter] = useState<Filter>('all');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [pulling, setPulling] = useState(false);
  const list = useRef<FlatListInstance>(null);

  const region = filter === 'vn' || filter === 'intl' ? filter : null;
  const items = useMemo(() => (region ? news.items.filter((i) => i.region === region) : domesticFirst(news.items)), [news, region]);
  const clips = useMemo(() => (region ? videos.items.filter((v) => v.region === region) : videos.items), [videos, region]);
  const featured = useMemo(() => pickFeatured({ ...videos, items: clips }), [videos, clips]);
  const long = useMemo(() => clips.filter((v) => !v.short && v.id !== featured?.id), [clips, featured]);
  const shorts = useMemo(() => clips.filter((v) => v.short), [clips]);
  const upcoming = useMemo(
    () => tournaments.tournaments.filter((t) => t.region === 'vn' && tournamentStatus(t) !== 'past').sort(byDate).slice(0, 6),
    [tournaments],
  );
  const lesson = lessons.find((l) => l.id === last?.lesson) ?? lessons[0];

  const rows = useMemo<Row[]>(() => {
    if (filter === 'scores') return [];
    if (filter === 'video') {
      const chosen: SavedVideo[] =
        group === 'saved'
          ? savedVideos(saved, videos.items)
          : videos.items.filter((v) => (group === 'all' ? true : group === 'shorts' ? v.short : v.group === group));
      return chosen.map((video) => ({ key: video.id, video }));
    }
    return mix(long.slice(TOP_VIDEOS), items.slice(TOP_NEWS));
  }, [filter, group, videos, saved, long, items]);

  const choose = (f: Filter) => {
    setFilter(f);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  const feed = (
    <View>
      {featured && <NewsVideoCard item={featured} variant="hero" />}
      {long.length > 0 && <Text style={st.heading2}>Video mới nhất</Text>}
      {long.slice(0, TOP_VIDEOS).map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      {long.length > TOP_VIDEOS && !region && (
        <Pressable onPress={() => choose('video')} accessibilityRole="button" style={({ pressed }) => [st.all, pressed && { opacity: 0.85 }]}>
          <Text style={st.allText}>Xem tất cả video</Text>
        </Pressable>
      )}
      {shorts.length > 0 && (
        <>
          <Text style={st.heading2}>Video ngắn</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.rail} contentContainerStyle={st.railBody}>
            {shorts.map((v) => (
              <NewsVideoCard key={v.id} item={v} variant="short" />
            ))}
          </ScrollView>
        </>
      )}
      {!region && (
        <>
          <View style={st.sectionRow}>
            <Text style={st.section}>Bảng điểm</Text>
            <Pressable onPress={() => choose('scores')} hitSlop={10} accessibilityRole="button">
              <Text style={st.more}>Xem đầy đủ</Text>
            </Pressable>
          </View>
          <Scoreboard data={results} scores={scores} compact />
        </>
      )}
      {items.length > 0 && <Text style={st.heading2}>Tin tức</Text>}
      {items.slice(0, TOP_NEWS).map((n, i) => (
        <NewsCard key={n.id} item={n} lead={i === 0 && !featured} />
      ))}
      {items.length === 0 && clips.length === 0 && <Text style={st.empty}>Chưa có tin trong mục này.</Text>}
      {region !== 'intl' && upcoming.length > 0 && (
        <>
          <View style={st.sectionRow}>
            <Text style={st.section}>Giải golf tại Việt Nam</Text>
            <Pressable onPress={() => router.push('/tournaments')} hitSlop={10} accessibilityRole="link">
              <Text style={st.more}>Xem lịch đầy đủ</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.rail} contentContainerStyle={st.railBody}>
            {upcoming.map((t) => (
              <TournamentCard key={t.id} item={t} compact />
            ))}
          </ScrollView>
        </>
      )}
      <Pressable
        style={({ pressed }) => [st.learn, pressed && { opacity: 0.85 }]}
        onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson.id), page: String(last?.page ?? 0) } })}
      >
        <Ionicons name="golf" size={26} color={colors.green} />
        <Text style={st.learnText} numberOfLines={2}>
          {last ? 'Học tiếp' : 'Bắt đầu học'}: Buổi {lesson.id} · {niceTitle(lesson.title)}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
      {rows.length > 0 && <Text style={st.heading2}>Xem thêm</Text>}
    </View>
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
        <Pressable onPress={refresh} disabled={loading} style={st.refresh} accessibilityRole="button" accessibilityLabel="Tải tin mới">
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="refresh" size={22} color="#fff" />}
        </Pressable>
      </View>
      <View style={st.filters}>
        <Chips options={FILTERS} value={filter} onChange={choose} />
      </View>

      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.green} colors={[colors.green]} />}
        renderItem={({ item: r }) => ('video' in r ? <NewsVideoCard item={r.video} variant={filter === 'video' && !r.video.short ? 'hero' : 'row'} /> : <NewsCard item={r.news} />)}
        ListHeaderComponent={
          filter === 'video' ? (
            <Chips options={GROUP_FILTERS} value={group} onChange={setGroup} />
          ) : filter === 'scores' ? (
            <View>
              <Scoreboard data={results} scores={scores} />
              <Pressable onPress={() => router.push('/tournaments')} accessibilityRole="link" style={({ pressed }) => [st.all, pressed && { opacity: 0.85 }]}>
                <Text style={st.allText}>Xem lịch thi đấu</Text>
              </Pressable>
            </View>
          ) : (
            feed
          )
        }
        ListEmptyComponent={
          filter === 'video' ? <Text style={st.empty}>{group === 'saved' ? 'Bấm "Lưu" khi xem video để tìm lại ở đây.' : 'Chưa có video trong nhóm này.'}</Text> : undefined
        }
      />
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.green, paddingHorizontal: 20, paddingBottom: 16 },
  brand: { color: colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  heading: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 2 },
  updated: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  refresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  learn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.greenSoft, borderRadius: radius, padding: 12, marginTop: 16 },
  learnText: { flex: 1, color: colors.green, fontWeight: '700', fontSize: 15 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 10 },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink },
  more: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
  heading2: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 14, marginBottom: 10 },
  filters: { paddingHorizontal: 16 },
  rail: { marginHorizontal: -16 },
  railBody: { gap: 10, paddingHorizontal: 16 },
  all: { borderRadius: 999, backgroundColor: colors.greenSoft, paddingVertical: 12, alignItems: 'center', marginBottom: 6 },
  allText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
});
