import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { timeAgo } from '../content/live';
import { clock, videoUrl, type SavedVideo } from '../content/live/videos';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';

export function NewsVideoCard({ item, lead = false }: { item: SavedVideo; lead?: boolean }) {
  const { watched, saved, toggleSaved } = useProgress();
  const seen = !!watched[videoUrl(item.id)];
  const kept = !!saved[item.id];
  const meta = [item.channel, timeAgo(item.publishedAt), item.lang === 'en' && 'Tiếng Anh', seen && 'Đã xem'].filter(Boolean).join(' · ');

  return (
    <View style={[st.card, lead && st.lead]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Xem video: ${item.title}`}
        onPress={() => router.push({ pathname: '/watch', params: { id: item.id } })}
        style={({ pressed }) => [lead ? null : st.row, pressed && { opacity: 0.85 }]}
      >
        <View style={lead ? st.leadImg : st.thumb}>
          <Image source={item.image} style={[StyleSheet.absoluteFill, seen && { opacity: 0.6 }]} contentFit="cover" transition={150} recyclingKey={item.id} />
          {lead && (
            <View style={st.play}>
              <Ionicons name="play" size={28} color="#fff" style={{ marginLeft: 3 }} />
            </View>
          )}
          <Text style={st.time}>{clock(item.duration)}</Text>
        </View>
        <View style={[lead ? st.leadBody : st.body, lead && { paddingRight: 52 }]}>
          <Text style={lead ? st.leadTitle : st.title} numberOfLines={3}>
            {item.title}
          </Text>
          <Text style={st.meta}>{meta}</Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => toggleSaved(item)}
        style={[st.save, lead && st.saveLead]}
        accessibilityRole="button"
        accessibilityLabel={kept ? 'Bỏ lưu video' : 'Lưu video'}
        accessibilityState={{ selected: kept }}
      >
        <Ionicons name={kept ? 'bookmark' : 'bookmark-outline'} size={20} color={kept ? colors.greenMid : colors.muted} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius, marginBottom: 10, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  lead: { flexDirection: 'column' },
  row: { flex: 1, flexDirection: 'row', gap: 12, padding: 10, paddingRight: 0 },
  thumb: { width: 128, aspectRatio: 16 / 9, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.greenSoft },
  leadImg: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.greenSoft, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(14,77,47,0.88)', alignItems: 'center', justifyContent: 'center' },
  time: { position: 'absolute', right: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.78)', color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', fontVariant: ['tabular-nums'] },
  body: { flex: 1, gap: 4 },
  leadBody: { padding: 14, gap: 6 },
  title: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: colors.ink },
  leadTitle: { fontSize: 18, lineHeight: 25, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, lineHeight: 17, color: colors.muted },
  save: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  saveLead: { position: 'absolute', right: 6, bottom: 8 },
});
