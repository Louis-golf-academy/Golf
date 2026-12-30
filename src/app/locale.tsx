import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from '../components/social/ui';
import { COUNTRIES, LANGS, tr } from '../i18n/core.ts';
import type { Prefs } from '../i18n/prefsRules.ts';
import { useLang } from '../i18n/useLang';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { colors, radius } from '../lib/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Hai lựa chọn độc lập. Đổi ngôn ngữ vẽ lại chữ tại chỗ, nên trang và hố đang chơi phía sau giữ nguyên */
export default function Locale() {
  const lang = useLang();
  const { user } = useAuth();
  const now = usePrefs();
  const [draft, setDraft] = useState<Prefs>({ country: now.country, lang: now.lang, captions: now.captions });
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(!!now.pending);
  const same = draft.country === now.country && draft.lang === now.lang && draft.captions === now.captions;

  const apply = async () => {
    setBusy(true);
    const saved = await now.apply(draft);
    setBusy(false);
    if (saved) leave();
    else setOffline(true);
  };

  return (
    <ScrollView contentContainerStyle={st.page}>
      <View style={st.card} accessibilityRole="radiogroup" accessibilityLabel={tr('Quốc gia')}>
        <Text style={st.head}>{tr('Quốc gia')}</Text>
        <Text style={st.note}>{tr('Chọn nơi lấy tin và video trong nước. Không đổi đơn vị đo.')}</Text>
        {COUNTRIES.map((c) => (
          <Choice key={c.key} on={draft.country === c.key} mark={c.flag} text={c.label[lang]} onPress={() => setDraft({ ...draft, country: c.key })} />
        ))}
      </View>
      <View style={st.card} accessibilityRole="radiogroup" accessibilityLabel={tr('Ngôn ngữ')}>
        <Text style={st.head}>{tr('Ngôn ngữ')}</Text>
        <Text style={st.note}>{tr('Đổi chữ trong app, bài học và bài tập. Tiến độ và trận đang chơi giữ nguyên.')}</Text>
        {LANGS.filter((l) => now.open.includes(l.key)).map((l) => (
          <Choice key={l.key} on={draft.lang === l.key} mark={l.key.toUpperCase()} text={l.label} onPress={() => setDraft({ ...draft, lang: l.key })} />
        ))}
        {!now.open.includes(now.lang) && <Text style={st.note}>{tr('Tiếng Anh đang tạm tắt để sửa. App sẽ tự quay lại lựa chọn của bạn.')}</Text>}
      </View>
      <View style={st.card}>
        <Check on={draft.captions} title={tr('Bật phụ đề YouTube khi video có')} note={tr('Ưu tiên phụ đề cùng ngôn ngữ với app. Có video không có phụ đề đó; bạn đổi được ngay trong trình phát.')} onPress={() => setDraft({ ...draft, captions: !draft.captions })} />
      </View>
      {offline && !busy && (
        <Text style={st.warn} accessibilityRole="alert">
          {tr('Đã đổi trên máy này nhưng chưa lưu được vào tài khoản. App sẽ tự lưu khi có mạng.')}
        </Text>
      )}
      <Pressable onPress={apply} disabled={busy || (same && !offline)} accessibilityRole="button" accessibilityState={{ busy, disabled: busy || (same && !offline) }} style={({ pressed }) => [st.button, (busy || (same && !offline)) && { opacity: 0.55 }, pressed && { opacity: 0.85 }]}>
        {busy && <ActivityIndicator color="#fff" />}
        <Text style={st.buttonText}>{busy ? tr('Đang cập nhật…') : offline ? tr('Lưu lại lần nữa') : tr('Áp dụng')}</Text>
      </Pressable>
      <Pressable onPress={leave} disabled={busy} accessibilityRole="button" style={({ pressed }) => [st.button, st.quiet, pressed && { opacity: 0.85 }]}>
        <Text style={[st.buttonText, { color: colors.green }]}>{offline ? tr('Đóng') : tr('Hủy')}</Text>
      </Pressable>
      {!user && <Text style={st.note}>{tr('Lựa chọn này được lưu trên máy và chuyển vào tài khoản khi bạn đăng nhập.')}</Text>}
    </ScrollView>
  );
}

function Choice({ on, mark, text, onPress }: { on: boolean; mark: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={text} style={({ pressed }) => [st.choice, on && st.chosen, pressed && { opacity: 0.8 }]}>
      <Text style={st.mark}>{mark}</Text>
      <Text style={st.text}>{text}</Text>
      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.green : colors.muted} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 8 },
  head: { fontSize: 18, fontWeight: '800', color: colors.ink },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderRadius: radius, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 8 },
  chosen: { borderColor: colors.green, backgroundColor: '#EEF5F0' },
  mark: { fontSize: 18, fontWeight: '800', color: colors.green, minWidth: 28 },
  text: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  warn: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: '#8A5200' },
  button: { flexDirection: 'row', gap: 10, minHeight: 50, borderRadius: 25, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  quiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
