import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, AppState, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NewsVideoCard } from '../../components/NewsVideoCard';
import { YouTubePlayer } from '../../components/YouTubePlayer';
import { getLesson, niceTitle, videos as lessonVideos } from '../../content';
import { foreignLabel, groupLabel, isLocalVideo, lessonFor, shortsFeed, timeAgo, upNext, watchUrl, type NewsVideo, type SavedVideo } from '../../content/live';
import { youtubeId } from '../../content/videoThumbs';
import { authEnabled, useAuth } from '../../lib/auth';
import { useLive } from '../../lib/live';
import { openLink } from '../../lib/openLink';
import { usePrefs } from '../../lib/prefs';
import { usePremium } from '../../lib/premium';
import { useProgress } from '../../lib/progress';
import { isSwipe, swipeStep } from '../../lib/swipeRules.ts';
import { shareText, shareVideo } from '../../lib/share';
import { track } from '../../lib/track';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const NEXT = 10;

export default function Watch() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { videos, loading } = useLive();
  const { saved } = useProgress();
  // Mở từ link chia sẻ thì chưa có trang nào phía trước
  useEffect(() => {
    if (!router.canGoBack()) track('share_open', { entity_id: id, from: 'link' }, id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const known = videos.items.find((v) => v.id === id) ?? saved[id];
  // Link cũ vẫn xem được khi video đã rời bản tin; video của bài học cũng chia sẻ bằng trang này
  const study = known ? undefined : lessonVideos.find((v) => youtubeId(v.url) === id);
  const video: SavedVideo | null = known ?? ((!loading || study) && /^[\w-]{11}$/.test(id) ? { id, title: study?.title ?? tr('Video golf'), channel: '', lang: 'vi', region: 'intl', publishedAt: '' } : null);
  if (video?.short) return <Shorts first={video} />;
  if (video) return <Player key={video.id} video={video} />;
  return (
    <View style={st.missing}>
      {loading ? (
        <ActivityIndicator color={colors.green} />
      ) : (
        <>
          <Text style={st.missingText}>{tr('Video này không còn trong bản tin.')}</Text>
          <Action icon="logo-youtube" label={tr('Mở trên YouTube')} onPress={() => openLink(watchUrl(id))} />
        </>
      )}
    </View>
  );
}

/** Rời màn hình hoặc đưa app điện thoại xuống nền thì gỡ trình phát, để không còn tiếng chạy phía sau */
function usePlaying() {
  const [front, setFront] = useState(true);
  const [awake, setAwake] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFront(true);
      return () => setFront(false);
    }, []),
  );
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => setAwake(s !== 'background'));
    return () => sub.remove();
  }, []);
  return front && awake;
}

type Rail = { at: number; total: number; step: (by: -1 | 1) => void; next: NewsVideo[]; open: (id: string) => void };

/** Video ngắn: vuốt ngang ở phần tiêu đề hoặc bấm Trước, Sau. Danh sách giữ nguyên thứ tự từ lúc mở */
function Shorts({ first }: { first: SavedVideo }) {
  const { videos, turn } = useLive();
  const { country } = usePrefs();
  const fresh = (have: SavedVideo[]) => shortsFeed(videos.items, turn, country).filter((v) => !have.some((x) => x.id === v.id));
  const [{ list, at }, setRail] = useState<{ list: SavedVideo[]; at: number }>(() => {
    const all = fresh([]) as SavedVideo[];
    const here = all.findIndex((v) => v.id === first.id);
    return here < 0 ? { list: [first, ...all], at: 0 } : { list: all, at: here };
  });
  const video = list[at];
  // Địa chỉ trang đi theo video đang xem, nên tải lại trang hay chép link đều đúng video
  useEffect(() => {
    if (video.id !== first.id) router.setParams({ id: video.id });
  }, [video.id, first.id]);
  const rail: Rail = {
    at,
    total: list.length,
    // Mỗi lần vuốt đi đúng một video; gần hết thì nối thêm video vừa có trong bản tin
    step: (by) =>
      setRail((r) => {
        const more = r.at + by >= r.list.length - 3 ? fresh(r.list) : [];
        const all = more.length ? [...r.list, ...more] : r.list;
        return { list: all, at: Math.min(all.length - 1, Math.max(0, r.at + by)) };
      }),
    next: list.slice(at + 1, at + 1 + NEXT) as NewsVideo[],
    open: (id) => setRail((r) => ({ ...r, at: Math.max(0, r.list.findIndex((v) => v.id === id)) })),
  };
  return <Player key={video.id} video={video} rail={rail} />;
}

function Player({ video, rail }: { video: SavedVideo; rail?: Rail }) {
  useLang();
  const playing = usePlaying();
  const { user } = useAuth();
  const [tries, setTries] = useState(0);
  const step = rail?.step;
  const pan = useMemo(() => {
    // Lúc nhận cử chỉ, PanResponder tính lại từ 0: cộng phần đã kéo trước đó để vuốt thật nhanh cũng được tính
    const before = { x: 0, y: 0 };
    return PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => {
          before.x = g.dx;
          before.y = g.dy;
          return isSwipe(g.dx, g.dy);
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          const by = swipeStep(before.x + g.dx, before.y + g.dy, g.vx);
          if (by) step?.(by);
        },
      });
  }, [step]);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { videos } = useLive();
  const { ready, watched, saved, markWatched, toggleSaved } = useProgress();
  const [copied, setCopied] = useState(false);
  const [linked, setLinked] = useState(false);
  const [seenBefore] = useState(watched);
  const key = watchUrl(video.id);
  const kept = !!saved[video.id];
  const seen = !!watched[key];

  // Đợi tiến độ nạp xong, nếu không bản lưu trên máy sẽ ghi đè dấu "đã xem"
  useEffect(() => {
    if (ready) markWatched(key);
  }, [ready, key, markWatched]);
  const { country } = usePrefs();
  const sent = { entity_id: video.id, category: video.group, local_global: isLocalVideo(video, country) ? 'local' : 'global' };
  useEffect(() => {
    track('video_play_attempt', sent, video.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id]);
  const openSource = () => {
    track('video_source_opened', sent);
    openLink(key);
  };

  // Giữ nguyên thứ tự trong lúc xem, dù video hiện tại vừa được đánh dấu
  const later = useMemo(() => upNext(videos.items, video, seenBefore).slice(0, NEXT), [videos, video, seenBefore]);
  const next = rail?.next ?? later;
  const { openLesson } = usePremium();
  const lessonId = lessonFor(video.title);
  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const playerHeight = video.short ? Math.min((width * 16) / 9, height * (rail ? 0.56 : 0.68)) : Math.min((width * 9) / 16, height * 0.6);

  const onShare = async () => setCopied(await shareVideo({ id: video.id, title: video.title, from: 'watch' }));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: playerHeight, backgroundColor: '#000' }}>
        {playing && <YouTubePlayer key={tries} id={video.id} title={video.title} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom }}>
        <View {...(rail ? pan.panHandlers : {})} style={rail && st.swipe}>
        {!!video.group && <Text style={st.group}>{groupLabel(video.group)}</Text>}
        <Text style={[st.title, rail && st.titleShort]} numberOfLines={rail ? 2 : undefined}>{video.title}</Text>
        <Text style={st.meta} numberOfLines={rail ? 1 : undefined}>{[video.channel, timeAgo(video.publishedAt), foreignLabel(video.lang)].filter(Boolean).join(' · ')}</Text>
        {rail && <Text style={st.hint}>{tr('Vuốt ngang ở đây để đổi video')}</Text>}
        {rail && (
          <View style={st.rail}>
            <Step icon="arrow-back" label={tr('Trước')} off={rail.at === 0} onPress={() => rail.step(-1)} />
            <Text style={st.place} accessibilityLiveRegion="polite">{rail.at === 0 && rail.total > 1 ? tr('Video đầu, {0}/{1}', 1, rail.total) : rail.at === rail.total - 1 ? tr('Video cuối, {0}/{1}', rail.total, rail.total) : `${rail.at + 1}/${rail.total}`}</Text>
            <Step after icon="arrow-forward" label={tr('Sau')} off={rail.at === rail.total - 1} onPress={() => rail.step(1)} />
          </View>
        )}
        </View>
        <View style={st.actions}>
          <Action icon={kept ? 'bookmark' : 'bookmark-outline'} label={kept ? tr('Đã lưu') : tr('Lưu')} onPress={() => toggleSaved(video)} />
          <Action icon="share-social-outline" label={copied ? tr('Đã chép link') : tr('Chia sẻ')} onPress={onShare} />
          <Action icon="link-outline" label={linked ? tr('Đã chép link') : tr('Link YouTube gốc')} onPress={async () => setLinked(await shareText(key))} />
          <Action icon="logo-youtube" label={tr('Mở trên YouTube')} onPress={openSource} />
          <Action icon="refresh" label={tr('Tải lại video')} onPress={() => setTries(tries + 1)} />
          <Action icon={seen ? 'checkmark-circle' : 'ellipse-outline'} label={seen ? tr('Đã xem') : tr('Chưa xem')} onPress={() => markWatched(key, !seen)} />
        </View>
        {lesson && (
          <Pressable
            accessibilityRole="button"
            onPress={() => openLesson(lesson.id)}
            style={({ pressed }) => [st.lesson, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="golf" size={24} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={st.lessonTitle}>{tr('Tập cú đánh này')}</Text>
              <Text style={st.lessonMeta}>{tr('Buổi {0} · {1}', lesson.id, niceTitle(lesson.title))}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </Pressable>
        )}
        {authEnabled && !user && (
          <View style={st.guest}>
            <Text style={st.guestTitle}>{tr('Học và tập golf cùng ALOUIS GOLF')}</Text>
            <Text style={st.guestText}>{tr('Tài khoản miễn phí có 3 buổi Newbie, bài mẫu ở mỗi cấp độ và 3 hố chơi thử.')}</Text>
            <Pressable onPress={() => router.push('/sign-in')} accessibilityRole="button" style={({ pressed }) => [st.guestButton, pressed && { opacity: 0.85 }]}>
              <Text style={st.actionText}>{tr('Đăng nhập hoặc tạo tài khoản')}</Text>
            </Pressable>
          </View>
        )}
        {next.length > 0 && <Text style={st.section}>{tr('Xem tiếp')}</Text>}
        {next.map((v) => (
          <NewsVideoCard key={v.id} item={v} replace onOpen={rail && (() => rail.open(v.id))} />
        ))}
      </ScrollView>
    </View>
  );
}

function Step({ icon, label, off, after = false, onPress }: { after?: boolean; icon: ComponentProps<typeof Ionicons>['name']; label: string; off: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: off }} style={({ pressed }) => [st.step, after && { flexDirection: 'row-reverse' }, off && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color="#fff" />
      <Text style={st.stepText}>{label}</Text>
    </Pressable>
  );
}

function Action({ icon, label, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.action, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={18} color={colors.green} />
      <Text style={st.actionText}>{label}</Text>
    </Pressable>
  );
}

// Trình duyệt tự cuộn dọc trong vùng này, còn kéo ngang thì để app nhận
const onlyVertical = Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as object) : null;
const st = StyleSheet.create({
  swipe: { marginHorizontal: -16, marginTop: -16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line, ...onlyVertical },
  // Cao cố định để vùng vuốt và hai nút không xê dịch khi đổi video
  titleShort: { height: 54 },
  hint: { fontSize: 13, color: colors.muted, marginTop: 8 },
  rail: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  place: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.ink },
  step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 96, minHeight: 48, borderRadius: 24, backgroundColor: colors.green, paddingHorizontal: 16 },
  stepText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  guest: { backgroundColor: colors.green, borderRadius: radius, padding: 16, marginTop: 16, gap: 8 },
  guestTitle: { color: '#fff', fontSize: 17, fontWeight: '800' },
  guestText: { color: '#D7EBDD', fontSize: 15, lineHeight: 21 },
  guestButton: { alignSelf: 'flex-start', minHeight: 44, borderRadius: 22, justifyContent: 'center', backgroundColor: '#fff', paddingHorizontal: 18 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  missingText: { color: colors.muted, fontSize: 15 },
  group: { fontSize: 13, fontWeight: '700', color: colors.greenMid },
  title: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.ink, marginTop: 2 },
  meta: { fontSize: 13, color: colors.muted, marginTop: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.greenSoft, borderRadius: 999, paddingHorizontal: 14, minHeight: 44 },
  actionText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.green, borderRadius: radius, padding: 14, marginTop: 14 },
  lessonTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  lessonMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 22, marginBottom: 10 },
});
