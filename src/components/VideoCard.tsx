import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { videoSource } from '../content';
import { thumbnail } from '../content/live';
import { lessonPhoto } from '../content/photos';
import { youtubeId } from '../content/videoThumbs';
import { openLink } from '../lib/openLink';
import { ShareButton } from './ShareButton';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Props = { title: string; note?: string; url: string; meta?: string; /** Buổi học, để lấy ảnh thay khi video không có ảnh xem trước */ lesson?: number; /** Ảnh nhỏ bên trái, dùng trong danh sách dài */ row?: boolean };

export function VideoCard({ title, note, url, meta, lesson = 1, row = false }: Props) {
  useLang();
  const { watched, markWatched } = useProgress();
  const [broken, setBroken] = useState(false);
  const seen = !!watched[url];
  const id = youtubeId(url);
  const image = id && !broken ? thumbnail(id, row ? 'mq' : 'hq') : lessonPhoto(lesson);
  return (
    <View style={[st.card, row && { marginBottom: 10 }]}>
    <Pressable
      accessibilityRole={id ? 'button' : 'link'}
      accessibilityLabel={tr('Xem video: {0}', title)}
      onPress={() => {
        markWatched(url);
        // Vài link là trang web của USGA hoặc Titleist, không có mã YouTube để phát trong app
        if (id) router.push({ pathname: '/lesson-video/[id]', params: { id, title, note } });
        else openLink(url);
      }}
      style={({ pressed }) => [row && st.row, pressed && { opacity: 0.85 }]}
    >
      <View style={row ? st.rowImg : st.img}>
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={url} onError={() => setBroken(true)} />
        <View style={[st.play, row && st.playRow]}>
          <Ionicons name="play" size={row ? 18 : 28} color="#fff" style={{ marginLeft: 3 }} />
        </View>
        {seen && (
          <View style={st.seen}>
            <Ionicons name="checkmark" size={13} color="#fff" />
            <Text style={st.seenText}>{tr('Đã xem')}</Text>
          </View>
        )}
      </View>
      <View style={[st.body, row && { flex: 1, justifyContent: 'center' }]}>
        <Text style={st.title}>{title}</Text>
        {!!note && (
          <Text style={st.note} numberOfLines={row ? 2 : undefined}>
            {note}
          </Text>
        )}
        <Text style={st.meta}>
          {videoSource(url)}
          {meta ? ` · ${meta}` : ''}
        </Text>
      </View>
    </Pressable>
    <ShareButton id={id} url={url} title={title} from="learn" style={st.share} />
    </View>
  );
}

const img = { backgroundColor: colors.green, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } as const;
const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, marginBottom: 12, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  share: { position: 'absolute', right: 2, bottom: 2 },
  img: { ...img, width: '100%', aspectRatio: 16 / 9 },
  rowImg: { ...img, width: 140, minHeight: 92 },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  playRow: { width: 38, height: 38, borderRadius: 19 },
  seen: { position: 'absolute', left: 6, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.greenMid, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  seenText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  body: { padding: 12, paddingRight: 48, gap: 3 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '700', color: colors.ink },
  note: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  meta: { fontSize: 13, lineHeight: 18, color: colors.muted },
});
