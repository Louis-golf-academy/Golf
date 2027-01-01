import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type FlatListInstance } from 'react-native';
import { Chips } from '../components/Chips';
import { NewsCard } from '../components/NewsCard';
import { NewsVideoCard } from '../components/NewsVideoCard';
import { Scoreboard } from '../components/Scoreboard';
import { TournamentCard } from '../components/TournamentCard';
import {
  VIDEO_GROUPS,
  byDate,
  inGroup,
  isLocalNews,
  isLocalVideo,
  remixNews,
  remixVideos,
  savedVideos,
  shortsFeed,
  timeAgo,
  tournamentStatus,
  videoFront,
  type NewsItem,
  type NewsVideo,
  type SavedVideo,
  type VideoGroup,
} from '../content/live';
import { useLive } from '../lib/live';
import { usePrefs } from '../lib/prefs';
import { useProgress } from '../lib/progress';
import { track } from '../lib/track';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Filter = 'all' | 'video' | 'local' | 'intl' | 'scores';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', get label() { return tr('Tất cả'); } },
  { key: 'video', label: 'Video' },
  { key: 'local', get label() { return tr('Trong nước'); } },
  { key: 'intl', get label() { return tr('Quốc tế'); } },
  { key: 'scores', get label() { return tr('Bảng điểm'); } },
];

type GroupFilter = 'all' | 'saved' | VideoGroup;
const GROUP_FILTERS: { key: GroupFilter; label: string }[] = [{ key: 'all', get label() { return tr('Mới nhất'); } }, ...VIDEO_GROUPS, { key: 'saved', get label() { return tr('Đã lưu'); } }];

/** Số video dài và số tin nằm ở phần đầu trang, trước lịch giải */
const TOP_VIDEOS = { picks: 4, latest: 4 };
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

export default function News() {
  useLang();
  const { show } = useLocalSearchParams<{ show?: string }>();
  const { news, tournaments, videos, results, scores, loading, failed, turn, refresh } = useLive();
  const { saved } = useProgress();
  const [filter, setFilter] = useState<Filter>(() => FILTERS.find((f) => f.key === show)?.key ?? 'all');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [pulling, setPulling] = useState(false);
  const list = useRef<FlatListInstance>(null);

  const { country } = usePrefs();
  const region = filter === 'local' || filter === 'intl' ? filter : null;
  const items = useMemo(() => remixNews(region ? news.items.filter((i) => isLocalNews(i, country) === (region === 'local')) : news.items, turn, (i) => isLocalNews(i, country)), [news, region, turn, country]);
  const clips = useMemo(() => (region ? videos.items.filter((v) => isLocalVideo(v, country) === (region === 'local')) : videos.items), [videos, region, country]);
  const { featured, picks, latest, more, short } = useMemo(() => videoFront({ ...videos, items: clips }, turn, TOP_VIDEOS, region ? undefined : country), [videos, clips, turn, region, country]);
  useEffect(() => {
    if (short && videos.items.length) track('feed_local_supply_shortage', { count: short }, country);
  }, [short, videos, country]);
  const shorts = useMemo(() => (region ? remixVideos(clips.filter((v) => v.short), turn) : shortsFeed(clips, turn, country)), [clips, turn, region, country]);
  const upcoming = useMemo(
    () => tournaments.tournaments.filter((t) => t.region === 'vn' && tournamentStatus(t) !== 'past').sort(byDate).slice(0, 6),
    [tournaments],
  );

  const rows = useMemo<Row[]>(() => {
    if (filter === 'scores') return [];
    if (filter === 'video') {
      const inside = videos.items.filter((v) => group === 'all' || group === 'saved' || inGroup(v, group));
      const chosen: SavedVideo[] =
        group === 'saved' ? savedVideos(saved, videos.items) : group === 'news' || group === 'highlights' ? remixVideos(inside, turn) : inside;
      return chosen.map((video) => ({ key: video.id, video }));
    }
    return mix(more, items.slice(TOP_NEWS));
  }, [filter, group, videos, saved, more, items, turn]);

  const toTop = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  const choose = (f: Filter) => {
    setFilter(f);
    toTop();
  };
  const onRefresh = async () => {
    await refresh();
    toTop();
  };
  const onPull = async () => {
    setPulling(true);
    await refresh();
    setPulling(false);
  };

  const feed = (
    <View>
      {featured && <NewsVideoCard item={featured} variant="hero" featured />}
      {picks.length > 0 && <Text style={st.heading2}>{tr('Tin tức và highlights')}</Text>}
      {picks.map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      {latest.length > 0 && <Text style={st.heading2}>{tr('Video mới nhất')}</Text>}
      {latest.map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      {more.length > 0 && !region && (
        <Pressable onPress={() => choose('video')} accessibilityRole="button" style={({ pressed }) => [st.all, pressed && { opacity: 0.85 }]}>
          <Text style={st.allText}>{tr('Xem tất cả video')}</Text>
        </Pressable>
      )}
      {shorts.length > 0 && (
        <>
          <Text style={st.heading2}>{tr('Video ngắn')}</Text>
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
            <Text style={st.section}>{tr('Bảng điểm')}</Text>
            <Pressable onPress={() => choose('scores')} hitSlop={10} accessibilityRole="button">
              <Text style={st.more}>{tr('Xem đầy đủ')}</Text>
            </Pressable>
          </View>
          <Scoreboard data={results} scores={scores} compact />
        </>
      )}
      {items.length > 0 && <Text style={st.heading2}>{tr('Tin tức')}</Text>}
      {items.slice(0, TOP_NEWS).map((n, i) => (
        <NewsCard key={n.id} item={n} lead={i === 0 && !featured} />
      ))}
      {items.length === 0 && clips.length === 0 && <Text style={st.empty}>{tr('Chưa có tin trong mục này.')}</Text>}
      {country === 'VN' && region !== 'intl' && upcoming.length > 0 && (
        <>
          <View style={st.sectionRow}>
            <Text style={st.section}>{tr('Giải golf tại Việt Nam')}</Text>
            <Pressable onPress={() => router.push('/tournaments')} hitSlop={10} accessibilityRole="link">
              <Text style={st.more}>{tr('Xem lịch đầy đủ')}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.rail} contentContainerStyle={st.railBody}>
            {upcoming.map((t) => (
              <TournamentCard key={t.id} item={t} compact />
            ))}
          </ScrollView>
        </>
      )}
      {rows.length > 0 && <Text style={st.heading2}>{tr('Xem thêm')}</Text>}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: tr('Golf hôm nay'),
          headerRight: () => (
            <Pressable onPress={onRefresh} disabled={loading} style={st.refresh} accessibilityRole="button" accessibilityLabel={tr('Tải tin mới')}>
              {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="refresh" size={22} color="#fff" />}
            </Pressable>
          ),
        }}
      />
      <View style={st.filters}>
        <Text style={st.updated}>{failed ? tr('Chưa kết nối được, đang xem bản đã lưu') : tr('Cập nhật {0}', timeAgo(news.generatedAt).toLowerCase())}</Text>
        <Chips options={FILTERS} value={filter} onChange={choose} />
      </View>

      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.green} colors={[colors.green]} />}
        renderItem={({ item: r }) => ('video' in r ? <NewsVideoCard item={r.video} variant={filter === 'video' && !r.video.short ? 'hero' : 'row'} /> : <NewsCard item={r.news} />)}
        ListHeaderComponent={
          filter === 'video' ? (
            <Chips options={GROUP_FILTERS} value={group} onChange={setGroup} />
          ) : filter === 'scores' ? (
            <View>
              <Scoreboard data={results} scores={scores} />
              <Pressable onPress={() => router.push('/tournaments')} accessibilityRole="link" style={({ pressed }) => [st.all, pressed && { opacity: 0.85 }]}>
                <Text style={st.allText}>{tr('Xem lịch thi đấu')}</Text>
              </Pressable>
            </View>
          ) : (
            feed
          )
        }
        ListEmptyComponent={
          filter === 'video' ? <Text style={st.empty}>{group === 'saved' ? tr('Bấm "Lưu" khi xem video để tìm lại ở đây.') : tr('Chưa có video trong nhóm này.')}</Text> : undefined
        }
      />
    </View>
  );
}

const st = StyleSheet.create({
  refresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 10 },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink },
  more: { color: colors.greenMid, fontWeight: '700', fontSize: 14 },
  heading2: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 14, marginBottom: 10 },
  updated: { color: colors.muted, fontSize: 13, marginTop: 10 },
  filters: { paddingHorizontal: 16, width: '100%', maxWidth: 860, alignSelf: 'center' },
  rail: { marginHorizontal: -16 },
  railBody: { gap: 10, paddingHorizontal: 16 },
  all: { borderRadius: 999, backgroundColor: colors.greenSoft, paddingVertical: 12, alignItems: 'center', marginBottom: 6 },
  allText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
});
