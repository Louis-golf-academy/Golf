import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Check, Empty, ErrorText, LoadPage, Radio, ui } from '../components/social/ui';
import { useAuth } from '../lib/auth';
import { canBuy, createOrder, loadOffer } from '../lib/billing';
import { lastDay, money, offPercent, perMonth, planName, type Market, type Offer, type Plan } from '../lib/billingRules.ts';
import { BENEFITS } from '../lib/premiumRules.ts';
import { useAction, useLoad } from '../lib/social';
import { dateText } from '../lib/socialRules.ts';
import { colors } from '../lib/theme';
import { track } from '../lib/track';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Chọn gói và xác nhận trước khi trả tiền. Chỉ bản web có giá; app Android chỉ nói quyền lợi */
export default function Plans() {
  useLang();
  const offer = useLoad(loadOffer);
  if (!canBuy) return <View style={ui.page}><Benefits /></View>;
  return <LoadPage from={offer}>{(o) => (o.plans.length ? <Choose offer={o} reload={offer.reload} /> : <><Empty icon="time-outline" title={tr('Premium chưa mở bán')} text={tr('Kết quả và ghi chú của bạn vẫn được giữ.')} /><Benefits /></>)}</LoadPage>;
}

function Benefits() {
  return (
    <View style={ui.card}>
      <Text style={ui.head}>{tr('Với Premium, bạn có')}</Text>
      {BENEFITS.plan.map((b) => <Text key={b} style={ui.text}>• {b}</Text>)}
    </View>
  );
}

const PAY: Record<Market, { title: string; note: string }> = {
  VN: { get title() { return tr('Chuyển khoản ngân hàng Việt Nam'); }, get note() { return tr('Quét mã VietQR, trả bằng đồng'); } },
  INTL: { get title() { return tr('Thẻ quốc tế'); }, get note() { return tr('Trả bằng đô la Mỹ qua Polar'); } },
};

function Choose({ offer, reload }: { offer: Offer; reload: () => void }) {
  const { user } = useAuth();
  const markets = [...new Set(offer.plans.map((p) => p.market))];
  const [market, setMarket] = useState<Market | null>(markets.length === 1 ? markets[0] : null);
  const [months, setMonths] = useState<number | null>(null);
  const [agreed, setAgreed] = useState(false);
  const { busy, error, run } = useAction();
  // Một khóa cho mỗi lựa chọn: bấm lại vì mất mạng thì máy chủ trả đúng đơn cũ
  const key = useRef<{ plan: string; id: string } | null>(null);
  const plans = offer.plans.filter((p) => p.market === market);
  const plan = plans.find((p) => p.months === months) ?? null;

  const buy = (p: Plan) =>
    run(async () => {
      const same = `${p.market}/${p.months}/${p.amount}/${offer.terms}`;
      if (key.current?.plan !== same) key.current = { plan: same, id: Crypto.randomUUID() };
      track('checkout_start', { category: p.market, count: p.months });
      const order = await createOrder(p, offer.terms, key.current.id);
      key.current = null;
      router.replace({ pathname: '/order', params: { id: order.id } });
    }).then((ok) => {
      if (ok) return;
      track('purchase_failed', { category: p.market, count: p.months });
      reload();
    });

  return (
    <>
      {offer.preview && <View style={[ui.card, { backgroundColor: colors.warn }]}><Text style={ui.text}>{tr('Chưa mở bán. Chỉ quản trị viên thấy trang này để trả thử.')}</Text></View>}
      <Benefits />
      {markets.length > 1 && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('1. Bạn trả bằng cách nào?')}</Text>
          {markets.map((m) => <Radio key={m} on={market === m} title={PAY[m].title} note={PAY[m].note} onPress={() => { setMarket(m); setMonths(null); setAgreed(false); }} />)}
        </View>
      )}
      {!!market && (
        <View style={ui.card}>
          <Text style={ui.head}>{markets.length > 1 ? tr('2. Chọn thời hạn') : tr('Chọn thời hạn')}</Text>
          <Text style={ui.muted}>{tr('Các gói cùng quyền lợi, chỉ khác thời hạn.')}</Text>
          {plans.map((p) => <PlanCard key={p.months} plan={p} on={p === plan} onPress={() => { setMonths(p.months); setAgreed(false); track('plan_select', { category: p.market, count: p.months }); }} />)}
        </View>
      )}
      {plan && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Xác nhận')}</Text>
          <Line name={tr('Gói')} value={`Premium ${planName(plan.months)}`} />
          <Line name={tr('Giá niêm yết')} value={money(plan.list, plan.currency)} />
          {plan.promo && <Line name={plan.promo.name} value={`-${money(plan.list - plan.amount, plan.currency)}`} />}
          <Line strong name={tr('Tổng phải trả')} value={money(plan.amount, plan.currency)} />
          {plan.market === 'INTL' && <Text style={ui.muted}>{tr('Thuế theo nước của bạn, nếu có, hiện ở trang của Polar trước khi bạn trả.')}</Text>}
          <Text style={ui.muted}>{tr('Trả một lần, không tự gia hạn. Hết hạn thì về Free, dữ liệu của bạn vẫn còn.')}</Text>
          {plan.promo?.first && <Text style={ui.muted}>{tr('Ưu đãi chỉ tính cho lần mua đầu tiên. Lần sau theo giá niêm yết: {0}.', money(plan.list, plan.currency))}</Text>}
          <Check on={agreed} onPress={() => setAgreed(!agreed)} title={tr('Tôi đã đọc và đồng ý với chính sách mua gói và hoàn tiền.')} />
          <Btn small quiet text={tr('Đọc chính sách mua gói')} onPress={() => router.push('/policy')} />
          <ErrorText text={error} />
          {user ? (
            <Btn text={busy ? tr('Đang tạo đơn…') : tr('Thanh toán {0}', money(plan.amount, plan.currency))} disabled={!agreed || busy} onPress={() => buy(plan)} />
          ) : (
            <Btn text={tr('Đăng nhập để mua')} onPress={() => router.push('/sign-in')} />
          )}
        </View>
      )}
    </>
  );
}

const Line = ({ name, value, strong = false }: { name: string; value: string; strong?: boolean }) => (
  <View style={st.line}>
    <Text style={[strong ? ui.strong : ui.text, { flex: 1 }]}>{name}</Text>
    <Text style={strong ? st.total : ui.text}>{value}</Text>
  </View>
);

function PlanCard({ plan, on, onPress }: { plan: Plan; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} style={[st.plan, on && { borderColor: colors.green, backgroundColor: colors.greenSoft }]}>
      <View style={st.line}>
        <Text style={[ui.strong, { flex: 1 }]}>{planName(plan.months)}</Text>
        {plan.promo && <Text style={st.old}>{money(plan.list, plan.currency)}</Text>}
        <Text style={st.total}>{money(plan.amount, plan.currency)}</Text>
      </View>
      {plan.months > 1 && <Text style={ui.muted}>{tr('Khoảng {0} mỗi tháng', perMonth(plan))}</Text>}
      {plan.promo && <Text style={st.promo}>{tr('{0}: giảm {1}%, đến hết {2}', plan.promo.name, offPercent(plan.list, plan.amount), dateText(lastDay(plan.promo.ends)))}</Text>}
    </Pressable>
  );
}

const st = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  total: { fontSize: 18, lineHeight: 25, fontWeight: '800', color: colors.green },
  old: { fontSize: 14, color: colors.muted, textDecorationLine: 'line-through' },
  plan: { borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, padding: 14, gap: 4 },
  promo: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: '#8A4B08' },
});
