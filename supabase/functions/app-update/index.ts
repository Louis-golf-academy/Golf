// App điện thoại hỏi ở đây xem có bản mới không. GitHub Pages không gửi được header mà expo-updates cần,
// nên hàm này đọc file do scripts/app-update.mjs tạo trên trang web rồi trả lại kèm header.
// Chỉ đọc dữ liệu đã công khai, không cần đăng nhập (app hỏi trước khi người dùng đăng nhập).
const SITE = 'https://louis-golf-academy.github.io/Golf/updates';
const HEADERS = { 'expo-protocol-version': '1', 'expo-sfv-version': '0', 'cache-control': 'private, max-age=0' };

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response(null, { status: 405 });
  const platform = req.headers.get('expo-platform') ?? '';
  const runtime = req.headers.get('expo-runtime-version') ?? '';
  if (!/^(android|ios)$/.test(platform) || !/^[A-Za-z0-9._-]{1,100}$/.test(runtime) || runtime.includes('..'))
    return Response.json({ error: 'Thiếu hoặc sai expo-platform, expo-runtime-version' }, { status: 400 });

  const file = await fetch(`${SITE}/${platform}/${runtime}.json`);
  // Chưa có bản nào cho phần native này: app cứ dùng bản đang có
  if (file.status === 404) {
    await file.body?.cancel();
    return new Response(null, { status: 204, headers: HEADERS });
  }
  if (!file.ok) return new Response(null, { status: 502 });

  const manifest = await file.json();
  if (req.headers.get('expo-current-update-id')?.toLowerCase() === manifest.id)
    return new Response(null, { status: 204, headers: HEADERS });
  return new Response(JSON.stringify(manifest), { headers: { ...HEADERS, 'content-type': 'application/expo+json' } });
});
