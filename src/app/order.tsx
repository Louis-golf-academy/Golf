import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Btn, ErrorText, LoadPage, ui } from '../components/social/ui';
import { useAcademy } from '../lib/academy';
import { canBuy, cancelOrder, lastPlace, loadOrder } from '../lib/billing';
import { money, planName, qrUrl, STATUS, type Order } from '../lib/billingRules.ts';
import { confirmDestructive } from '../lib/confirm';
import { useAction, useLoad } from '../lib/social';
import { cardPage } from '../lib/socialApi';
import { dateText } from '../lib/socialRules.ts';
import { colors } from '../lib/theme';
import { track } from '../lib/track';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const CHECK_MS = 6_000;
const two = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => `${two(new Date(iso).getHours())}:${two(new Date(iso).getMinutes())} ${dateText(iso)}`;

/** Một đơn mua: hướng dẫn trả tiền, tự chuyển sang biên nhận khi máy chủ nhận được tiền */
export default function OrderScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [done, setDone] = useState(false);
  const order = useLoad(useCallback(() => loadOrder(id).then((o) => (setDone(o.status !== 'pending' && o.status !== 'review'), o)), [id]), done ? undefined : CHECK_MS);
  const { refresh } = useAcademy();
  const status = order.data?.status;
  const before = useRef(status);
  useEffect(() => {
    if (status === 'paid') {
      refresh();
      if (before.current && before.current !== 'paid') track('purchase_success', { category: order.data?.market, count: order.data?.months });
    }
    before.current = status;
  }, [status, refresh, order.data]);
  return <LoadPage from={order}>{(o) => <Body order={o} set={order.set} />}</LoadPage>;
}

function Body({ order: o, set }: { order: Order; set: (o: Order) => void }) {
  const { busy, error, run } = useAction();
  const [copied, setCopied] = useState('');
  const waiting = o.status === 'pending';
  const copy = (text: string) => globalThis.navigator?.clipboard?.writeText(text).then(() => setCopied(text), () => {});
  const row = (name: string, value: string, canCopy?: string) => (
    <View style={st.row}>
      <View style={{ flex: 1 }}>
        <Text style={ui.muted}>{name}</Text>
        <Text style={ui.strong} selectable>{value}</Text>
      </View>
      {!!canCopy && canBuy && <Btn small quiet text={copied === canCopy ? tr('Đã chép') : tr('Chép')} onPress={() => copy(canCopy)} />}
    </View>
  );

  return (
    <>
      {o.status === 'paid' && (
        <View style={ui.green}>
          <Text style={[ui.big, { color: '#fff' }]}>{tr('Premium đã mở')}</Text>
          <Text style={ui.onGreen}>{tr('Dùng được đến {0}.', dateText(o.to!))}</Text>
          <Btn quiet text={tr('Học tiếp')} onPress={async () => router.replace((await lastPlace()) as '/learn')} />
        </View>
      )}
      {o.status === 'review' && <View style={[ui.card, { backgroundColor: colors.warn }]}><Text style={ui.text}>{tr('Đã nhận {0}. Học viện đang kiểm tra đơn này và sẽ xử lý. Bạn có thể chuyển thêm phần còn thiếu với cùng nội dung.', money(o.received, o.currency))}</Text></View>}

      {canBuy && waiting && o.market === 'INTL' && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Trả bằng thẻ')}</Text>
          <Text style={ui.text}>{tr('Trang của Polar sẽ mở để bạn nhập thẻ. Học viện không nhận số thẻ của bạn.')}</Text>
          <ErrorText text={error} />
          <Btn text={busy ? tr('Đang mở…') : tr('Mở trang trả thẻ')} disabled={busy} onPress={() => run(async () => { window.location.assign((await cardPage(o.id)).url); })} />
          <Text style={ui.muted}>{tr('Vừa trả xong? Trang này tự cập nhật sau ít giây.')}</Text>
        </View>
      )}
      {canBuy && o.market === 'VN' && o.bank && (waiting || (o.status === 'review' && o.received < o.amount)) && (
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Quét mã bằng app ngân hàng')}</Text>
          <Image source={{ uri: qrUrl(o) }} style={st.qr} contentFit="contain" accessibilityLabel={tr('Mã VietQR của đơn {0}', o.code)} />
          <Text style={ui.muted}>{tr('Hoặc chuyển khoản tay, giữ đúng nội dung để app tự nhận ra đơn:')}</Text>
          {row(tr('Ngân hàng'), o.bank.bank ?? '')}
          {row(tr('Số tài khoản'), `${o.bank.acc ?? ''} (${o.bank.name ?? ''})`, o.bank.acc)}
          {row(tr('Số tiền'), money(o.amount - o.received, o.currency), String(o.amount - o.received))}
          {row(tr('Nội dung'), o.code, o.code)}
          <Text style={ui.muted}>{tr('Trang này tự cập nhật khi tiền về, thường trong vài phút. Bạn có thể đóng app, Premium vẫn mở.')}</Text>
        </View>
      )}

      <View style={ui.card}>
        <Text style={ui.head}>{o.status === 'paid' || o.status === 'refunded' ? tr('Biên nhận') : tr('Đơn mua')}</Text>
        {row(tr('Mã đơn'), o.code)}
        {row(tr('Trạng thái'), STATUS[o.status])}
        {row(tr('Gói'), `Premium ${planName(o.months)}`)}
        {o.promo && row(tr('Giá niêm yết'), money(o.list, o.currency))}
        {row(o.promo ? tr('Giá sau ưu đãi "{0}"', o.promo) : tr('Giá'), money(o.amount, o.currency))}
        {o.paid && row(tr('Thanh toán lúc'), when(o.paid))}
        {o.from && o.to && row(tr('Thời hạn'), `${dateText(o.from)} - ${dateText(o.to)}`)}
        {waiting && row(tr('Trả trước'), when(o.expires))}
        {canBuy && !!o.paid && <Btn small quiet icon="print-outline" text={tr('In hoặc lưu PDF')} onPress={() => window.print()} />}
        {canBuy && <Btn small quiet text={tr('Chính sách mua gói và hoàn tiền')} onPress={() => router.push('/policy')} />}
      </View>

      {canBuy && (o.status === 'expired' || o.status === 'canceled') && <Btn text={tr('Chọn gói lại')} onPress={() => router.replace('/plans')} />}
      {waiting && <Btn quiet danger text={tr('Hủy đơn')} disabled={busy} onPress={() => confirmDestructive(tr('Hủy đơn?'), tr('Chỉ hủy khi bạn chưa chuyển tiền. Nếu đã chuyển, hãy đợi thêm vài phút.'), tr('Hủy đơn'), () => run(async () => set(await cancelOrder(o.id))))} />}
    </>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qr: { width: 240, height: 240, alignSelf: 'center', backgroundColor: '#fff' },
});
