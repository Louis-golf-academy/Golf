import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { COUNTRIES, tr } from '../i18n/core.ts';
import { localeOf } from '../i18n/prefsRules.ts';
import { useLang } from '../i18n/useLang';
import { usePrefs } from '../lib/prefs';
import { track } from '../lib/track';

/** Cờ và tên ngắn trên nền xanh. Tên đầy đủ nằm trong nhãn đọc màn hình, không chỉ dựa vào cờ */
export function LocaleButton({ from }: { from: string }) {
  useLang();
  const prefs = usePrefs();
  const now = localeOf(prefs);
  const c = COUNTRIES.find((x) => x.key === now.country)!;
  return (
    <Pressable
      onPress={() => {
        track('locale_selector_opened', { from });
        router.push('/locale');
      }}
      style={({ pressed }) => [st.button, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={tr('Quốc gia và ngôn ngữ: {0}', now.label)}
    >
      <Text style={st.flag}>{c.flag}</Text>
      <Text style={st.code}>{now.short}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 44, borderRadius: 22, paddingHorizontal: 11, backgroundColor: 'rgba(255,255,255,0.15)' },
  flag: { fontSize: 17 },
  code: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
