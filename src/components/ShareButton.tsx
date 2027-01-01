import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { shareVideo } from '../lib/share';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Nút chia sẻ trên thẻ video. Là nút riêng nằm cạnh phần mở video, không đè lên ảnh và nút phát */
export function ShareButton({ id, url, title, from, style }: { /** Mã YouTube; không có thì chia sẻ thẳng `url` */ id?: string | null; url?: string; title: string; from: string; style?: StyleProp<ViewStyle> }) {
  useLang();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <View style={[st.box, style]}>
      {copied && (
        <Text style={st.note} accessibilityLiveRegion="polite" numberOfLines={1}>
          {tr('Đã chép link')}
        </Text>
      )}
      <Pressable onPress={async () => setCopied(await shareVideo({ id, url, title, from }))} accessibilityRole="button" accessibilityLabel={tr('Chia sẻ video: {0}', title)} style={({ pressed }) => [st.button, pressed && { opacity: 0.6 }]}>
        <Ionicons name={copied ? 'checkmark' : 'share-social-outline'} size={20} color={colors.green} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center' },
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 13, fontWeight: '700', color: '#fff', backgroundColor: colors.greenMid, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5 },
});
