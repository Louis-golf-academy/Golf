// Mỗi lần đăng, GitHub Pages xóa hết file của bản trước. Máy đang mở bản cũ sẽ thiếu file và trắng màn hình,
// nên chép lại file của các bản gần đây từ trang đang chạy. Tên file có mã băm nên không đè lên file mới.
import { Buffer } from 'node:buffer';
import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEEP_DAYS = 7;
const MANIFEST = 'build-files.json';
const HASHED = /^(_expo|assets)\/(?!.*\.\.)/;

const exists = (p) => access(p).then(() => true, () => false);

async function get(live, path) {
  const url = `${live}/${path.split('/').map(encodeURIComponent).join('/')}?t=${Date.now()}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Bản đang chạy chưa có danh sách file thì lần theo index.html và các file JS */
async function crawl(live, now) {
  const files = {};
  const queue = ['index.html'];
  while (queue.length) {
    const text = (await get(live, queue.shift())).toString();
    for (const [path] of text.matchAll(/_expo\/static\/js\/web\/[\w[\]().+-]+?\.js/g)) {
      if (files[path]) continue;
      files[path] = now;
      queue.push(path);
    }
  }
  return files;
}

export async function keepOldFiles({ live, dist, now = new Date() }) {
  const stamp = now.toISOString();
  const all = await readdir(dist, { recursive: true, withFileTypes: true });
  const current = all
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(join(dist, '/').length).replaceAll('\\', '/'))
    .filter((f) => HASHED.test(f));
  const manifest = Object.fromEntries(current.map((f) => [f, stamp]));

  let previous = {};
  try {
    previous = JSON.parse((await get(live, MANIFEST)).toString());
  } catch (e) {
    console.warn(`Chưa đọc được ${MANIFEST} (${e.message}), lần theo trang đang chạy`);
    previous = await crawl(live, stamp).catch((err) => (console.warn(`Bỏ qua file cũ: ${err.message}`), {}));
  }

  const oldest = now.getTime() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  let kept = 0;
  await Promise.all(
    Object.entries(previous).map(async ([path, usedAt]) => {
      if (manifest[path] || !HASHED.test(path) || !(Date.parse(usedAt) >= oldest)) return;
      const target = join(dist, path);
      if (await exists(target)) return;
      try {
        const body = await get(live, path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, body);
        manifest[path] = usedAt;
        kept += 1;
      } catch (e) {
        console.warn(`Không giữ được file cũ: ${e.message}`);
      }
    }),
  );
  await writeFile(join(dist, MANIFEST), JSON.stringify(manifest));
  console.log(`Giữ lại ${kept} file của các bản trước`);
  return kept;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await keepOldFiles({ live: process.env.LIVE_URL.replace(/\/$/, ''), dist: 'dist' });
}
