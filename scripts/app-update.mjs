// Tạo bản cập nhật cho app Android đã cài: đóng gói lại phần JavaScript và hình, đặt vào dist/updates để lên GitHub Pages.
// App hỏi qua hàm supabase/functions/app-update. Chạy sau build:web.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const PLATFORM = 'android';
const SITE = 'https://louis-golf-academy.github.io/Golf/updates';
const WORK = 'dist-update';
const OUT = join('dist', 'updates');

const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
const hash = (algorithm, data, encoding) => createHash(algorithm).update(data).digest(encoding);

const { runtimeVersion } = JSON.parse(run('npx', ['expo-updates', 'runtimeversion:resolve', '--platform', PLATFORM]));
if (!runtimeVersion) throw new Error('Không tính được runtimeVersion');

await rm(WORK, { recursive: true, force: true });
run('npx', ['expo', 'export', '--platform', PLATFORM, '--output-dir', WORK]);
const { bundle, assets } = JSON.parse(await readFile(join(WORK, 'metadata.json'), 'utf8')).fileMetadata[PLATFORM];

const files = join(OUT, 'files');
await mkdir(files, { recursive: true });
async function publish(path, ext, contentType) {
  const from = join(WORK, path);
  const data = await readFile(from);
  // expo-asset tìm hình theo mã MD5 của file
  const key = hash('md5', data, 'hex');
  const name = path === bundle ? basename(path) : `${key}.${ext}`;
  await cp(from, join(files, name));
  return { hash: hash('sha256', data, 'base64url'), key, fileExtension: `.${ext}`, contentType, url: `${SITE}/files/${name}` };
}
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ttf: 'font/ttf', otf: 'font/otf', xml: 'application/xml' };

const launchAsset = await publish(bundle, 'bundle', 'application/javascript');
const unique = [...new Map(assets.map((a) => [a.path, a])).values()];
const published = await Promise.all(unique.map((a) => publish(a.path, a.ext, TYPES[a.ext] ?? 'application/octet-stream')));

// Mã và giờ lấy theo commit: lần chạy lại mỗi giờ để lấy tin không khiến điện thoại tải lại bản y hệt
const [commit, seconds] = run('git', ['log', '-1', '--format=%H %ct']).trim().split(' ');
const h = hash('sha256', `${commit}:${runtimeVersion}`, 'hex');
const manifest = {
  id: `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`,
  createdAt: new Date(Number(seconds) * 1000).toISOString(),
  runtimeVersion,
  launchAsset,
  assets: published,
  metadata: { commit },
  extra: { expoClient: JSON.parse(run('npx', ['expo', 'config', '--type', 'public', '--json'])) },
};
await mkdir(join(OUT, PLATFORM), { recursive: true });
await writeFile(join(OUT, PLATFORM, `${runtimeVersion}.json`), JSON.stringify(manifest));
await rm(WORK, { recursive: true, force: true });
console.log(`Bản cập nhật ${PLATFORM} ${manifest.id}, native ${runtimeVersion}, ${published.length} hình`);
