import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '../components/Field';
import { changePassword, deleteAccount, signOut, useAuth } from '../lib/auth';
import { useIsAdmin } from '../lib/admin';
import { authMessage, passwordError } from '../lib/authRules';
import { confirmDestructive } from '../lib/confirm';
import { useAcademy } from '../lib/academy';
import { canBuy, keepPlace, loadMyPlan } from '../lib/billing';
import { money, planName, STATUS, type MyPlan } from '../lib/billingRules.ts';
import { openPaywall, usePremium } from '../lib/premium';
import { dateText } from '../lib/socialRules.ts';
import { useSocial } from '../lib/social';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const METHOD = { get password() { return tr('Tên tài khoản và mật khẩu'); }, google: 'Google', apple: 'Apple' };

export default function Account() {
  useLang();
  const { user } = useAuth();
  const isAdmin = useIsAdmin(user?.id);
  const { off } = useSocial();
  const { locked } = usePremium();
  const { catalog } = useAcademy();
  const until = catalog?.until && !locked ? catalog.until : null;
  const [plan, setPlan] = useState<MyPlan | null>(null);
  // Máy chủ chưa có phần bán gói thì thẻ này chỉ hiện hạn dùng như trước
  const mark = catalog?.until;
  useFocusEffect(useCallback(() => {
    void mark; // vừa dùng thử hoặc mua xong thì hạn đổi, tải lại
    loadMyPlan().then(setPlan, () => {});
  }, [mark]));
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  if (!user) return null;

  const run = async (job: () => Promise<void>, done?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await job();
      if (done) setMessage({ ok: true, text: done });
    } catch (e) {
      setMessage({ ok: false, text: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const savePassword = () => {
    const problem = passwordError(password, repeat);
    if (problem) return setMessage({ ok: false, text: problem });
    run(async () => {
      await changePassword(password);
      setPassword('');
      setRepeat('');
    }, tr('Đã đổi mật khẩu.'));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}>
      <View style={st.card}>
        <Text style={st.name}>{user.name}</Text>
        <Text style={st.sub}>{tr('Đăng nhập bằng: {0}', METHOD[user.method])}</Text>
        <Text style={st.sub}>{tr('Tiến độ học được lưu vào tài khoản khi có mạng.')}</Text>
      </View>

      {catalog?.membersOnly && (
        <View style={st.card}>
          <Text style={st.title}>{tr('Gói của tôi: {0}', locked ? 'Free' : 'Premium')}</Text>
          <Text style={st.sub}>{locked ? (catalog.until ? tr('Gói Premium đã hết hạn ngày {0}. Kết quả cũ vẫn còn.', dateText(catalog.until)) : tr('3 buổi Newbie, bài mẫu ở mỗi cấp độ và 3 hố chơi thử.')) : until ? tr('Còn hạn đến {0}', dateText(until)) : tr('Mở toàn bộ nội dung.')}</Text>
          <Pressable onPress={() => openPaywall({ kind: 'plan' })} style={[st.button, st.outline]} accessibilityRole="button">
            <Text style={[st.buttonText, { color: colors.green }]}>{tr('So sánh Free và Premium')}</Text>
          </Pressable>
          {plan?.kind === 'trial' && <Text style={st.sub}>{tr('Bạn đang dùng thử. Hết hạn thì về Free, không tự thu tiền.')}</Text>}
          {canBuy && plan?.kind !== undefined && !locked && !!until && (
            <Pressable onPress={() => { keepPlace('/account'); router.push('/plans'); }} style={[st.button, st.outline]} accessibilityRole="button">
              <Text style={[st.buttonText, { color: colors.green }]}>{tr('Gia hạn Premium')}</Text>
            </Pressable>
          )}
          {canBuy && !!plan?.orders.length && (
            <>
              <Text style={st.title}>{tr('Đơn mua và biên nhận')}</Text>
              {plan.orders.map((o) => (
                <Pressable key={o.id} onPress={() => router.push({ pathname: '/order', params: { id: o.id } })} accessibilityRole="link" style={{ minHeight: 48, justifyContent: 'center', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}>
                  <Text style={[st.sub, { color: colors.ink, fontWeight: '700' }]}>{`Premium ${planName(o.months)} · ${money(o.amount, o.currency)}`}</Text>
                  <Text style={st.sub}>{`${dateText(o.created)} · ${STATUS[o.status]}`}</Text>
                </Pressable>
              ))}
            </>
          )}
          {canBuy && (
            <Pressable onPress={() => router.push('/policy')} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="link">
              <Text style={[st.sub, { color: colors.green, fontWeight: '700' }]}>{tr('Chính sách mua gói và hoàn tiền')}</Text>
            </Pressable>
          )}
        </View>
      )}
      <Pressable onPress={() => router.push('/locale')} style={[st.button, st.outline]} accessibilityRole="button">
        <Text style={[st.buttonText, { color: colors.green }]}>{tr('Quốc gia và ngôn ngữ')}</Text>
      </Pressable>
      {isAdmin && (
        <Pressable onPress={() => router.push('/admin')} style={st.button} accessibilityRole="button">
          <Text style={st.buttonText}>{tr('Xem tài khoản đăng ký')}</Text>
        </Pressable>
      )}
      {isAdmin && canBuy && (
        <Pressable onPress={() => router.push('/admin-billing')} style={[st.button, st.outline]} accessibilityRole="button">
          <Text style={[st.buttonText, { color: colors.green }]}>{tr('Gói và thanh toán')}</Text>
        </Pressable>
      )}
      {isAdmin && !off && (
        <Pressable onPress={() => router.push('/reports')} style={[st.button, st.outline]} accessibilityRole="button">
          <Text style={[st.buttonText, { color: colors.green }]}>{tr('Báo cáo từ người dùng')}</Text>
        </Pressable>
      )}
      {!off && (
        <Pressable onPress={() => router.push('/social-profile')} style={[st.button, st.outline]} accessibilityRole="button">
          <Text style={[st.buttonText, { color: colors.green }]}>{tr('Hồ sơ bạn bè và riêng tư')}</Text>
        </Pressable>
      )}

      {!!message && (
        <Text style={[st.message, { color: message.ok ? colors.greenMid : '#A33' }]} accessibilityRole="alert">
          {message.text}
        </Text>
      )}

      {user.method === 'password' && (
        <View style={st.card}>
          <Text style={st.title}>{tr('Đổi mật khẩu')}</Text>
          <Field label={tr('Mật khẩu mới')} secret value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" />
          <Field label={tr('Nhập lại mật khẩu mới')} secret value={repeat} onChangeText={setRepeat} autoComplete="new-password" textContentType="newPassword" />
          <Pressable onPress={savePassword} disabled={busy} style={[st.button, busy && { opacity: 0.7 }]} accessibilityRole="button">
            <Text style={st.buttonText}>{tr('Lưu mật khẩu mới')}</Text>
          </Pressable>
        </View>
      )}

      <Pressable onPress={() => run(signOut)} disabled={busy} style={[st.button, st.outline]} accessibilityRole="button">
        <Text style={[st.buttonText, { color: colors.green }]}>{tr('Đăng xuất')}</Text>
      </Pressable>
      <Pressable
        disabled={busy}
        onPress={() => confirmDestructive(tr('Xóa tài khoản'), tr('Xóa vĩnh viễn tài khoản, tiến độ học, danh sách bạn và bài đã chia sẻ? Không thể khôi phục.'), tr('Xóa'), () => run(deleteAccount))}
        style={{ alignSelf: 'center', padding: 14 }}
        accessibilityRole="button"
      >
        <Text style={{ color: '#A33', fontWeight: '600' }}>{tr('Xóa tài khoản')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 10 },
  name: { fontSize: 20, fontWeight: '800', color: colors.green },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 14, lineHeight: 20, color: colors.muted },
  message: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  button: { height: 48, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
