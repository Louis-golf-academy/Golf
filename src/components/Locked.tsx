import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { openPaywall } from '../lib/premium';
import type { Paywall } from '../lib/premiumRules.ts';
import { colors } from '../lib/theme';
import { Btn, ui } from './social/ui';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Nhãn khóa nhỏ cạnh một mục trong danh sách */
export function LockTag() {
  useLang();
  return (
    <View style={st.tag} accessibilityLabel={tr('Thuộc gói Premium')}>
      <Ionicons name="lock-closed" size={12} color="#7A5A10" />
      <Text style={st.tagText}>Premium</Text>
    </View>
  );
}

/** Màn hình của mục đang khóa, khi mở thẳng bằng link. Vào từ danh sách thì popup hiện ngay tại chỗ, không tới đây */
export function LockedView({ about, title, back }: { about: Paywall; title: string; back: '/learn' | '/practice' | '/tactics' | '/friends' }) {
  useLang();
  return (
    <View style={st.page}>
      <Ionicons name="lock-closed" size={40} color={colors.gold} />
      <Text style={[ui.head, { textAlign: 'center' }]}>{title}</Text>
      {!!about.goal && <Text style={[ui.muted, { textAlign: 'center' }]}>{about.goal}</Text>}
      <Text style={[ui.text, { textAlign: 'center' }]}>{tr('Phần này thuộc gói Premium. Kết quả và ghi chú cũ của bạn vẫn còn.')}</Text>
      <Btn text={tr('Xem quyền lợi Premium')} onPress={() => openPaywall(about)} />
      <Btn quiet text={tr('Quay lại')} onPress={() => (router.canGoBack() ? router.back() : router.replace(back))} />
    </View>
  );
}

const st = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center', backgroundColor: '#F7EBCB', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { fontSize: 12, fontWeight: '800', color: '#7A5A10' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, maxWidth: 560, alignSelf: 'center' },
});
