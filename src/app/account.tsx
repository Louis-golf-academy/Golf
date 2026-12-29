import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { deleteAccount, signOut, useAuth } from '../lib/auth';
import { useIsAdmin } from '../lib/admin';
import { authMessage } from '../lib/authRules';
import { confirmDestructive } from '../lib/confirm';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';

const METHOD = { password: 'Tên tài khoản và mật khẩu', google: 'Google', apple: 'Apple' };

export default function Account() {
  const { user } = useAuth();
  const isAdmin = useIsAdmin(user?.id);
  const { avatar } = useProgress();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!user) return null;

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try {
      await job();
    } catch (e) {
      setMessage(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}>
      <View style={st.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar src={avatar?.src} name={user.name} size={64} />
          <Text style={[st.name, { flex: 1 }]}>{user.name}</Text>
        </View>
        <Text style={st.sub}>Đăng nhập bằng: {METHOD[user.method]}</Text>
        <Text style={st.sub}>Tiến độ học được lưu vào tài khoản khi có mạng.</Text>
      </View>

      <Pressable onPress={() => router.push('/account-settings')} style={({ pressed }) => [st.card, st.row, pressed && { opacity: 0.85 }]} accessibilityRole="button">
        <Ionicons name="settings-outline" size={22} color={colors.green} />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>Cài đặt tài khoản</Text>
          <Text style={st.sub}>{user.method === 'password' ? 'Ảnh đại diện, đổi mật khẩu' : 'Ảnh đại diện'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </Pressable>

      {isAdmin && (
        <Pressable onPress={() => router.push('/admin')} style={st.button} accessibilityRole="button">
          <Text style={st.buttonText}>Xem tài khoản đăng ký</Text>
        </Pressable>
      )}

      {!!message && (
        <Text style={[st.message, { color: '#A33' }]} accessibilityRole="alert">
          {message}
        </Text>
      )}

      <Pressable onPress={() => run(signOut)} disabled={busy} style={[st.button, st.outline]} accessibilityRole="button">
        <Text style={[st.buttonText, { color: colors.green }]}>Đăng xuất</Text>
      </Pressable>
      <Pressable
        disabled={busy}
        onPress={() => confirmDestructive('Xóa tài khoản', 'Xóa vĩnh viễn tài khoản và toàn bộ tiến độ học? Không thể khôi phục.', 'Xóa', () => run(deleteAccount))}
        style={{ alignSelf: 'center', padding: 14 }}
        accessibilityRole="button"
      >
        <Text style={{ color: '#A33', fontWeight: '600' }}>Xóa tài khoản</Text>
      </Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 20, fontWeight: '800', color: colors.green },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, lineHeight: 20, color: colors.muted },
  message: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  button: { height: 48, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
