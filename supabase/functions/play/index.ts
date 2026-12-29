// Máy chủ tính điểm thi đấu 2D. Deploy: npx supabase functions deploy play
import { createClient } from 'npm:@supabase/supabase-js@2';
import { play, PlayError } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const reply = (body: unknown) => Response.json(body, { headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
  const { data } = await admin.auth.getUser(token);
  if (!data.user) return Response.json({ error: 'SIGN_IN' }, { status: 401, headers: cors });
  try {
    const text = await req.text();
    if (text.length > 4000) throw new PlayError('BAD_INPUT');
    return reply(
      await play(data.user.id, JSON.parse(text), async (name, args) => {
        const { data: out, error } = await admin.rpc(name, args);
        if (error) throw error.code === 'P0001' ? new PlayError(error.message) : new Error(error.message);
        return out;
      }),
    );
  } catch (e) {
    // Lỗi có mã trả về bình thường để app đọc được; lỗi lạ chỉ ghi vào nhật ký máy chủ
    if (e instanceof PlayError) return reply({ error: e.message });
    if (e instanceof SyntaxError) return reply({ error: 'BAD_INPUT' });
    console.error(e);
    return Response.json({ error: 'SERVER' }, { status: 500, headers: cors });
  }
});
