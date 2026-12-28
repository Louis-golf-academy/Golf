import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ErrorBoundaryProps } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LIVE_KEY } from '../lib/liveData';
import { colors, radius } from '../lib/theme';

/** Thay cho màn hình trắng khi app gặp lỗi lúc vẽ */
export function CrashScreen({ retry }: ErrorBoundaryProps) {
  const again = async () => {
    // Tin và video lưu trên máy có thể chính là thứ gây lỗi, và tải lại được. Không đụng tới tiến độ học
    await AsyncStorage.removeItem(LIVE_KEY).catch(() => {});
    if (Platform.OS === 'web') window.location.reload();
    else await retry();
  };
  return (
    <View style={st.box}>
      <Text style={st.title}>Ứng dụng gặp lỗi</Text>
      <Text style={st.text}>Tiến độ học đã lưu trên máy vẫn còn. Bấm Tải lại để mở lại ứng dụng.</Text>
      <Pressable accessibilityRole="button" onPress={again} style={st.button}>
        <Text style={st.label}>Tải lại</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.green },
  title: { fontSize: 20, fontWeight: '700', color: '#fff' },
  text: { fontSize: 16, lineHeight: 24, color: '#fff', textAlign: 'center' },
  button: { marginTop: 8, paddingVertical: 12, paddingHorizontal: 28, borderRadius: radius, backgroundColor: '#fff' },
  label: { fontSize: 16, fontWeight: '700', color: colors.green },
});
