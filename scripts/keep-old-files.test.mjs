import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { keepOldFiles } from './keep-old-files.mjs';

const JS = '_expo/static/js/web';

async function site(files) {
  const server = createServer((req, res) => {
    const body = files[decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1)];
    res.writeHead(body === undefined ? 404 : 200).end(body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { live: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

async function build(files) {
  const dist = await mkdtemp(join(tmpdir(), 'dist-'));
  for (const [path, body] of Object.entries(files)) {
    await mkdir(dirname(join(dist, path)), { recursive: true });
    await writeFile(join(dist, path), body);
  }
  return dist;
}

const now = new Date('2026-12-27T08:00:00Z');
const manifestOf = async (dist) => JSON.parse(await readFile(join(dist, 'build-files.json'), 'utf8'));

test('giữ file bản trước, bỏ file quá 7 ngày', async () => {
  const s = await site({
    'build-files.json': JSON.stringify({ [`${JS}/[id]-a.js`]: '2026-12-27T07:00:00Z', [`${JS}/old.js`]: '2026-12-19T07:00:00Z', [`${JS}/same.js`]: '2026-12-27T07:00:00Z' }),
    [`${JS}/[id]-a.js`]: 'A',
    [`${JS}/old.js`]: 'OLD',
    [`${JS}/same.js`]: 'LIVE',
  });
  const dist = await build({ [`${JS}/same.js`]: 'NEW', 'index.html': 'x' });
  assert.equal(await keepOldFiles({ live: s.live, dist, now }), 1);
  s.close();
  assert.equal(await readFile(join(dist, `${JS}/[id]-a.js`), 'utf8'), 'A');
  assert.equal(await readFile(join(dist, `${JS}/same.js`), 'utf8'), 'NEW');
  assert.deepEqual(await manifestOf(dist), { [`${JS}/same.js`]: now.toISOString(), [`${JS}/[id]-a.js`]: '2026-12-27T07:00:00Z' });
});

test('trang đang chạy chưa có danh sách thì lần theo index.html', async () => {
  const s = await site({ 'index.html': `<script src="/Golf/${JS}/main-a.js">`, [`${JS}/main-a.js`]: `{"paths":{"1":"/Golf/${JS}/learn-a.js"}}`, [`${JS}/learn-a.js`]: 'L' });
  const dist = await build({ [`${JS}/main-b.js`]: 'B' });
  assert.equal(await keepOldFiles({ live: s.live, dist, now }), 2);
  s.close();
  assert.equal(await readFile(join(dist, `${JS}/learn-a.js`), 'utf8'), 'L');
});

test('không ghi ra ngoài dist và không làm hỏng lần đăng khi trang lỗi', async () => {
  const s = await site({ 'build-files.json': JSON.stringify({ '_expo/../../x.js': now.toISOString(), [`${JS}/gone.js`]: now.toISOString() }), '_expo/../../x.js': 'X' });
  const dist = await build({ [`${JS}/main-b.js`]: 'B' });
  assert.equal(await keepOldFiles({ live: s.live, dist, now }), 0);
  s.close();
  assert.equal(await keepOldFiles({ live: s.live, dist, now }), 0);
  assert.deepEqual(Object.keys(await manifestOf(dist)), [`${JS}/main-b.js`]);
});
