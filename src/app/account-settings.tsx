import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { Field } from '../components/Field';
import { usePhotoPicker } from '../components/usePhotoPicker';
import { changePassword, useAuth } from '../lib/auth';
import { authMessage, passwordError } from '../lib/authRules';
import { AVATAR_PRESETS, isPhoto } from '../lib/avatarRules';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';

export default function AccountSettings() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.page}>
      <AvatarCard name={user.name} />
      {user.method === 'password' && <PasswordCard />}
    </ScrollView>
  );
}

function AvatarCard({ name }: { name: string }) {
  const { avatar, setAvatar, ready } = useProgress();
  const [failed, setFailed] = useState(false);
  const src = avatar?.src ?? null;
  const choose = useCallback(
    (next: string | null) => {
      setFailed(false);
      setAvatar(next);
    },
    [setAvatar],
  );
  const onPhoto = useCallback((photo: string) => (isPhoto(photo) ? choose(photo) : setFailed(true)), [choose]);
  const onError = useCallback(() => setFailed(true), []);
  const { open, picker } = usePhotoPicker(onPhoto, onError);

  return (
    <View style={st.card}>
      <Text style={st.title}>Ảnh đại diện</Text>
      <View style={{ alignItems: 'center' }}>
        <Avatar src={src} name={name} size={112} />
      </View>
      <Pressable onPress={open} disabled={!ready} style={[st.button, st.outline]} accessibilityRole="button">
        <Ionicons name="image-outline" size={20} color={colors.green} />
        <Text style={[st.buttonText, { color: colors.green }]}>Tải ảnh lên</Text>
      </Pressable>
      {failed && (
        <Text style={[st.message, { color: '#A33' }]} accessibilityRole="alert">
          Không đọc được ảnh này. Hãy chọn ảnh khác.
        </Text>
      )}
      <Text style={st.sub}>Hoặc chọn một ảnh golfer có sẵn:</Text>
      <View style={st.grid} accessibilityRole="radiogroup">
        {AVATAR_PRESETS.map((p) => {
          const on = src === p.key;
          return (
            <View key={p.key} style={st.cell}>
              <Pressable
                onPress={() => choose(p.key)}
                disabled={!ready}
                style={[st.ring, on && { borderColor: colors.green }]}
                accessibilityRole="radio"
                accessibilityLabel={p.label}
                accessibilityState={{ checked: on }}
                aria-checked={on}
              >
                <Avatar src={p.key} name={name} size={60} />
              </Pressable>
            </View>
          );
        })}
      </View>
      {!!src && (
        <Pressable onPress={() => choose(null)} style={st.remove} accessibilityRole="button">
          <Text style={{ color: colors.muted, fontWeight: '600' }}>Gỡ ảnh đại diện</Text>
        </Pressable>
      )}
      {picker}
    </View>
  );
}

/** Ô nhập chỉ hiện khi bấm Đổi mật khẩu */
function PasswordCard() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const toggle = () => {
    setOpen(!open);
    setPassword('');
    setRepeat('');
    setMessage(null);
  };
  const save = async () => {
    const problem = passwordError(password, repeat);
    if (problem) return setMessage({ ok: false, text: problem });
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(password);
      setPassword('');
      setRepeat('');
      setOpen(false);
      setMessage({ ok: true, text: 'Đã đổi mật khẩu.' });
    } catch (e) {
      setMessage({ ok: false, text: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={st.card}>
      <Pressable onPress={toggle} disabled={busy} style={st.row} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}>
        <Ionicons name="lock-closed-outline" size={20} color={colors.green} />
        <Text style={[st.title, { flex: 1 }]}>Đổi mật khẩu</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
      </Pressable>
      {open && (
        <>
          <Field label="Mật khẩu mới" secret value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" />
          <Field label="Nhập lại mật khẩu mới" secret value={repeat} onChangeText={setRepeat} autoComplete="new-password" textContentType="newPassword" />
        </>
      )}
      {!!message && (
        <Text style={[st.message, { color: message.ok ? colors.greenMid : '#A33' }]} accessibilityRole="alert">
          {message.text}
        </Text>
      )}
      {open && (
        <Pressable onPress={save} disabled={busy} style={[st.button, busy && { opacity: 0.7 }]} accessibilityRole="button">
          <Text style={st.buttonText}>Lưu mật khẩu mới</Text>
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 12 },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, lineHeight: 20, color: colors.muted },
  message: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  cell: { width: '25%', alignItems: 'center' },
  ring: { padding: 3, borderRadius: 999, borderWidth: 3, borderColor: 'transparent' },
  remove: { alignSelf: 'center', minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  button: { height: 48, borderRadius: 24, flexDirection: 'row', gap: 8, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
