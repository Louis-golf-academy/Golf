// Thanh toán web. Deploy: npx supabase functions deploy billing --no-verify-jwt (cổng thanh toán không có phiên đăng nhập, hàm tự kiểm tra chữ ký)
// POST /billing/sepay, /billing/polar: báo tiền. POST /billing: app mở trang trả thẻ, cần đăng nhập
import { createClient } from 'npm:@supabase/supabase-js@2';
import { BillingError, checkout, webhook, type Env } from './handler.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const env: Env = { sepaySecret: Deno.env.get('SEPAY_WEBHOOK_SECRET'), polarSecret: Deno.env.get('POLAR_WEBHOOK_SECRET'), polarToken: Deno.env.get('POLAR_ACCESS_TOKEN'), polarApi: Deno.env.get('POLAR_API'), site: Deno.env.get('SITE_URL') };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const rpc = async (name: string, args: Record<string, unknown>) => {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw error.code === 'P0001' ? new BillingError(error.message) : new Error(error.message);
  return data;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
  const last = new URL(req.url).pathname.split('/').filter(Boolean).pop();
  try {
    if (last === 'sepay' || last === 'polar') {
      const r = await webhook(last, req.headers, await req.text(), env, rpc);
      return Response.json(r.body, { status: r.status });
    }
    const { data } = await admin.auth.getUser(req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '');
    if (!data.user) return Response.json({ error: 'SIGN_IN' }, { status: 401, headers: cors });
    const text = await req.text();
    if (text.length > 1000) throw new BillingError('BAD_INPUT');
    return Response.json(await checkout(data.user.id, JSON.parse(text)?.order, env, rpc), { headers: cors });
  } catch (e) {
    if (last !== 'sepay' && last !== 'polar') {
      if (e instanceof BillingError) return Response.json({ error: e.message }, { headers: cors });
      if (e instanceof SyntaxError) return Response.json({ error: 'BAD_INPUT' }, { headers: cors });
    }
    console.error(e instanceof Error ? e.message : 'lỗi');
    return Response.json({ error: 'SERVER' }, { status: 500, headers: cors });
  }
});
