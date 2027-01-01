import { useState } from 'react';
import { Text, View } from 'react-native';
import { Field } from '../components/Field';
import { Btn, Check, ErrorText, LoadPage, Radio, Section, ui } from '../components/social/ui';
import { currencyOf, cut, lastDay, MISSING, money, offPercent, parseMoney, planName, promoState, STATUS, type AdminBilling, type Bank, type Flags, type Market, type Promo, type Seller } from '../lib/billingRules.ts';
import { confirmDestructive } from '../lib/confirm';
import { useAction, useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { dateText } from '../lib/socialRules.ts';
import { colors } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const load = () => rpc<AdminBilling>('admin_billing_get');
const MARKETS: Market[] = ['VN', 'INTL'];
const MONTHS = [1, 3, 6, 12];
const DAY = 86_400_000;
const marketName = (m: Market) => (m === 'VN' ? tr('Việt Nam') : tr('Quốc tế'));
type Save = (name: string, args: Record<string, unknown>) => Promise<boolean>;

/** Giá, khuyến mãi, dùng thử, điều kiện mở bán và đơn hàng. Máy chủ kiểm tra quyền và ghi lịch sử */
export default function AdminBillingScreen() {
  useLang();
  const data = useLoad(load);
  const { busy, error, run } = useAction();
  const save: Save = (name, args) => run(async () => data.set(await rpc<AdminBilling>(name, args)));
  return (
    <LoadPage from={data}>
      {(d) => (
        <View style={{ gap: 12, opacity: busy ? 0.6 : 1 }}>
          <ErrorText text={error} />
          <Switches d={d} save={save} />
          <Section title={tr('Bảng giá')} />
          {MARKETS.map((m) => (
            <View key={m} style={ui.card}>
              <Text style={ui.head}>{`${marketName(m)} (${currencyOf(m)})`}</Text>
              {MONTHS.map((n) => <PriceRow key={`${n}/${d.prices.find((p) => p.market === m && p.months === n)?.amount}`} market={m} months={n} now={d.prices.find((p) => p.market === m && p.months === n)} save={save} />)}
            </View>
          ))}
          <Promos d={d} save={save} />
          <Orders d={d} save={save} />
          <Texts key={JSON.stringify([d.flags.seller, d.flags.bank, d.flags.polar_product, d.flags.terms_version])} flags={d.flags} save={save} />
          <Section title={tr('Lịch sử sửa')} />
          <View style={ui.card}>
            {d.log.length === 0 && <Text style={ui.muted}>{tr('Chưa có thay đổi nào.')}</Text>}
            {d.log.map((l, i) => <Text key={i} style={ui.muted}>{`${dateText(l.at)} · ${l.what} · ${JSON.stringify(l.before ?? '-').slice(0, 160)} → ${JSON.stringify(l.after).slice(0, 160)}`}</Text>)}
          </View>
        </View>
      )}
    </LoadPage>
  );
}

const CHECKS = ['legal', 'accounting', 'security', 'payment'];
function Switches({ d, save }: { d: AdminBilling; save: Save }) {
  const f = d.flags;
  const [days, setDays] = useState(String(f.trial_days));
  const flags = (p: Partial<Flags>) => save('admin_billing_flags', { p });
  return (
    <>
      <View style={[ui.card, { backgroundColor: f.selling ? colors.greenSoft : colors.warn }]}>
        <Text style={ui.head}>{f.selling ? tr('Đang mở bán trên web') : tr('Chưa mở bán')}</Text>
        <Text style={ui.text}>{f.selling ? tr('Mọi người thấy giá và mua được.') : tr('Chỉ quản trị viên thấy giá và tạo được đơn để trả thử.')}</Text>
        {CHECKS.map((c) => <Check key={c} on={!!f.checks[c]} title={MISSING(`check_${c}`)} onPress={() => flags({ checks: { ...f.checks, [c]: !f.checks[c] } })} />)}
        {d.missing.filter((m) => !m.startsWith('check_')).map((m) => <Text key={m} style={ui.muted}>{tr('Còn thiếu: {0}', MISSING(m))}</Text>)}
        {f.selling ? (
          <Btn danger quiet text={tr('Ngừng bán')} onPress={() => flags({ selling: false })} />
        ) : (
          <Btn text={tr('Mở bán')} disabled={d.missing.length > 0} onPress={() => confirmDestructive(tr('Mở bán?'), tr('Từ lúc này người dùng trả tiền thật được.'), tr('Mở bán'), () => flags({ selling: true }))} />
        )}
      </View>
      <View style={ui.card}>
        <Text style={ui.head}>{tr('Dùng thử')}</Text>
        <Check on={f.trial_on} title={tr('Cho dùng thử Premium')} note={tr('Mỗi tài khoản Google hoặc Apple một lần. Đã có {0} lượt.', d.trials)} onPress={() => flags({ trial_on: !f.trial_on })} />
        <Field label={tr('Số ngày dùng thử')} value={days} onChangeText={setDays} keyboardType="number-pad" />
        {days !== String(f.trial_days) && <Btn small text={tr('Lưu')} disabled={!/^\d{1,2}$/.test(days)} onPress={() => flags({ trial_days: Number(days) })} />}
      </View>
    </>
  );
}

/** Ô nhập số tiền dùng dạng người dùng quen gõ, không có ký hiệu tiền */
const typed = (n: number, m: Market) => money(n, currencyOf(m)).replace(/[đ$]|\s?(USD|VND)/g, '');
function PriceRow({ market, months, now, save }: { market: Market; months: number; now?: { amount: number; visible: boolean }; save: Save }) {
  const was = now ? typed(now.amount, market) : '';
  const [text, setText] = useState(was);
  const amount = parseMoney(text, currencyOf(market));
  const set = (visible: boolean) => save('admin_billing_price', { p_market: market, p_months: months, p_amount: amount, p_visible: visible });
  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
      <Field label={planName(months)} value={text} onChangeText={setText} placeholder={tr('Chưa có giá')} keyboardType="decimal-pad" />
      {text !== was && <Btn small text={amount ? tr('Lưu giá {0}', money(amount, currencyOf(market))) : tr('Giá chưa đúng')} disabled={!amount} onPress={() => set(now?.visible ?? false)} />}
      {now && text === was && <Check on={now.visible} title={tr('Hiện trong danh sách bán')} onPress={() => set(!now.visible)} />}
    </View>
  );
}

const KINDS: { key: Promo['kind']; label: string }[] = [
  { key: 'percent', get label() { return tr('Giảm theo %'); } },
  { key: 'amount', get label() { return tr('Giảm số tiền'); } },
  { key: 'final', get label() { return tr('Giá cuối cùng'); } },
];
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

function Promos({ d, save }: { d: AdminBilling; save: Save }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Section title={tr('Khuyến mãi')} />
      {d.promos.map((p) => {
        const list = d.prices.find((x) => x.market === p.market && x.months === p.months)?.amount;
        const c = currencyOf(p.market);
        return (
          <View key={p.id} style={ui.card}>
            <Text style={ui.strong}>{`${p.name} · ${marketName(p.market)} · ${planName(p.months)}`}</Text>
            {!!list && <Text style={ui.text}>{tr('{0} còn {1}, giảm {2}%', money(list, c), money(cut(list, p.kind, p.value), c), offPercent(list, cut(list, p.kind, p.value)))}</Text>}
            <Text style={ui.muted}>{`${promoState(p)} · ${dateText(p.starts_at)} - ${dateText(lastDay(p.ends_at))} · ${p.first_only ? tr('Chỉ lần mua đầu') : tr('Mọi lần mua')} · ${tr('{0} lượt đã dùng', p.used)}${p.max_uses ? ` / ${p.max_uses}` : ''}`}</Text>
            <Btn small quiet danger={p.active} text={p.active ? tr('Tạm dừng') : tr('Kích hoạt')} onPress={() => save('admin_billing_promo', { p: { id: p.id, active: !p.active } })} />
          </View>
        );
      })}
      {adding ? <NewPromo d={d} save={save} onDone={() => setAdding(false)} /> : <Btn quiet icon="add" text={tr('Thêm khuyến mãi')} onPress={() => setAdding(true)} />}
    </>
  );
}

function NewPromo({ d, save, onDone }: { d: AdminBilling; save: Save; onDone: () => void }) {
  const [name, setName] = useState('');
  const [plan, setPlan] = useState(d.prices[0]);
  const [kind, setKind] = useState<Promo['kind']>('final');
  const [value, setValue] = useState('');
  const [start, setStart] = useState(today());
  const [days, setDays] = useState('90');
  const [uses, setUses] = useState('');
  const [first, setFirst] = useState(true);
  if (!plan) return <Text style={ui.muted}>{tr('Hãy nhập giá trước.')}</Text>;
  const c = currencyOf(plan.market);
  const n = kind === 'percent' ? (/^[1-9]\d?$/.test(value) ? Number(value) : null) : parseMoney(value, c);
  const from = Date.parse(`${start}T00:00:00+07:00`);
  const final = n ? cut(plan.amount, kind, n) : null;
  const ok = !!final && final < plan.amount && name.trim().length >= 2 && !Number.isNaN(from) && /^[1-9]\d{0,2}$/.test(days) && /^\d*$/.test(uses);
  const send = (active: boolean) =>
    save('admin_billing_promo', { p: { name: name.trim(), market: plan.market, months: plan.months, kind, value: n, first_only: first, starts_at: new Date(from).toISOString(), ends_at: new Date(from + Number(days) * DAY).toISOString(), max_uses: uses ? Number(uses) : null, active } }).then((done) => done && onDone());
  return (
    <View style={ui.card}>
      <Text style={ui.head}>{tr('Thêm khuyến mãi')}</Text>
      <Field label={tr('Tên hiện cho người mua')} value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />
      <Text style={ui.strong}>{tr('Áp dụng cho gói')}</Text>
      {d.prices.map((p) => <Radio key={`${p.market}${p.months}`} on={p.market === plan.market && p.months === plan.months} title={`${marketName(p.market)} · ${planName(p.months)}`} note={money(p.amount, currencyOf(p.market))} onPress={() => { setPlan(p); setValue(''); }} />)}
      <Text style={ui.strong}>{tr('Kiểu giảm')}</Text>
      {KINDS.map((k) => <Radio key={k.key} on={kind === k.key} title={k.label} onPress={() => { setKind(k.key); setValue(''); }} />)}
      <Field label={kind === 'percent' ? tr('Số % giảm') : tr('Số tiền ({0})', c)} value={value} onChangeText={setValue} keyboardType="decimal-pad" />
      {!!final && <Text style={ui.text}>{final < plan.amount ? tr('{0} còn {1}, giảm {2}%', money(plan.amount, c), money(final, c), offPercent(plan.amount, final)) : tr('Giá ưu đãi phải thấp hơn giá niêm yết.')}</Text>}
      <Field label={tr('Ngày bắt đầu (năm-tháng-ngày, giờ Việt Nam)')} value={start} onChangeText={setStart} />
      <Field label={tr('Kéo dài bao nhiêu ngày')} value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Field label={tr('Giới hạn số lượt, bỏ trống là không giới hạn')} value={uses} onChangeText={setUses} keyboardType="number-pad" />
      <Check on={first} title={tr('Chỉ cho lần mua đầu tiên')} onPress={() => setFirst(!first)} />
      <Btn text={tr('Kích hoạt')} disabled={!ok} onPress={() => send(true)} />
      <Btn quiet text={tr('Lưu nháp')} disabled={!ok} onPress={() => send(false)} />
      <Btn quiet text={tr('Hủy')} onPress={onDone} />
    </View>
  );
}

const NOTE = (note: string): string => ({ short: tr('Chuyển thiếu tiền'), promo_used: tr('Đã dùng ưu đãi ở đơn khác'), no_user: tr('Tài khoản đã xóa'), currency: tr('Sai loại tiền'), extra: tr('Trả thừa cho đơn đã xong'), no_order: tr('Không khớp đơn nào'), refund_part: tr('Hoàn một phần') })[note] ?? note;
function Orders({ d, save }: { d: AdminBilling; save: Save }) {
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const act = (id: string, action: string) => save('admin_billing_order', { p_id: id, p_action: action, p_reason: reason }).then((ok) => ok && setOpen(null));
  return (
    <>
      <Section title={tr('Đơn hàng')} />
      {d.orders.length === 0 && <View style={ui.card}><Text style={ui.muted}>{tr('Chưa có đơn nào.')}</Text></View>}
      {d.orders.map((o) => (
        <View key={o.id} style={[ui.card, o.status === 'review' && { backgroundColor: colors.warn }]}>
          <Text style={ui.strong}>{`${o.code} · ${money(o.amount, o.currency)}`}</Text>
          <Text style={ui.text}>{`${o.who ?? tr('Tài khoản đã xóa')} · ${planName(o.months)} · ${STATUS[o.status]}`}</Text>
          <Text style={ui.muted}>{[dateText(o.created), o.received ? tr('Đã nhận {0}', money(o.received, o.currency)) : '', o.note ? NOTE(o.note) : '', o.ref].filter(Boolean).join(' · ')}</Text>
          {open === o.id ? (
            <>
              <Field label={tr('Lý do (bắt buộc)')} value={reason} onChangeText={setReason} autoCapitalize="sentences" />
              {!o.paid && o.status !== 'refunded' && <Btn small text={tr('Xác nhận đã nhận tiền, mở Premium')} disabled={reason.trim().length < 3} onPress={() => act(o.id, 'confirm')} />}
              {(o.status === 'paid' || o.status === 'review') && <Btn small quiet danger text={tr('Ghi nhận đã hoàn tiền')} disabled={reason.trim().length < 3} onPress={() => act(o.id, 'refund')} />}
              <Text style={ui.muted}>{tr('Nút hoàn tiền chỉ ghi sổ và trừ hạn. Bạn tự chuyển trả tiền ở ngân hàng hoặc ở trang Polar.')}</Text>
            </>
          ) : (
            o.status !== 'refunded' && <Btn small quiet text={tr('Xử lý')} onPress={() => { setOpen(o.id); setReason(''); }} />
          )}
        </View>
      ))}
      {d.stray.length > 0 && (
        <View style={[ui.card, { backgroundColor: colors.warn }]}>
          <Text style={ui.head}>{tr('Tiền về cần đối chiếu')}</Text>
          {d.stray.map((e) => <Text key={e.provider + e.event_id} style={ui.text}>{`${dateText(e.at)} · ${money(e.amount, e.currency === 'VND' ? 'VND' : 'USD')} · ${e.code ?? e.event_id} · ${NOTE(e.result)}`}</Text>)}
        </View>
      )}
    </>
  );
}

const SELLER: (keyof Seller)[] = ['name', 'address', 'tax', 'email', 'phone', 'refund'];
function Texts({ flags: f, save }: { flags: Flags; save: Save }) {
  const [seller, setSeller] = useState<Seller>(f.seller);
  const [bank, setBank] = useState<Bank>(f.bank);
  const [polar, setPolar] = useState(f.polar_product ?? '');
  const [terms, setTerms] = useState(f.terms_version);
  return (
    <>
      <Section title={tr('Người bán và nơi nhận tiền')} />
      <View style={ui.card}>
        <Text style={ui.muted}>{tr('Khóa bí mật của SePay và Polar không nhập ở đây. Cách cài nằm trong HUONG_DAN.md.')}</Text>
        {SELLER.map((k) => <Field key={k} label={MISSING(`seller_${k}`)} value={seller[k] ?? ''} onChangeText={(t) => setSeller({ ...seller, [k]: t })} autoCapitalize="sentences" />)}
        <Field label={tr('Ngân hàng (mã VietQR, ví dụ Vietcombank)')} value={bank.bank ?? ''} onChangeText={(t) => setBank({ ...bank, bank: t })} />
        <Field label={tr('Số tài khoản')} value={bank.acc ?? ''} onChangeText={(t) => setBank({ ...bank, acc: t })} />
        <Field label={tr('Tên chủ tài khoản')} value={bank.name ?? ''} onChangeText={(t) => setBank({ ...bank, name: t })} autoCapitalize="characters" />
        <Field label={MISSING('polar')} value={polar} onChangeText={setPolar} />
        <Field label={tr('Phiên bản điều khoản, tăng khi sửa chính sách')} value={terms} onChangeText={setTerms} />
        <Btn text={tr('Lưu')} disabled={!terms.trim()} onPress={() => save('admin_billing_flags', { p: { seller, bank, polar_product: polar, terms_version: terms.trim() } })} />
      </View>
    </>
  );
}
