import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lessonPhoto } from '../content/photos';
import { useAcademy } from '../lib/academy';
import { canBuy, keepPlace, loadOffer, startTrial } from '../lib/billing';
import { lastDay, money, offPercent, planName, type Offer } from '../lib/billingRules.ts';
import { useAction } from '../lib/social';
import { dateText } from '../lib/socialRules.ts';
import { track } from '../lib/track';
import { closePaywall, usePaywall, usePremium } from '../lib/premium';
import { BENEFITS, COMPARE, KIND_LABEL, KIND_TITLE, type Paywall as About } from '../lib/premiumRules.ts';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const PHOTO: Record<About['kind'], number> = { lesson: 3, drill: 6, course: 12, duel: 9, progress: 11, plan: 1 };

/** Popup nâng cấp, gắn một lần ở gốc app. Giá và nút mua chỉ có trên web, khi máy chủ đã mở bán */
export function Paywall() {
  const about = usePaywall();
  return about ? <Sheet about={about} /> : null;
}

function Sheet({ about }: { about: About }) {
  useLang();
  const { full } = usePremium();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 640;
  const [compare, setCompare] = useState(false);
  const path = usePathname();
  const { refresh } = useAcademy();
  const { busy, error, run } = useAction();
  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => {
    // Máy chủ chưa có phần bán gói hoặc mất mạng thì popup vẫn nói quyền lợi như trước
    if (!full) loadOffer().then(setOffer, () => {});
  }, [full]);
  const plans = canBuy ? (offer?.plans ?? []) : [];
  const trial = offer?.trial.state === 'available';
  const tryIt = () =>
    run(async () => {
      await startTrial();
      track('trial_start');
      await refresh();
      closePaywall();
    });
  const choose = () => {
    keepPlace(path);
    closePaywall();
    router.push('/plans');
  };
  const title = about.title || (about.kind === 'lesson' || about.kind === 'drill' ? KIND_LABEL[about.kind] : KIND_TITLE[about.kind]);
  return (
    <Modal visible transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={closePaywall} accessibilityLabel={tr('Gói Premium')}>
      <View style={[st.back, wide && { justifyContent: 'center', padding: 24 }]}>
        {/* Bấm ra ngoài cũng đóng; trình đọc màn hình và bàn phím dùng nút X */}
        <Pressable style={StyleSheet.absoluteFill} onPress={closePaywall} accessible={false} tabIndex={-1} />
        <View style={[st.sheet, { maxHeight: height * 0.9 }, wide && { borderRadius: 22 }]}>
          <View style={st.top}>
            <Image source={('photo' in about && about.photo) || lessonPhoto(PHOTO[about.kind])} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={st.shade} />
            <View style={st.badge}>
              <Ionicons name="lock-closed" size={13} color={colors.green} />
              <Text style={st.badgeText}>{[KIND_LABEL[about.kind], 'level' in about && about.level].filter(Boolean).join(' · ')}</Text>
            </View>
            <Pressable onPress={closePaywall} accessibilityRole="button" accessibilityLabel={tr('Đóng')} style={({ pressed }) => [st.close, pressed && { opacity: 0.7 }]}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={[st.body, { paddingBottom: 20 + insets.bottom }]}>
            <Text style={st.title} accessibilityRole="header">{title}</Text>
            {!!about.goal && <Text style={st.goal}>{about.goal}</Text>}
            <Text style={st.head}>{tr('Với Premium, bạn có')}</Text>
            {BENEFITS[about.kind].map((b) => (
              <View key={b} style={st.benefit}>
                <Ionicons name="checkmark-circle" size={22} color={colors.gold} />
                <Text style={st.text}>{b}</Text>
              </View>
            ))}
            <Pressable onPress={() => setCompare(!compare)} accessibilityRole="button" accessibilityState={{ expanded: compare }} style={st.link}>
              <Text style={st.linkText}>{tr('So sánh Free và Premium')}</Text>
              <Ionicons name={compare ? 'chevron-up' : 'chevron-down'} size={18} color="#F0D48A" />
            </Pressable>
            {compare && (
              <View style={st.table}>
                {COMPARE().map((r) => (
                  <View key={r.name} style={st.row}>
                    <Text style={st.name}>{r.name}</Text>
                    <View style={st.cols}>
                      <View style={{ flex: 1 }}>
                        <Text style={st.col}>Free</Text>
                        <Text style={st.cell}>{r.free}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[st.col, { color: '#8A6A1C' }]}>Premium</Text>
                        <Text style={st.cell}>{r.premium}</Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
            {plans.length > 0 && (
              <View style={st.table}>
                {plans.map((p) => (
                  <View key={`${p.market}${p.months}`} style={st.row}>
                    <View style={st.cols}>
                      <Text style={[st.name, { flex: 1 }]}>{`${planName(p.months)} · ${p.market === 'VN' ? tr('Chuyển khoản') : tr('Thẻ quốc tế')}`}</Text>
                      {p.promo && <Text style={[st.cell, { textDecorationLine: 'line-through' }]}>{money(p.list, p.currency)}</Text>}
                      <Text style={st.name}>{money(p.amount, p.currency)}</Text>
                    </View>
                    {p.promo && <Text style={st.cell}>{p.promo.first ? tr('Giảm {0}% cho lần mua đầu, đến hết {1}', offPercent(p.list, p.amount), dateText(lastDay(p.promo.ends))) : tr('Giảm {0}%, đến hết {1}', offPercent(p.list, p.amount), dateText(lastDay(p.promo.ends)))}</Text>}
                  </View>
                ))}
              </View>
            )}
            {!full && <Text style={st.small}>{plans.length > 0 ? tr('Trả một lần, không tự gia hạn. Hết hạn thì về Free, dữ liệu của bạn vẫn còn.') : canBuy ? tr('Premium chưa mở bán. Kết quả và ghi chú cũ của bạn vẫn được giữ.') : tr('Kết quả và ghi chú cũ của bạn vẫn được giữ.')}</Text>}
            {plans.length > 0 && (
              <Pressable onPress={choose} accessibilityRole="button" style={({ pressed }) => [st.button, { backgroundColor: '#F0D48A' }, pressed && { opacity: 0.85 }]}>
                <Text style={st.buttonText}>{tr('Nâng cấp Premium')}</Text>
              </Pressable>
            )}
            {trial && (
              <>
                <Pressable onPress={tryIt} disabled={busy} accessibilityRole="button" style={({ pressed }) => [st.button, { backgroundColor: plans.length ? 'transparent' : '#F0D48A', borderWidth: 1, borderColor: '#F0D48A' }, (pressed || busy) && { opacity: 0.7 }]}>
                  <Text style={[st.buttonText, plans.length > 0 && { color: '#F0D48A' }]}>{tr('Dùng thử {0} ngày miễn phí', offer.trial.days)}</Text>
                </Pressable>
                <Text style={st.small}>{tr('Không cần thẻ, không tự thu tiền. Mỗi tài khoản một lần.')}</Text>
              </>
            )}
            {offer?.trial.state === 'unverified' && <Text style={st.small}>{tr('Muốn dùng thử {0} ngày, hãy đăng nhập bằng Google hoặc Apple.', offer.trial.days)}</Text>}
            {!!error && <Text style={st.small} accessibilityRole="alert">{error}</Text>}
            <Pressable onPress={closePaywall} accessibilityRole="button" style={({ pressed }) => [st.button, pressed && { opacity: 0.85 }]}>
              <Text style={st.buttonText}>{full ? tr('Đóng') : tr('Tiếp tục dùng Free')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(8,24,16,0.6)' },
  sheet: { width: '100%', maxWidth: 560, backgroundColor: colors.green, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  top: { height: 132 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,40,24,0.35)' },
  badge: { position: 'absolute', left: 18, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F0D48A', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 13, fontWeight: '800', color: colors.green },
  close: { position: 'absolute', right: 10, top: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  body: { padding: 18, gap: 10 },
  title: { fontSize: 23, lineHeight: 30, fontWeight: '800', color: '#FBF6E9' },
  goal: { fontSize: 15, lineHeight: 22, color: '#D7EBDD' },
  head: { fontSize: 15, fontWeight: '800', color: '#F0D48A', marginTop: 4 },
  benefit: { flexDirection: 'row', gap: 10 },
  text: { flex: 1, fontSize: 16, lineHeight: 23, color: '#FBF6E9' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  linkText: { fontSize: 15, fontWeight: '700', color: '#F0D48A', textDecorationLine: 'underline' },
  table: { backgroundColor: '#FBF6E9', borderRadius: radius, paddingHorizontal: 14 },
  row: { paddingVertical: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: '#E6DFCB' },
  name: { fontSize: 15, fontWeight: '800', color: colors.green },
  cols: { flexDirection: 'row', gap: 14 },
  col: { fontSize: 13, fontWeight: '800', color: colors.muted },
  cell: { fontSize: 14, lineHeight: 20, color: colors.ink },
  small: { fontSize: 14, lineHeight: 20, color: '#D7EBDD' },
  button: { minHeight: 50, borderRadius: 25, backgroundColor: '#FBF6E9', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontSize: 16, fontWeight: '800', color: colors.green },
});
