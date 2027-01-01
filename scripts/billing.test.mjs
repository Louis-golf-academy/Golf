// Giá trong file này là số giả để thử, không phải giá bán
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { STUB } from './social/db.mjs';
import { cut, money, offPercent, parseMoney, qrUrl } from '../src/lib/billingRules.ts';
import { BillingError, checkout, webhook } from '../supabase/functions/billing/handler.ts';

const read = (f) => readFile(new URL(`../supabase/${f}`, import.meta.url), 'utf8');
const db = new PGlite();
await db.exec(STUB);
for (const f of ['schema.sql', 'social.sql', 'academy.sql', 'l10n.sql', 'billing.sql', 'billing.sql']) await db.exec(await read(f));

const call = (role, uid, name, args = {}) =>
  db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
    const keys = Object.keys(args);
    const v = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    return (await tx.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as out`, v)).rows[0].out;
  });
const sql = async (q, v) => (await db.query(q, v)).rows;
const user = async (name, provider = 'google', email = `${name}@x`) => {
  const [{ id }] = await sql('insert into auth.users (email) values ($1) returning id', [email]);
  await db.query('insert into auth.identities (user_id, provider, identity_data) values ($1, $2, $3)', [id, provider, JSON.stringify({ sub: `${provider}-${email}`, email })]);
  const rpc = (fn, args) => call('authenticated', id, fn, args);
  rpc.id = id;
  return rpc;
};
const service = (fn, args) => call('service_role', null, fn, args);
const fails = (job, code) => assert.rejects(job, (e) => { assert.equal(e.message, code); return true; });
const DAY = 86_400_000;
const days = (iso) => (Date.parse(iso) - Date.now()) / DAY;
let ev = 0;
const pay = (o, amount = o.amount, event = `e${++ev}`) => service('billing_settle', { p_provider: o.market === 'VN' ? 'sepay' : 'polar', p_event: event, p_code: o.code, p_amount: amount, p_currency: o.currency });

const boss = await user('boss');
await db.query('insert into private.admins (user_id) values ($1)', [boss.id]);
const buy = async (who, market = 'VN', months = 1, key = randomUUID()) => {
  const offer = await who('billing_offer');
  const plan = offer.plans.find((p) => p.market === market && p.months === months);
  return who('billing_order_create', { p_market: market, p_months: months, p_amount: plan.amount, p_terms: offer.terms, p_key: key });
};
const SELLER = { name: 'Bên bán', address: 'Hà Nội', tax: '01', email: 'a@b.vn', phone: '09', refund: '7 ngày' };
const OK = { legal: true, accounting: true, security: true, payment: true };

test('Mới cài: không ai thấy giá, không tạo được đơn, không dùng thử được', async () => {
  const an = await user('moi');
  const o = await an('billing_offer');
  assert.deepEqual([o.selling, o.plans, o.seller, o.trial.state], [false, [], {}, 'off']);
  await fails(() => an('billing_trial_start'), 'TRIAL_OFF');
  await fails(() => an('billing_order_create', { p_market: 'VN', p_months: 1, p_amount: 1, p_terms: '1', p_key: randomUUID() }), 'NOT_SELLING');
});

test('Phân quyền: chưa đăng nhập, học viên, quản trị viên, máy chủ', async () => {
  const an = await user('quyen');
  const fns = await sql(`select p.proname n, p.oid::regprocedure::text sig, has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') au from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where p.proname like 'billing\\_%' or p.proname like 'admin\\_billing\\_%'`);
  assert.ok(fns.length >= 20);
  for (const f of fns) {
    assert.equal(f.anon, f.sig === 'billing_offer()', f.sig);
    const open = f.sig.startsWith('billing') || f.sig.startsWith('admin_billing');
    assert.equal(f.au, open && !['billing_settle', 'billing_refunded', 'billing_checkout'].includes(f.n), f.sig);
  }
  for (const [fn, args] of [['admin_billing_get', {}], ['admin_billing_flags', { p: { selling: true } }], ['admin_billing_price', { p_market: 'VN', p_months: 1, p_amount: 1, p_visible: true }], ['admin_billing_promo', { p: {} }], ['admin_billing_order', { p_id: randomUUID(), p_action: 'confirm', p_reason: 'thử' }]])
    await fails(() => an(fn, args), 'ADMIN');
  await assert.rejects(() => an('billing_settle', { p_provider: 'sepay', p_event: 'x', p_code: 'x', p_amount: 1, p_currency: 'VND' }), /permission denied/);
  const guest = await call('anon', null, 'billing_offer');
  assert.deepEqual([guest.plans, guest.seller, guest.preview], [[], {}, false]);
  await assert.rejects(() => call('anon', null, 'billing_me'), /permission denied/);
  for (const t of ['flags', 'prices', 'promos', 'orders', 'events', 'trials', 'log'])
    await assert.rejects(db.transaction(async (tx) => { await tx.exec('set local role authenticated'); await tx.query(`select * from private.billing_${t}`); }), /permission denied/);
});

test('Chưa đủ điều kiện pháp lý, kế toán, kiểm thử thì không mở bán được', async () => {
  await boss('admin_billing_price', { p_market: 'VN', p_months: 1, p_amount: 100000, p_visible: true });
  await boss('admin_billing_price', { p_market: 'VN', p_months: 12, p_amount: 800000, p_visible: true });
  await boss('admin_billing_price', { p_market: 'VN', p_months: 3, p_amount: 270000, p_visible: false });
  await boss('admin_billing_price', { p_market: 'INTL', p_months: 1, p_amount: 500, p_visible: true });
  await fails(() => boss('admin_billing_flags', { p: { selling: true } }), 'NOT_READY');
  await boss('admin_billing_flags', { p: { seller: SELLER, bank: { bank: 'VCB', acc: '123', name: 'BEN BAN' }, polar_product: 'sp-1' } });
  const g = await boss('admin_billing_flags', { p: { checks: { ...OK, legal: false } } });
  assert.deepEqual(g.missing, ['check_legal']);
  await fails(() => boss('admin_billing_flags', { p: { selling: true } }), 'NOT_READY');
  await fails(() => boss('admin_billing_flags', { p: { salt: 'x' } }), 'BAD_INPUT');
  await fails(() => boss('admin_billing_flags', { p: { trial_days: 0 } }), 'BAD_INPUT');
  assert.equal('salt' in g.flags, false);
  // Quản trị viên thấy giá để thử trước, học viên thì không
  const o = await boss('billing_offer');
  assert.equal(o.preview, true);
  assert.deepEqual(o.plans.map((p) => `${p.market}${p.months}`), ['VN1', 'VN12', 'INTL1'], 'gói 3 tháng cấu hình rồi nhưng chưa hiện');
  assert.deepEqual((await (await user('chua'))('billing_offer')).plans, []);
  assert.equal((await boss('admin_billing_flags', { p: { checks: OK, selling: true } })).flags.selling, true);
  // Đang bán mà bỏ một điều kiện thì tự ngừng
  assert.equal((await boss('admin_billing_flags', { p: { checks: { ...OK, legal: false } } })).flags.selling, false);
  await boss('admin_billing_flags', { p: { checks: OK, selling: true } });
});

test('Mua trong nước: cộng hạn một lần, gửi lại không cộng thêm, hết hạn về Free', async () => {
  const an = await user('an');
  const key = randomUUID();
  const o = await buy(an, 'VN', 1, key);
  assert.match(o.code, /^ALG[0-9A-F]{10}$/);
  assert.deepEqual([o.status, o.amount, o.bank.acc], ['pending', 100000, '123']);
  assert.equal((await buy(an, 'VN', 1, key)).id, o.id, 'bấm lại vì mất mạng thì vẫn đơn cũ');
  assert.equal((await an('billing_me')).kind, 'free');
  assert.equal((await pay(o, 100000, 'ck1')).result, 'paid');
  const until = (await an('billing_me')).until;
  assert.ok(days(until) > 27.9 && days(until) < 31.1);
  assert.equal((await pay(o, 100000, 'ck1')).result, 'duplicate');
  assert.equal((await pay(o, 100000, 'ck2')).result, 'extra');
  const me = await an('billing_me');
  assert.deepEqual([me.until, me.kind, me.months, me.orders[0].status, me.orders[0].bank], [until, 'paid', 1, 'paid', null]);
  assert.equal((await sql('select private.aca_member($1) m', [an.id]))[0].m, true);
  // Mua tiếp thì nối vào hạn cũ
  await pay(await buy(an, 'VN', 12));
  assert.ok(days((await an('billing_me')).until) > 390);
  await db.query(`update private.academy_members set expires_at = now() - interval '1 minute' where user_id = $1`, [an.id]);
  assert.equal((await sql('select private.aca_member($1) m', [an.id]))[0].m, false);
  assert.equal((await an('billing_me')).kind, 'free');
  assert.equal((await an('billing_me')).orders.length, 2, 'lịch sử vẫn còn');
});

test('Giá hoặc điều khoản vừa đổi thì không tạo đơn; không xem được đơn người khác', async () => {
  const [a, b] = [await user('gia-a'), await user('gia-b')];
  const base = { p_market: 'VN', p_months: 1, p_amount: 100000, p_terms: '1' };
  await fails(() => a('billing_order_create', { ...base, p_amount: 1, p_key: randomUUID() }), 'PRICE_CHANGED');
  await fails(() => a('billing_order_create', { ...base, p_terms: '0', p_key: randomUUID() }), 'TERMS_CHANGED');
  await fails(() => a('billing_order_create', { ...base, p_months: 3, p_amount: 270000, p_key: randomUUID() }), 'NOT_SELLING');
  await fails(() => a('billing_order_create', { ...base, p_key: null }), 'BAD_INPUT');
  const o = await buy(a);
  await fails(() => b('billing_order_get', { p_id: o.id }), 'NOT_FOUND');
  await fails(() => b('billing_order_cancel', { p_id: o.id }), 'NOT_FOUND');
  assert.equal((await a('billing_order_get', { p_id: o.id })).status, 'pending');
  // Đơn mới thay đơn đang chờ, và tối đa 10 đơn mỗi ngày
  for (let i = 0; i < 9; i++) await buy(a);
  assert.equal((await a('billing_order_get', { p_id: o.id })).status, 'canceled');
  await fails(() => buy(a), 'TOO_MANY');
});

test('Chuyển thiếu, chuyển bù, chuyển trễ, sai mã, sai tiền tệ', async () => {
  const a = await user('thieu');
  const o = await buy(a);
  assert.equal((await pay(o, 40000)).result, 'short');
  assert.equal((await a('billing_order_get', { p_id: o.id })).status, 'review');
  assert.equal((await a('billing_me')).kind, 'free');
  assert.equal((await pay(o, 60000)).result, 'paid');
  const b = await user('tre');
  const late = await buy(b);
  await db.query(`update private.billing_orders set expires_at = now() - interval '1 day' where id = $1`, [late.id]);
  assert.equal((await b('billing_order_get', { p_id: late.id })).status, 'expired');
  assert.equal((await pay(late)).result, 'paid', 'tiền về trễ vẫn được mở gói');
  assert.equal((await service('billing_settle', { p_provider: 'sepay', p_event: 'la', p_code: null, p_amount: 5000, p_currency: 'VND' })).result, 'no_order');
  const c = await buy(await user('usd'), 'INTL');
  assert.equal((await service('billing_settle', { p_provider: 'sepay', p_event: 'sai', p_code: c.code, p_amount: 500, p_currency: 'VND' })).result, 'currency');
  const g = await boss('admin_billing_get');
  assert.ok(g.stray.some((e) => e.result === 'no_order') && g.stray.some((e) => e.result === 'extra'));
});

test('Khuyến mãi: ba kiểu, chỉ kỳ đầu, hết hạn, giới hạn lượt, không cộng dồn', async () => {
  const at = (d) => new Date(Date.now() + d * DAY).toISOString();
  const cut = async (...a) => Number((await sql('select private.billing_cut($1, $2, $3) n', a))[0].n);
  assert.deepEqual([await cut(995, 'percent', 20), await cut(100000, 'amount', 30000), await cut(100000, 'final', 79000), await cut(100, 'amount', 500), await cut(100, 'final', 200)], [796, 70000, 79000, 1, 100]);
  const promo = { name: 'Ra mắt', market: 'VN', months: 1, kind: 'final', value: 79000, starts_at: at(-1), ends_at: at(90), active: true };
  await fails(() => boss('admin_billing_promo', { p: { ...promo, kind: 'percent', value: 100 } }), 'BAD_INPUT');
  await fails(() => boss('admin_billing_promo', { p: { ...promo, ends_at: at(-2) } }), 'BAD_INPUT');
  await boss('admin_billing_promo', { p: { ...promo, kind: 'percent', value: 10, name: 'Nhỏ hơn' } });
  const id = (await boss('admin_billing_promo', { p: promo })).promos.find((p) => p.name === 'Ra mắt').id;
  const a = await user('km');
  const plan = async (u, m = 1) => (await u('billing_offer')).plans.find((p) => p.market === 'VN' && p.months === m);
  assert.deepEqual([(await plan(a)).amount, (await plan(a)).list, (await plan(a)).promo.name, (await plan(a, 12)).promo], [79000, 100000, 'Ra mắt', null]);
  const first = await buy(a);
  await a('billing_order_cancel', { p_id: first.id });
  const second = await buy(a);
  assert.equal((await pay(second)).result, 'paid');
  assert.equal((await plan(a)).amount, 100000, 'kỳ sau về giá thường');
  assert.equal((await pay(first)).result, 'promo_used', 'trả hai đơn ưu đãi thì đơn sau chờ xem');
  await fails(() => boss('admin_billing_promo', { p: { id, value: 50000 } }), 'PROMO_LOCKED');
  await boss('admin_billing_promo', { p: { id, max_uses: 1 } });
  assert.equal((await plan(await user('km2'))).amount, 90000, 'hết lượt thì còn ưu đãi nhỏ hơn');
  await boss('admin_billing_promo', { p: { id, max_uses: null, ends_at: at(-0.5) } });
  assert.equal((await plan(await user('km3'))).promo.name, 'Nhỏ hơn');
  for (const p of (await boss('admin_billing_get')).promos) await boss('admin_billing_promo', { p: { id: p.id, active: false } });
  assert.equal((await plan(await user('km4'))).promo, null);
});

test('Dùng thử: một lần cho mỗi danh tính đã xác minh, kể cả xóa rồi đăng ký lại', async () => {
  const a = await user('thu');
  assert.equal((await a('billing_offer')).trial.state, 'off');
  await boss('admin_billing_flags', { p: { trial_on: true, trial_days: 7 } });
  const me = await a('billing_trial_start');
  assert.equal(me.kind, 'trial');
  assert.ok(Math.abs(days(me.until) - 7) < 0.01);
  await fails(() => a('billing_trial_start'), 'TRIAL_USED');
  await a('delete_own_account');
  const again = await user('thu-lai', 'google', 'thu@x');
  await fails(() => again('billing_trial_start'), 'TRIAL_USED');
  await fails(async () => (await user('thu-apple', 'apple', 'THU@x'))('billing_trial_start'), 'TRIAL_USED');
  // Tài khoản đặt tên và mật khẩu tự khai email thì chưa xác minh
  const pw = await user('mk', 'email');
  await fails(() => pw('billing_trial_start'), 'TRIAL_UNVERIFIED');
  const member = await user('tv');
  await pay(await buy(member));
  await fails(() => member('billing_trial_start'), 'TRIAL_MEMBER');
  // Mua khi đang dùng thử thì nối tiếp, không mất ngày thử
  const b = await user('thu-mua');
  await b('billing_trial_start');
  await pay(await buy(b));
  assert.ok(days((await b('billing_me')).until) > 34.9);
  assert.deepEqual(await sql(`select 1 from private.billing_trials where key like '%@%'`), [], 'không lưu email');
});

test('Hoàn tiền trừ phần chưa dùng và kéo đơn sau lên; xác nhận tay; xóa tài khoản giữ đơn', async () => {
  const a = await user('hoan');
  const [o1, o2] = [await buy(a), null];
  await pay(o1);
  const next = await buy(a, 'VN', 12);
  await pay(next);
  await fails(() => boss('admin_billing_order', { p_id: o1.id, p_action: 'refund', p_reason: '' }), 'BAD_INPUT');
  const before = days((await a('billing_me')).until);
  await boss('admin_billing_order', { p_id: o1.id, p_action: 'refund', p_reason: 'khách yêu cầu' });
  const me = await a('billing_me');
  assert.ok(before - days(me.until) > 27.9);
  assert.equal(me.months, 12);
  await fails(() => boss('admin_billing_order', { p_id: o1.id, p_action: 'refund', p_reason: 'lần hai' }), 'ORDER_CLOSED');
  const late = await buy(a);
  await boss('admin_billing_order', { p_id: late.id, p_action: 'confirm', p_reason: 'thấy tiền trong sao kê' });
  await fails(() => boss('admin_billing_order', { p_id: late.id, p_action: 'confirm', p_reason: 'bấm hai lần' }), 'ORDER_CLOSED');
  await a('delete_own_account');
  assert.equal((await sql('select user_id, status from private.billing_orders where id = $1', [late.id]))[0].user_id, null);
  const g = await boss('admin_billing_get');
  assert.ok(g.log.some((l) => l.after.reason === 'thấy tiền trong sao kê'));
  assert.equal(o2, null);
});

// ---- Báo tiền qua HTTP
const NOW = Date.now();
const T = String(Math.floor(NOW / 1000));
const KEY = Buffer.from('khoa-thu').toString('base64');
const ENV = { sepaySecret: 'bi-mat', polarSecret: `whsec_${KEY}`, polarToken: 'tok', site: 'https://vi-du.vn/Golf/' };
const sepay = (p, { t = T, secret = 'bi-mat', body = JSON.stringify(p) } = {}) => [new Headers({ 'x-sepay-timestamp': t, 'x-sepay-signature': `sha256=${createHmac('sha256', secret).update(`${t}.${JSON.stringify(p)}`).digest('hex')}` }), body];
const polar = (p, key = Buffer.from('khoa-thu'), t = T) => {
  const body = JSON.stringify(p);
  return [new Headers({ 'webhook-id': 'm1', 'webhook-timestamp': t, 'webhook-signature': `v1,${createHmac('sha256', key).update(`m1.${t}.${body}`).digest('base64')}` }), body];
};

test('SePay: chữ ký, giờ gửi, mã đơn lẫn trong nội dung, gửi lại', async () => {
  const a = await user('sepay');
  const o = await buy(a);
  const p = { id: 92704, transferType: 'in', transferAmount: 100000, code: null, content: `MBVCB.123 ${o.code.slice(0, 5)}-${o.code.slice(5).toLowerCase()} chuyen tien`, referenceCode: 'FT1' };
  const hit = (args, env = ENV) => webhook('sepay', ...args, env, service, NOW);
  assert.equal((await hit(sepay(p, { secret: 'sai' }))).status, 401);
  assert.equal((await hit(sepay(p, { body: JSON.stringify({ ...p, transferAmount: 999 }) }))).status, 401, 'sửa nội dung sau khi ký');
  assert.equal((await hit(sepay(p, { t: String(T - 400) }))).status, 401, 'quá cũ');
  assert.equal((await hit([new Headers(), JSON.stringify(p)])).status, 401);
  assert.equal((await hit(sepay(p), {})).status, 503, 'chưa cài khóa thì không nhận gì');
  assert.equal((await hit(sepay({ ...p, transferType: 'out' }))).body.result, 'ignored');
  assert.equal((await a('billing_me')).kind, 'free');
  const r = await hit(sepay(p));
  assert.deepEqual([r.status, r.body], [200, { success: true, result: 'paid' }]);
  assert.equal((await hit(sepay(p))).body.result, 'duplicate');
  assert.equal((await a('billing_me')).orders.length, 1);
});

test('Polar: mở trang trả thẻ đúng giá trên máy chủ, báo tiền, hoàn tiền', async () => {
  const [a, b] = [await user('polar'), await user('polar-b')];
  const o = await buy(a, 'INTL');
  let sent;
  const send = async (url, init) => { sent = { url, ...init, body: JSON.parse(init.body) }; return Response.json({ url: 'https://polar.sh/checkout/x' }, { status: 201 }); };
  assert.deepEqual(await checkout(a.id, o.id, ENV, service, send), { url: 'https://polar.sh/checkout/x' });
  assert.deepEqual(sent.body.prices, { 'sp-1': [{ amount_type: 'fixed', price_amount: 500, price_currency: 'usd' }] });
  assert.deepEqual([sent.body.metadata, sent.body.allow_discount_codes, sent.body.success_url], [{ order: o.code }, false, `https://vi-du.vn/Golf/order?id=${o.id}`]);
  assert.equal(JSON.stringify(sent.body).includes('@'), false, 'không gửi email người dùng');
  await fails(() => checkout(b.id, o.id, ENV, service, send), 'NOT_FOUND');
  await assert.rejects(() => checkout(a.id, 'x', ENV, service, send), BillingError);
  await assert.rejects(() => checkout(a.id, o.id, ENV, service, async () => new Response('', { status: 500 })));
  const hit = (args) => webhook('polar', ...args, ENV, service, NOW);
  const paid = { type: 'order.paid', data: { id: 'po1', total_amount: 550, net_amount: 500, currency: 'usd', metadata: { order: o.code } } };
  assert.equal((await hit(polar(paid, Buffer.from('sai')))).status, 401);
  assert.equal((await hit(polar(paid, Buffer.from('khoa-thu'), String(T - 400)))).status, 401);
  assert.equal((await hit(polar({ ...paid, data: { ...paid.data, metadata: {} } }))).body.result, 'ignored');
  assert.equal((await hit(polar(paid))).body.result, 'paid');
  assert.equal((await hit(polar(paid, Buffer.from(ENV.polarSecret)))).body.result, 'duplicate', 'khóa kiểu cũ cũng nhận');
  assert.equal((await a('billing_me')).kind, 'paid');
  const back = (n) => ({ type: 'order.refunded', data: { ...paid.data, refunded_amount: n } });
  assert.equal((await hit(polar(back(100)))).body.result, 'refund_part');
  assert.equal((await a('billing_me')).kind, 'paid');
  assert.equal((await hit(polar(back(500)))).body.result, 'refunded');
  assert.equal((await a('billing_me')).kind, 'free');
  await fails(() => checkout(a.id, o.id, ENV, service, send), 'ORDER_CLOSED');
});

test('Phần app: viết số tiền, đọc số tiền, tính giảm giá giống máy chủ, mã QR', async () => {
  assert.deepEqual([money(1234567, 'VND'), money(1250, 'USD'), money(-500, 'USD')], ['1.234.567đ', '12,50 USD', '-5,00 USD']);
  assert.deepEqual(['123.000', '123000', '1,500,000đ', '12.50', '0', 'abc', ''].map((t) => parseMoney(t, 'VND')), [123000, 123000, 1500000, null, null, null, null]);
  assert.deepEqual(['12,50', '12.5', '$30', '9,999', '-1'].map((t) => parseMoney(t, 'USD')), [1250, 1250, 3000, null, null]);
  assert.deepEqual([offPercent(100000, 79900), offPercent(995, 796)], ['20,1', '20']);
  for (const [l, k, v] of [[995, 'percent', 20], [333, 'percent', 33], [7770, 'percent', 15], [1005, 'percent', 50], [100, 'amount', 500], [100, 'final', 200], [100000, 'final', 79000]])
    assert.equal(cut(l, k, v), Number((await sql('select private.billing_cut($1, $2, $3) n', [l, k, v]))[0].n), `${l} ${k} ${v}`);
  const u = new URL(qrUrl({ bank: { bank: 'VCB', acc: '12 3' }, amount: 100, received: 40, code: 'ALG1' }));
  assert.deepEqual(Object.fromEntries(u.searchParams), { acc: '12 3', bank: 'VCB', amount: '60', des: 'ALG1' });
});

test('Kho công khai không chứa giá bán: bảng giá chỉ nằm trong cơ sở dữ liệu', async () => {
  const text = (await Promise.all(['../supabase/billing.sql', '../src/lib/billingRules.ts', '../src/app/plans.tsx', '../src/components/Paywall.tsx'].map((f) => readFile(new URL(f, import.meta.url), 'utf8')))).join('\n');
  assert.deepEqual(text.match(/insert into private\.billing_(prices|promos)[^;]*values \(\s*'/g), null);
});
