import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import { YouTubePlayer } from '../../components/YouTubePlayer';
import { watchUrl } from '../../content/live';
import { shareVideo } from '../../lib/share';
import { openLink } from '../../lib/openLink';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

/** Xem video của bài học ngay trong app. Quay lại là về đúng chỗ đang đọc */
export default function LessonVideo() {
  useLang();
  const { id, title, note } = useLocalSearchParams<{ id: string; title?: string; note?: string }>();
  const [copied, setCopied] = useState(false);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: Math.min((width * 9) / 16, height * 0.6), backgroundColor: '#000' }}>
        <YouTubePlayer key={id} id={id} title={title ?? tr('Video học tập')} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom }}>
        {!!title && <Text style={st.title}>{title}</Text>}
        {!!note && <Text style={st.note}>{note}</Text>}
        <Pressable onPress={async () => setCopied(await shareVideo({ id, title: title ?? tr('Video học tập'), from: 'lesson-video' }))} accessibilityRole="button" style={({ pressed }) => [st.action, pressed && { opacity: 0.7 }]}>
          <Ionicons name="share-social-outline" size={18} color={colors.green} />
          <Text style={st.actionText}>{copied ? tr('Đã chép link') : tr('Chia sẻ')}</Text>
        </Pressable>
        <Pressable onPress={() => openLink(watchUrl(id))} accessibilityRole="link" style={({ pressed }) => [st.action, pressed && { opacity: 0.7 }]}>
          <Ionicons name="logo-youtube" size={18} color={colors.green} />
          <Text style={st.actionText}>{tr('Mở trên YouTube')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.ink },
  note: { fontSize: 16, lineHeight: 24, color: colors.ink, marginTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: colors.greenSoft, borderRadius: 999, paddingHorizontal: 14, minHeight: 44, marginTop: 16 },
  actionText: { color: colors.green, fontWeight: '700', fontSize: 14 },
});
