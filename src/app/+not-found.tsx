import { Stack, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

export default function NotFound() {
  useLang();
  return (
    <View style={st.page}>
      <Stack.Screen options={{ title: tr('Không tìm thấy') }} />
      <Text style={st.text}>{tr('Trang này không còn trong app.')}</Text>
      <Pressable onPress={() => router.replace('/')} accessibilityRole="button" style={st.button}>
        <Text style={st.buttonText}>{tr('Về trang Hôm nay')}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  text: { fontSize: 16, lineHeight: 23, color: colors.ink, textAlign: 'center' },
  button: { minHeight: 48, borderRadius: 24, paddingHorizontal: 24, backgroundColor: colors.green, justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
