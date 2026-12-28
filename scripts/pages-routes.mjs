// GitHub Pages chỉ biết các file có thật, nên mở thẳng /Golf/sign-in sẽ báo 404.
// Chép index.html cho từng màn hình cố định; 404.html đỡ các đường dẫn còn lại (lesson/3, ref/...).
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const APP = 'src/app';
const DIST = 'dist';

const files = await readdir(APP, { recursive: true });
const routes = files
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.tsx') && !f.includes('[') && !f.includes('+') && !f.endsWith('_layout.tsx'))
  // Thư mục nhóm như (tabs) không nằm trong đường dẫn
  .map((f) => f.replace(/\.tsx$/, '').replace(/\([^)]*\)\//g, ''))
  .filter((r) => r !== 'index');

for (const page of [...routes, '404']) {
  const target = join(DIST, `${page}.html`);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(DIST, 'index.html'), target);
}
console.log(`Đã tạo trang cho: ${routes.join(', ')} và 404.html`);
