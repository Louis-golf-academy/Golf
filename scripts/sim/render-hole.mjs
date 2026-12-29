// Vẽ bản đồ từ dữ liệu hố (src/sim/holes.ts) thành ba ảnh: toàn hố, phóng to green và hình nhỏ cho danh sách hố.
// Chạy lại mỗi khi sửa dữ liệu hố. Cần Playwright và Chrome: node scripts/sim/render-hole.mjs <mã hố>
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { seeded } from '../../src/sim/engine.ts';
import { ARCS } from '../../src/sim/config.ts';
import { HOLES } from '../../src/sim/holes.ts';
import { placeOnHole } from '../../src/sim/longbien.ts';
import { smooth, teeBox, terrainOf } from '../../src/sim/terrain.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const hole = HOLES.find((h) => h.id === (process.argv[2] ?? HOLES[0].id));
const terrain = terrainOf(hole);
const map = JSON.parse(readFileSync(new URL(`./decor/longbien-${/^lb-\d([bc])$/.exec(hole.id)?.[1] ?? 'a'}.json`, import.meta.url)));
/** Đường xe điện tách từ sơ đồ, là những vùng tô kín chứ không phải nét */
const roads = placeOnHole(hole.id, map.paths);
const range = hole.range ?? (map.range && placeOnHole(hole.id, [map.range])[0]);
/** Khu nhà ngoài ranh giới */
const land = placeOnHole(hole.id, map.land ?? []);
const roofs = placeOnHole(hole.id, map.roofs ?? []);
const { frame } = hole;
const Y = (y) => (frame.y1 - y).toFixed(2);
const path = (pts) => `M${pts.map((p) => `${p.x.toFixed(2)} ${Y(p.y)}`).join('L')}Z`;
/** Đường hở, bo tròn ở các góc */
const curve = (p) => `M${p[0].x} ${Y(p[0].y)}${p.slice(1, -1).map((q, i) => `Q${q.x} ${Y(q.y)} ${(q.x + p[i + 2].x) / 2} ${Y((q.y + p[i + 2].y) / 2)}`).join('')}L${p.at(-1).x} ${Y(p.at(-1).y)}`;
const inside = (poly, x, y) => poly.reduce((odd, a, i) => { const b = poly.at(i - 1); return a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd; }, false);
const shape = (list) => list.map((s) => path(smooth(s))).join('');
const id = { fairway: shape(hole.fairway), fringe: shape(hole.fringe), green: shape(hole.green), bunkers: shape(hole.bunkers), water: shape(hole.water), tees: shape(hole.tees.map(teeBox)), trees: shape(hole.trees) };

const rnd = seeded(7);
const canopy = [];
// Cây mọc sát nhau trong rừng, thêm ít cây ngoài ranh giới cho đỡ trống
for (let y = frame.y0; y < frame.y1; y += 6.5)
  for (let x = frame.x0; x < frame.x1; x += 6.5) {
    const px = x + rnd() * 5;
    const py = y + rnd() * 5;
    const s = terrain.surfaceAt(px, py);
    const r = 3.4 + rnd() * 2.6;
    if (s === 'ob' && land.some((p) => inside(p, px, py))) continue;
    if (range && s === 'ob' && inside(range, px, py)) continue;
    if (s === 'trees' || (s === 'ob' && rnd() < hole.outsideTrees && ['ob', 'trees'].includes(terrain.surfaceAt(px + 7, py)) && ['ob', 'trees'].includes(terrain.surfaceAt(px - 7, py)))) canopy.push({ x: px, y: py, r, t: Math.floor(rnd() * 3) });
  }
canopy.sort((a, b) => b.y - a.y);
const TREE = [['#1f5a35', '#3d8a4e'], ['#25663a', '#4b9a57'], ['#1a4f31', '#357d49']];
const trees =
  canopy.map((c) => `<ellipse cx="${(c.x + 2.2).toFixed(1)}" cy="${(Number(Y(c.y)) + 2.6).toFixed(1)}" rx="${c.r.toFixed(1)}" ry="${(c.r * 0.92).toFixed(1)}" fill="#0b2f1c" opacity=".38"/>`).join('') +
  canopy
    .map((c) => {
      const y = Number(Y(c.y));
      const blob = (dx, dy, k, f) => `<circle cx="${(c.x + dx * c.r).toFixed(1)}" cy="${(y + dy * c.r).toFixed(1)}" r="${(c.r * k).toFixed(1)}" fill="${f}"/>`;
      const [dark, light] = TREE[c.t];
      return blob(0, 0, 1, dark) + blob(-0.22, -0.25, 0.66, light) + blob(-0.38, -0.42, 0.28, '#79bd70');
    })
    .join('');

const w = frame.x1 - frame.x0;
const h = frame.y1 - frame.y0;
const stripes = (step, light) => Array.from({ length: Math.ceil((w + h) / step) }, (_, i) => (i % 2 ? '' : `<rect x="${frame.x0 - h * 0.4 + i * step}" y="-60" width="${step}" height="${h + 120}" fill="${light}"/>`)).join('');
// Dựng hình một lần để hai ảnh khớp nhau từng chi tiết
const body = `<defs>
<clipPath id="cf"><path d="${id.fairway}"/></clipPath><clipPath id="cg"><path d="${id.green}"/></clipPath>
<clipPath id="cb"><path d="${id.bunkers}"/></clipPath><clipPath id="cw"><path d="${id.water}"/></clipPath>
<linearGradient id="water" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#57b6c9"/><stop offset="1" stop-color="#1f7ba0"/></linearGradient>
</defs>
<rect x="${frame.x0}" y="0" width="${w}" height="${h}" fill="#3f7f42"/>
<path d="${path(hole.boundary)}" fill="#5a9a4b"/>
${Array.from({ length: 1500 }, () => { const x = frame.x0 + rnd() * w; const y = rnd() * h; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(1 + rnd() * 3).toFixed(1)}" ry="${(0.6 + rnd() * 1.2).toFixed(1)}" fill="${rnd() < 0.5 ? '#4d8c43' : '#69a757'}" opacity=".45"/>`; }).join('')}
${land.length ? `<path d="${land.map(path).join('')}" fill="#dfe0d8" stroke="#c4c6bc" stroke-width="1"/><path d="${roofs.map(path).join('')}" fill="#d9826b" stroke="#a95a45" stroke-width=".6"/>` : ''}
${range ? `<path d="${path(range)}" fill="#8fc46f" stroke="#6fa95a" stroke-width="1.5" stroke-dasharray="1 5"/>` : ""}
${(hole.paths ?? []).map((p) => `<path d="${curve(p)}" fill="none" stroke="#c9ccc3" stroke-width="4.4" stroke-linejoin="round"/><path d="${curve(p)}" fill="none" stroke="#f1f0ea" stroke-width="3.2" stroke-linejoin="round"/>`).join("")}
<path d="${roads.map(path).join('')}" fill="#f1f0ea" fill-rule="evenodd" stroke="#c9ccc3" stroke-width=".8"/>
<path d="${id.fairway}" fill="#7fc062" stroke="#6fb058" stroke-width="3"/>
<g clip-path="url(#cf)"><g transform="rotate(24 0 ${h / 2})">${stripes(9, '#93cf72')}</g></g>
<path d="${id.tees}" fill="#a5da83" stroke="#5f9f4c" stroke-width="1"/>
<path d="${id.fringe}" fill="#8ccb69"/>
<path d="${id.green}" fill="#b3e58b"/>
<g clip-path="url(#cg)"><g transform="rotate(-32 ${hole.pin.x} ${Y(hole.pin.y)})">${stripes(2.6, '#c0ec9a')}</g></g>
<path d="${id.bunkers}" fill="#f8f1dc" stroke="#4f8d44" stroke-width="1.4"/>
<g clip-path="url(#cb)"><path d="${id.bunkers}" fill="none" stroke="#d8c79a" stroke-width="2.6" transform="translate(.7 .9)"/><path d="${id.bunkers}" fill="none" stroke="#ffffff" stroke-width="1" transform="translate(-.8 -.9)"/></g>
<path d="${id.water}" fill="url(#water)" stroke="#d9cf9b" stroke-width="2"/>
<g clip-path="url(#cw)"><path d="${id.water}" fill="none" stroke="#8fd6dc" stroke-width="5" opacity=".5"/>${Array.from({ length: hole.water.length ? 42 : 0 }, () => { const pts = hole.water.flat(); const lo = (k) => Math.min(...pts.map((p) => p[k])); const hi = (k) => Math.max(...pts.map((p) => p[k])); const x = lo('x') + rnd() * (hi('x') - lo('x')); const y = Number(Y(lo('y') + rnd() * (hi('y') - lo('y')))); const l = 3 + rnd() * 6; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${l / 2} -1.1 ${l} 0" fill="none" stroke="#c5eef0" stroke-width=".55" opacity=".6"/>`; }).join('')}</g>
${trees}
<clipPath id="ci"><path d="${path(hole.boundary)}"/></clipPath>
<g clip-path="url(#ci)" fill="none" stroke="#fff" stroke-width=".8" stroke-dasharray="4 3" opacity=".75">${ARCS.map((r) => `<circle cx="${hole.pin.x}" cy="${Y(hole.pin.y)}" r="${r}"/>`).join('')}</g>
<path d="${path(hole.boundary)}" fill="none" stroke="#fff" stroke-width=".9" stroke-dasharray=".9 7" stroke-linecap="round"/>
`;
const svg = (box, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${(box.x1 - box.x0) * px}" height="${(box.y1 - box.y0) * px}" viewBox="${box.x0} ${Y(box.y1)} ${box.x1 - box.x0} ${box.y1 - box.y0}">${body}</svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
const page = await browser.newPage();
const mini = 300 / w;
for (const [name, box, px, quality] of [['hole', hole.frame, 3, 0.78], ['green', hole.greenFrame, 14, 0.8], ['mini', hole.frame, mini, 0.8]]) {
  const size = { w: Math.round((box.x1 - box.x0) * px), h: Math.round((box.y1 - box.y0) * px) };
  const data = await page.evaluate(
    async ({ src, size, quality }) => {
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: size.w, height: size.h });
      c.getContext('2d').drawImage(img, 0, 0, size.w, size.h);
      return c.toDataURL('image/webp', quality).split(',')[1];
    },
    { src: svg(box, px), size, quality },
  );
  writeFileSync(`assets/sim/${hole.id}-${name}.webp`, Buffer.from(data, 'base64'));
}
await browser.close();
