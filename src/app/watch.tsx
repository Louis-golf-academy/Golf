import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NewsVideoCard } from '../components/NewsVideoCard';
import { VideoPlayer } from '../components/VideoPlayer';
import { timeAgo } from '../content/live';
import { VIDEO_GROUPS, vietnameseFirst, videoUrl } from '../content/live/videos';
import { useLive } from '../lib/live';
import { openLink } from '../lib/openLink';
import { useProgress } from '../lib/progress';
import { shareLink } from '../lib/share';
import { colors, radius } from '../lib/theme';

export default function Watch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { videos, loading } = useLive();
  const { watched, saved, ready, markWatched, toggleSaved } = useProgress();
  const [copied, setCopied] = useState(false);
  const fresh = videos.items.find((v) => v.id === id);
  const video = fresh ?? saved[id] ?? null;
  const found = !!video;
  const url = videoUrl(id);

  // Mở xem là đánh dấu đã xem; người xem có thể bỏ dấu
  useEffect(() => {
    if (ready && found) markWatched(url);
  }, [ready, found, url, markWatched]);

  if (!video)
    return (
      <View style={st.missing}>
        <Text style={st.meta}>{loading ? 'Đang tải video…' : 'Video này không còn trong bản tin.'}</Text>
        {!loading && (
          <Pressable onPress={() => router.replace('/')} style={st.home} accessibilityRole="button">
            <Text style={st.homeText}>Về trang chủ</Text>
          </Pressable>
        )}
      </View>
    );

  const seen = !!watched[url];
  const kept = !!saved[id];
  const groups = fresh?.groups ?? [];
  const others = vietnameseFirst(videos.items).filter((v) => v.id !== id);
  const related = [...others.filter((v) => v.groups.some((g) => groups.includes(g))), ...others.filter((v) => !v.groups.some((g) => groups.includes(g)))].slice(0, 6);

  const share = async () => {
    if (!(await shareLink(video.title, url))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ScrollView contentContainerStyle={st.page}>
      <VideoPlayer key={id} id={id} title={video.title} />
      <Text style={st.title}>{video.title}</Text>
      <Text style={st.meta}>{[video.channel, timeAgo(video.publishedAt), video.lang === 'en' && 'Tiếng Anh'].filter(Boolean).join(' · ')}</Text>
      {groups.length > 0 && <Text style={st.groups}>{VIDEO_GROUPS.filter((g) => groups.includes(g.key)).map((g) => g.label).join(' · ')}</Text>}
      <View style={st.actions}>
        <Action icon={kept ? 'bookmark' : 'bookmark-outline'} label={kept ? 'Đã lưu' : 'Lưu'} on={kept} onPress={() => toggleSaved(video)} />
        <Action icon={copied ? 'checkmark' : 'share-social-outline'} label={copied ? 'Đã chép link' : 'Chia sẻ'} onPress={share} />
        <Action icon={seen ? 'checkmark-circle' : 'ellipse-outline'} label={seen ? 'Đã xem' : 'Chưa xem'} on={seen} onPress={() => markWatched(url, !seen)} />
      </View>
      {related.length > 0 && <Text style={st.section}>Xem tiếp</Text>}
      {related.map((v) => (
        <NewsVideoCard key={v.id} item={v} />
      ))}
      <Text style={st.legal}>
        Video phát bằng YouTube.{' '}
        <Text style={st.link} accessibilityRole="link" onPress={() => openLink('https://www.youtube.com/t/terms')}>
          Điều khoản YouTube
        </Text>{' '}
        ·{' '}
        <Text style={st.link} accessibilityRole="link" onPress={() => openLink('https://policies.google.com/privacy')}>
          Quyền riêng tư của Google
        </Text>
      </Text>
    </ScrollView>
  );
}

function Action({ icon, label, on = false, onPress }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [st.action, on && st.actionOn, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={18} color={on ? '#fff' : colors.green} />
      <Text style={[st.actionText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  home: { backgroundColor: colors.green, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 },
  homeText: { color: '#fff', fontWeight: '700' },
  title: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.ink, marginTop: 14 },
  meta: { fontSize: 13, color: colors.muted, marginTop: 6 },
  groups: { fontSize: 13, fontWeight: '700', color: colors.greenMid, marginTop: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: radius, backgroundColor: colors.greenSoft },
  actionOn: { backgroundColor: colors.greenMid },
  actionText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 24, marginBottom: 10 },
  legal: { fontSize: 12, lineHeight: 18, color: colors.muted, marginTop: 14 },
  link: { color: colors.greenMid, textDecorationLine: 'underline' },
});
