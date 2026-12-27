import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NewsVideoCard } from '../../components/NewsVideoCard';
import { YouTubePlayer } from '../../components/YouTubePlayer';
import { getLesson, niceTitle } from '../../content';
import { groupLabel, lessonFor, timeAgo, upNext, videoKey, watchUrl, type NewsVideo } from '../../content/live';
import { useLive } from '../../lib/live';
import { openLink } from '../../lib/openLink';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';

const NEXT = 10;

/** Trả về true nếu chỉ chép được link (trình duyệt không có bảng chia sẻ) */
async function share(video: NewsVideo) {
  const url = watchUrl(video.id);
  if (Platform.OS === 'web' && !navigator.share) {
    await navigator.clipboard.writeText(url);
    return true;
  }
  // iOS nhận url riêng; Android chỉ đọc message
  await Share.share(Platform.OS === 'android' ? { message: `${video.title}\n${url}` } : { title: video.title, message: video.title, url });
  return false;
}

export default function Watch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { videos, loading } = useLive();
  const video = videos.items.find((v) => v.id === id);
  if (video) return <Player key={video.id} video={video} />;
  return (
    <View style={st.missing}>
      {loading ? (
        <ActivityIndicator color={colors.green} />
      ) : (
        <>
          <Text style={st.missingText}>Video này không còn trong bản tin.</Text>
          <Action icon="logo-youtube" label="Mở trên YouTube" onPress={() => openLink(watchUrl(id))} />
        </>
      )}
    </View>
  );
}

function Player({ video }: { video: NewsVideo }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { videos } = useLive();
  const { ready, watched, saved, markWatched, toggleSaved } = useProgress();
  const [copied, setCopied] = useState(false);
  const [seenBefore] = useState(watched);
  const key = videoKey(video.id);

  // Đợi tiến độ nạp xong, nếu không bản lưu trên máy sẽ ghi đè dấu "đã xem"
  useEffect(() => {
    if (ready) markWatched(key);
  }, [ready, key, markWatched]);

  // Giữ nguyên thứ tự trong lúc xem, dù video hiện tại vừa được đánh dấu
  const next = useMemo(() => upNext(videos.items, video, seenBefore).slice(0, NEXT), [videos, video, seenBefore]);
  const lessonId = lessonFor(video.title);
  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const playerHeight = video.short ? Math.min((width * 16) / 9, height * 0.68) : Math.min((width * 9) / 16, height * 0.6);

  const onShare = () =>
    share(video)
      .then(setCopied)
      // Người dùng đóng bảng chia sẻ cũng rơi vào đây
      .catch(() => {});

  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: playerHeight, backgroundColor: '#000' }}>
        <YouTubePlayer id={video.id} title={video.title} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom }}>
        <Text style={st.group}>{groupLabel(video.group)}</Text>
        <Text style={st.title}>{video.title}</Text>
        <Text style={st.meta}>{[video.channel, timeAgo(video.publishedAt), video.lang === 'en' && 'Tiếng Anh'].filter(Boolean).join(' · ')}</Text>
        <View style={st.actions}>
          <Action icon={saved[key] ? 'bookmark' : 'bookmark-outline'} label={saved[key] ? 'Đã lưu' : 'Lưu'} onPress={() => toggleSaved(key)} />
          <Action icon="share-social-outline" label={copied ? 'Đã chép link' : 'Chia sẻ'} onPress={onShare} />
          <Action icon="logo-youtube" label="YouTube" onPress={() => openLink(watchUrl(video.id))} />
        </View>
        {lesson && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(lesson.id) } })}
            style={({ pressed }) => [st.lesson, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="golf" size={24} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={st.lessonTitle}>Tập cú đánh này</Text>
              <Text style={st.lessonMeta}>
                Buổi {lesson.id} · {niceTitle(lesson.title)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </Pressable>
        )}
        {next.length > 0 && <Text style={st.section}>Xem tiếp</Text>}
        {next.map((v) => (
          <NewsVideoCard key={v.id} item={v} replace />
        ))}
      </ScrollView>
    </View>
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

const st = StyleSheet.create({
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
