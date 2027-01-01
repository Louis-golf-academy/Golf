import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clock, groupLabel, isLocalVideo, thumbnail, timeAgo, watchUrl, type SavedVideo } from '../content/live';
import { ShareButton } from './ShareButton';
import { usePrefs } from '../lib/prefs';
import { useProgress } from '../lib/progress';
import { track } from '../lib/track';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Variant = 'hero' | 'row' | 'short';

/** `replace` dùng trong màn hình xem, để nút quay lại luôn về bản tin */
export function NewsVideoCard({ item, variant = 'row', replace = false, featured = false, from, onOpen }: { item: SavedVideo; variant?: Variant; replace?: boolean; featured?: boolean; /** Nơi đặt thẻ, để đo chia sẻ */ from?: string; /** Thay cho việc mở màn hình xem */ onOpen?: () => void }) {
  useLang();
  const { watched } = useProgress();
  const [broken, setBroken] = useState(false);
  const seen = !!watched[watchUrl(item.id)];
  const hero = variant === 'hero';
  const short = variant === 'short';
  const meta = [item.channel, timeAgo(item.publishedAt), seen && tr('Đã xem')].filter(Boolean).join(' · ');
  const { country } = usePrefs();
  useEffect(() => {
    track('video_impression', { entity_id: item.id, category: item.group, local_global: isLocalVideo(item, country) ? 'local' : 'global' }, item.id);
  }, [item, country]);
  const open = () => {
    if (onOpen) return onOpen();
    const to = { pathname: '/watch/[id]' as const, params: { id: item.id } };
    if (replace) router.replace(to);
    else router.push(to);
  };

  return (
    <View style={[st.base, st[variant]]}>
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Xem video: {0}', item.title)} onPress={open} style={({ pressed }) => [variant === 'row' && st.rowIn, pressed && { opacity: 0.85 }]}>
      <View style={st[`${variant}Img`]}>
        {!broken && <Image source={thumbnail(item.id, variant === 'row' ? 'mq' : 'hq')} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={item.id} onError={() => setBroken(true)} />}
        <View style={[st.play, hero && st.playHero]}>
          <Ionicons name="play" size={hero ? 30 : 16} color="#fff" style={{ marginLeft: 2 }} />
        </View>
        {!!item.duration && <Text style={st.time}>{clock(item.duration)}</Text>}
      </View>
      <View style={hero ? st.heroBody : short ? st.shortBody : st.rowBody}>
        {!short && <Text style={st.group}>{[featured && tr('Nổi bật'), groupLabel(item.group)].filter(Boolean).join(' · ')}</Text>}
        <Text style={hero ? st.heroTitle : st.title} numberOfLines={hero ? 3 : 2}>
          {item.title}
        </Text>
        <Text style={[st.meta, short && { paddingRight: 34 }]} numberOfLines={short ? 1 : 2}>
          {short ? item.channel : meta}
        </Text>
      </View>
    </Pressable>
    <ShareButton id={item.id} title={item.title} from={from ?? (short ? 'shorts' : 'news')} style={st.share} />
    </View>
  );
}

const img = { backgroundColor: colors.green, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } as const;
const st = StyleSheet.create({
  base: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  hero: { marginBottom: 12 },
  row: { marginBottom: 10 },
  rowIn: { flexDirection: 'row' },
  share: { position: 'absolute', right: 2, bottom: 2 },
  short: { width: 148 },
  heroImg: { ...img, width: '100%', aspectRatio: 16 / 9 },
  rowImg: { ...img, width: 152, minHeight: 86 },
  shortImg: { ...img, width: '100%', aspectRatio: 9 / 14 },
  heroBody: { padding: 14, paddingRight: 54, gap: 4 },
  rowBody: { flex: 1, padding: 10, paddingRight: 46, gap: 3, justifyContent: 'center' },
  // Chừa hàng dưới cùng cho nút chia sẻ
  shortBody: { padding: 10, paddingBottom: 14, paddingRight: 10, gap: 3 },
  play: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  playHero: { width: 64, height: 64, borderRadius: 32 },
  time: { position: 'absolute', right: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.8)', color: '#fff', fontSize: 11, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  group: { fontSize: 12, fontWeight: '700', color: colors.greenMid },
  heroTitle: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: colors.ink },
  title: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, lineHeight: 16, color: colors.muted },
});
