// Bán gói trên web, hàm thuần (test: npm run test:billing). Giá, kỳ hạn và ưu đãi luôn lấy từ máy chủ, không viết ở đây.
import { lang, tr } from '../i18n/core.ts';

export type Market = 'VN' | 'INTL';
export type Currency = 'VND' | 'USD';
export type Plan = { market: Market; months: number; currency: Currency; /** Giá niêm yết */ list: number; /** Giá phải trả */ amount: number; promo: { name: string; ends: string; first: boolean } | null };
export type Seller = Partial<Record<'name' | 'address' | 'tax' | 'email' | 'phone' | 'refund', string>>;
export type TrialState = 'off' | 'unverified' | 'used' | 'member' | 'available';
export type Offer = { selling: boolean; /** Quản trị viên xem trước khi chưa mở bán */ preview: boolean; terms: string; seller: Seller; trial: { state: TrialState; days: number }; plans: Plan[] };
export type Bank = Partial<Record<'bank' | 'acc' | 'name', string>>;
export type OrderStatus = 'pending' | 'paid' | 'review' | 'canceled' | 'refunded' | 'expired';
export type Order = { id: string; code: string; market: Market; months: number; currency: Currency; list: number; amount: number; promo: string | null; status: OrderStatus; received: number; created: string; expires: string; paid: string | null; from: string | null; to: string | null; bank: Bank | null };
export type MyPlan = { until: string | null; kind: 'free' | 'trial' | 'paid' | 'gift'; months: number | null; orders: Order[] };
export type Promo = { id: string; name: string; market: Market; months: number; kind: 'percent' | 'amount' | 'final'; value: number; first_only: boolean; starts_at: string; ends_at: string; max_uses: number | null; active: boolean; used: number };
export type Flags = { selling: boolean; trial_on: boolean; trial_days: number; order_hours: number; terms_version: string; seller: Seller; bank: Bank; polar_product: string | null; checks: Record<string, boolean> };
export type AdminBilling = {
  flags: Flags;
  missing: string[];
  prices: { market: Market; months: number; amount: number; visible: boolean }[];
  promos: Promo[];
  orders: (Order & { note: string | null; ref: string | null; who: string | null })[];
  stray: { provider: string; event_id: string; code: string | null; amount: number; currency: string; result: string; at: string }[];
  trials: number;
  log: { what: string; before: unknown; after: unknown; at: string }[];
};

/** Ưu đãi kết thúc lúc 0 giờ thì ngày cuối còn dùng được là hôm trước */
export const lastDay = (ends: string) => new Date(Date.parse(ends) - 1).toISOString();
export const currencyOf = (m: Market): Currency => (m === 'VN' ? 'VND' : 'USD');

/** VND đếm bằng đồng, USD đếm bằng cent */
export function money(n: number, c: Currency) {
  const sign = n < 0 ? '-' : '';
  const v = Math.abs(n);
  const group = (x: number, dot: string) => String(x).replace(/\B(?=(\d{3})+$)/g, dot);
  if (c === 'VND') return lang() === 'vi' ? `${sign}${group(v, '.')}đ` : `${sign}${group(v, ',')} VND`;
  const cents = String(v % 100).padStart(2, '0');
  return lang() === 'vi' ? `${sign}${group(Math.floor(v / 100), '.')},${cents} USD` : `${sign}$${group(Math.floor(v / 100), ',')}.${cents}`;
}
/** "123.000", "123000", "12,50", "12.5" thành số nguyên; sai thì null */
export function parseMoney(text: string, c: Currency): number | null {
  const t = text.replace(/[\sđ$]|USD|VND/gi, '');
  if (c === 'VND') return /^(\d+|\d{1,3}([.,]\d{3})+)$/.test(t) && Number(t.replace(/[.,]/g, '')) > 0 ? Number(t.replace(/[.,]/g, '')) : null;
  const m = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(t);
  const n = m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : 0;
  return n > 0 ? n : null;
}
/** Giống private.billing_cut trong billing.sql, để trang quản trị hiện trước; test so hai bản */
export const cut = (list: number, kind: Promo['kind'], value: number) => Math.min(list, Math.max(1, kind === 'percent' ? Math.round((list * (100 - value)) / 100) : kind === 'amount' ? list - value : value));
export const promoState = (p: Pick<Promo, 'active' | 'starts_at' | 'ends_at'>, now = Date.now()) => (!p.active ? tr('Đang tắt') : Date.parse(p.ends_at) <= now ? tr('Đã hết hạn') : Date.parse(p.starts_at) > now ? tr('Chưa tới ngày') : tr('Đang chạy'));
/** % giảm thực, tính từ giá cuối đã làm tròn */
export const offPercent = (list: number, amount: number) => {
  const p = Math.round(((list - amount) / list) * 1000) / 10;
  return lang() === 'vi' ? String(p).replace('.', ',') : String(p);
};
export const planName = (months: number) => (months === 12 ? tr('1 năm') : tr('{0} tháng', months));
/** Giá mỗi tháng của gói dài, làm tròn xuống đồng hoặc cent */
export const perMonth = (p: Pick<Plan, 'amount' | 'months' | 'currency'>) => money(Math.floor(p.amount / p.months), p.currency);

/** Ảnh mã VietQR có sẵn số tiền và nội dung, chỉ chứa tài khoản nhận và mã đơn */
export const qrUrl = (o: Pick<Order, 'bank' | 'amount' | 'received' | 'code'>) =>
  `https://vietqr.app/img?${new URLSearchParams({ acc: o.bank?.acc ?? '', bank: o.bank?.bank ?? '', amount: String(Math.max(0, o.amount - o.received)), des: o.code })}`;

export const STATUS: Record<OrderStatus, string> = {
  get pending() { return tr('Chờ thanh toán'); },
  get paid() { return tr('Đã thanh toán'); },
  get review() { return tr('Đang kiểm tra'); },
  get canceled() { return tr('Đã hủy'); },
  get refunded() { return tr('Đã hoàn tiền'); },
  get expired() { return tr('Quá hạn thanh toán'); },
};
export const MISSING = (key: string): string =>
  ({
    check_legal: tr('Pháp chế xác nhận thủ tục bán hàng và điều khoản'),
    check_accounting: tr('Kế toán xác nhận cách kê khai thuế và hóa đơn'),
    check_security: tr('Kiểm thử bảo mật và phân quyền đạt'),
    check_payment: tr('Đã trả thử và hoàn thử một đơn thật'),
    seller_name: tr('Tên pháp lý người bán'),
    seller_address: tr('Địa chỉ người bán'),
    seller_tax: tr('Mã số thuế hoặc số đăng ký kinh doanh'),
    seller_email: tr('Email hỗ trợ'),
    seller_phone: tr('Số điện thoại hỗ trợ'),
    seller_refund: tr('Thời gian trả lời yêu cầu hoàn tiền'),
    price: tr('Ít nhất một gói đang hiện'),
    bank: tr('Tài khoản ngân hàng nhận tiền'),
    polar: tr('Mã sản phẩm Polar cho gói quốc tế'),
  })[key] ?? key;
