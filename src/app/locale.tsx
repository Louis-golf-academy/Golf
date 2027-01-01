import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from '../components/social/ui';
import { COUNTRIES, tr } from '../i18n/core.ts';
import { localeChoices, localeOf, type Prefs } from '../i18n/prefsRules.ts';
import { useLang } from '../i18n/useLang';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { colors, radius } from '../lib/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Một danh sách: bấm một dòng là đổi ngay và lưu. Chữ vẽ lại tại chỗ, nên trang và hố đang chơi phía sau giữ nguyên */
export default function Locale() {
  useLang();
  const { user } = useAuth();
  const now = usePrefs();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [offline, setOffline] = useState(!!now.pending);
  const current = localeOf(now);

  const apply = async (next: Prefs, key: string) => {
    if (busy) return;
    setBusy(key);
    setDone(false);
    const saved = await now.apply(next);
    setBusy(null);
    setOffline(!saved);
    setDone(saved);
  };
  const keep = { country: now.country, lang: now.lang, captions: now.captions };

  return (
    <ScrollView contentContainerStyle={st.page}>
      <View style={st.card} accessibilityRole="radiogroup" accessibilityLabel={tr('Quốc gia và ngôn ngữ')}>
        <Text style={st.head}>{tr('Quốc gia và ngôn ngữ')}</Text>
        <Text style={st.note}>{tr('Đổi chữ trong app, bài học và nguồn tin, video trong nước. Đơn vị đo, tiến độ và trận đang chơi giữ nguyên.')}</Text>
        {localeChoices(now, now.open).map((l) => {
          const on = l === current;
          return (
            <Pressable key={l.label} onPress={() => !on && apply({ ...keep, country: l.country, lang: l.lang }, l.label)} accessibilityRole="radio" accessibilityState={{ checked: on, busy: busy === l.label }} accessibilityLabel={l.label} style={({ pressed }) => [st.choice, on && st.chosen, pressed && { opacity: 0.8 }]}>
              <Text style={st.mark}>{COUNTRIES.find((c) => c.key === l.country)!.flag}</Text>
              <Text style={st.text}>{l.label}</Text>
              {busy === l.label ? <ActivityIndicator color={colors.green} /> : <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.green : colors.muted} />}
            </Pressable>
          );
        })}
        {!now.open.includes(now.lang) && <Text style={st.note}>{tr('Tiếng Anh đang tạm tắt để sửa. App sẽ tự quay lại lựa chọn của bạn.')}</Text>}
        {done && <Text style={st.done} accessibilityLiveRegion="polite">{tr('Đã đổi và lưu.')}</Text>}
      </View>
      <View style={st.card}>
        <Check on={now.captions} title={tr('Bật phụ đề YouTube khi video có')} note={tr('Ưu tiên phụ đề cùng ngôn ngữ với app. Có video không có phụ đề đó; bạn đổi được ngay trong trình phát.')} onPress={() => apply({ ...keep, captions: !now.captions }, 'captions')} />
      </View>
      {offline && !busy && (
        <>
          <Text style={st.warn} accessibilityRole="alert">
            {tr('Đã đổi trên máy này nhưng chưa lưu được vào tài khoản. App sẽ tự lưu khi có mạng.')}
          </Text>
          <Pressable onPress={() => apply(keep, 'again')} accessibilityRole="button" style={({ pressed }) => [st.button, pressed && { opacity: 0.85 }]}>
            <Text style={st.buttonText}>{tr('Lưu lại lần nữa')}</Text>
          </Pressable>
        </>
      )}
      <Pressable onPress={leave} accessibilityRole="button" style={({ pressed }) => [st.button, st.quiet, pressed && { opacity: 0.85 }]}>
        <Text style={[st.buttonText, { color: colors.green }]}>{tr('Xong')}</Text>
      </Pressable>
      {!user && <Text style={st.note}>{tr('Lựa chọn này được lưu trên máy và chuyển vào tài khoản khi bạn đăng nhập.')}</Text>}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 8 },
  head: { fontSize: 18, fontWeight: '800', color: colors.ink },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  done: { fontSize: 15, fontWeight: '700', color: colors.greenMid },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderRadius: radius, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 8 },
  chosen: { borderColor: colors.green, backgroundColor: '#EEF5F0' },
  mark: { fontSize: 20, minWidth: 28 },
  text: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  warn: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: '#8A5200' },
  button: { flexDirection: 'row', gap: 10, minHeight: 50, borderRadius: 25, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  quiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
