// Nhận báo tiền từ SePay, Polar và mở trang trả thẻ. Hàm thuần, không gọi Deno, để test được: npm run test:billing
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<any>;
export type Env = { sepaySecret?: string; polarSecret?: string; polarToken?: string; polarApi?: string; site?: string };
export class BillingError extends Error {}

const enc = new TextEncoder();
const SKEW = 300;
/** Mã đơn trong nội dung chuyển khoản. Ngân hàng hay thêm chữ, dấu cách hoặc gạch ngang */
const CODE = /ALG[0-9A-F]{10}/;

async function hmac(key: Uint8Array, text: string) {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
/** So không lộ vị trí sai qua thời gian chạy */
export function same(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const fresh = (t: string | null, now: number) => !!t && /^\d{1,12}$/.test(t) && Math.abs(now / 1000 - Number(t)) <= SKEW;

export async function sepaySigned(h: Headers, body: string, secret: string, now = Date.now()) {
  const t = h.get('x-sepay-timestamp');
  return fresh(t, now) && same(h.get('x-sepay-signature') ?? '', `sha256=${hex(await hmac(enc.encode(secret), `${t}.${body}`))}`);
}
/** Standard Webhooks. Polar có hai cách dùng khóa: giải base64 phần sau whsec_, hoặc (bản cũ) lấy nguyên chuỗi */
export async function polarSigned(h: Headers, body: string, secret: string, now = Date.now()) {
  const [id, t] = [h.get('webhook-id'), h.get('webhook-timestamp')];
  if (!id || !fresh(t, now)) return false;
  const keys = [enc.encode(secret)];
  try {
    keys.push(Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0)));
  } catch { /* khóa bản cũ không phải base64 */ }
  const given = (h.get('webhook-signature') ?? '').split(' ').filter((s) => s.startsWith('v1,')).map((s) => s.slice(3));
  let ok = false;
  for (const k of keys) {
    const want = b64(await hmac(k, `${id}.${t}.${body}`));
    for (const g of given) if (same(g, want)) ok = true;
  }
  return ok;
}

const codeIn = (...texts: unknown[]) => {
  for (const t of texts) {
    const m = CODE.exec(String(t ?? '').toUpperCase().replace(/[^0-9A-Z]/g, ''));
    if (m) return m[0];
  }
  return null;
};

type Reply = { status: number; body: unknown };
const no = (status: number, error: string): Reply => ({ status, body: { success: false, error } });

/** Máy chủ dữ liệu lỗi thì hàm này ném ra, index trả 500 và cổng thanh toán tự gửi lại */
export async function webhook(from: 'sepay' | 'polar', h: Headers, body: string, env: Env, rpc: Rpc, now = Date.now()): Promise<Reply> {
  const secret = from === 'sepay' ? env.sepaySecret : env.polarSecret;
  if (!secret) return no(503, 'NOT_CONFIGURED');
  if (body.length > 200_000) return no(413, 'TOO_LARGE');
  if (!(await (from === 'sepay' ? sepaySigned : polarSigned)(h, body, secret, now))) return no(401, 'BAD_SIGNATURE');
  let p: any;
  try {
    p = JSON.parse(body);
  } catch {
    return no(400, 'BAD_JSON');
  }
  if (from === 'sepay') {
    if (p?.transferType !== 'in' || !Number.isSafeInteger(p.transferAmount) || p.transferAmount <= 0 || p.id == null) return { status: 200, body: { success: true, result: 'ignored' } };
    const out = await rpc('billing_settle', { p_provider: 'sepay', p_event: String(p.id), p_code: codeIn(p.code, p.content), p_amount: p.transferAmount, p_currency: 'VND', p_ref: p.referenceCode ? String(p.referenceCode) : null });
    return { status: 200, body: { success: true, ...out } };
  }
  const o = p?.data ?? {};
  const code = codeIn(o.metadata?.order);
  // Sản phẩm khác bán trên cùng tài khoản Polar thì không có mã đơn của app
  if (!code || typeof o.id !== 'string') return { status: 200, body: { success: true, result: 'ignored' } };
  const common = { p_provider: 'polar', p_code: code, p_currency: String(o.currency ?? '').toUpperCase() };
  // Khóa theo mã đơn bên Polar, không theo mã thông báo: hai thông báo cho một đơn cũng chỉ tính một lần
  if (p.type === 'order.paid') return { status: 200, body: { success: true, ...(await rpc('billing_settle', { ...common, p_event: `paid:${o.id}`, p_amount: o.total_amount, p_ref: o.id })) } };
  if (p.type === 'order.refunded' && o.refunded_amount > 0)
    return { status: 200, body: { success: true, ...(await rpc('billing_refunded', { ...common, p_event: `refund:${o.id}:${o.refunded_amount}`, p_amount: o.refunded_amount, p_full: o.refunded_amount >= (o.net_amount ?? o.total_amount) })) } };
  return { status: 200, body: { success: true, result: 'ignored' } };
}

/** Mở trang trả thẻ của Polar cho đơn của chính người gọi. Số tiền lấy từ đơn trên máy chủ, không lấy từ app */
export async function checkout(user: string, order: unknown, env: Env, rpc: Rpc, send: typeof fetch = fetch) {
  if (typeof order !== 'string' || !/^[0-9a-f-]{36}$/i.test(order)) throw new BillingError('BAD_INPUT');
  if (!env.polarToken || !env.site) throw new BillingError('NOT_SELLING');
  const o = await rpc('billing_checkout', { p_user: user, p_id: order });
  const back = `${env.site.replace(/\/$/, '')}/order?id=${order}`;
  const res = await send(`${env.polarApi ?? 'https://api.polar.sh'}/v1/checkouts/`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.polarToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      products: [o.product],
      prices: { [o.product]: [{ amount_type: 'fixed', price_amount: o.amount, price_currency: o.currency }] },
      metadata: { order: o.code },
      allow_discount_codes: false,
      allow_trial: false,
      success_url: back,
      return_url: back,
    }),
  });
  const out = res.ok ? await res.json() : null;
  if (typeof out?.url !== 'string' || !out.url.startsWith('https://')) throw new Error(`Polar ${res.status}`);
  return { url: out.url as string };
}
