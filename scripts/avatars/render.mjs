// Vẽ các ảnh đại diện golfer có sẵn vào assets/avatars. Chạy: node scripts/avatars/render.mjs (cần playwright).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = new URL('../../assets/avatars/', import.meta.url);
const SIZE = 320;

const shade = 'rgba(0,0,0,.13)';
const cap = (c, d) => `<path d="M138 196C138 108 192 76 256 76s118 32 118 120z" fill="${c}"/><path d="M256 76c64 0 118 32 118 120h-44c0-60-26-104-74-120z" fill="${d}"/><circle cx="256" cy="78" r="10" fill="${d}"/><path d="M128 198c30-30 226-30 256 0 10 12 4 26-12 24-70-14-162-14-232 0-16 2-22-12-12-24z" fill="${d}"/>`;
const badge = '<circle cx="256" cy="136" r="23" fill="#fff"/><g fill="#c3cbc5"><circle cx="248" cy="130" r="3"/><circle cx="260" cy="128" r="3"/><circle cx="254" cy="140" r="3"/><circle cx="266" cy="138" r="3"/></g>';
const visor = (c, d) => `<path d="M136 200c0-22 6-40 14-52 60-26 152-26 212 0 8 12 14 30 14 52z" fill="${c}"/><path d="M122 204c34-30 234-30 268 0 10 12 2 26-14 23-72-15-168-15-240 0-16 3-24-11-14-23z" fill="${d}"/>`;
const flat = (c, d) => `<path d="M126 196c-8-78 58-118 134-116 82 2 136 42 128 112-70-22-190-24-262 4z" fill="${c}"/><path d="M122 198c62-34 200-34 268-6 8 10 2 24-12 22-76-18-172-16-246 6-14 2-20-12-10-22z" fill="${d}"/><path d="M200 88c-10 30-12 60-10 88M316 90c12 28 14 56 12 84" stroke="${d}" stroke-width="5" fill="none"/>`;
const bucket = (c, d) => `<path d="M156 176c4-70 40-98 100-98s96 28 100 98z" fill="${c}"/><path d="M154 160h204l4 26H150z" fill="${d}"/><path d="M150 180c60-14 152-14 212 0 24 14 44 32 50 48-96-26-216-26-312 0 6-16 26-34 50-48z" fill="${c}"/>`;
const eyes = '<g fill="#2a2320"><ellipse cx="216" cy="252" rx="10" ry="13"/><ellipse cx="296" cy="252" rx="10" ry="13"/></g><g fill="#fff"><circle cx="220" cy="247" r="4"/><circle cx="300" cy="247" r="4"/></g>';
const lashes = '<path d="M203 243l-10-7M309 243l10-7" stroke="#2a2320" stroke-width="5" stroke-linecap="round"/>';
const glasses = '<path d="M172 236h168c4 0 8 4 7 10-3 28-18 42-42 42-22 0-34-14-40-34-4-8-14-8-18 0-6 20-18 34-40 34-24 0-39-14-42-42-1-6 3-10 7-10z" fill="#1c2430"/><path d="M188 246l22 0-14 26zM282 246l22 0-14 26z" fill="#fff" opacity=".28"/>';
const smile = '<path d="M222 306c18 20 50 20 68 0" stroke="#8a3b2e" stroke-width="7" stroke-linecap="round" fill="none"/>';
const grin = '<path d="M216 300h80c-4 28-20 40-40 40s-36-12-40-40z" fill="#8a3b2e"/><path d="M222 300h68c-1 8-3 12-5 14h-58c-2-2-4-6-5-14z" fill="#fff"/>';
const brows = (c) => `<path d="M200 228c10-7 22-7 32-1M280 227c10-6 22-6 32 1" stroke="${c}" stroke-width="7" stroke-linecap="round" fill="none"/>`;
// Gậy vác vai: đầu gậy ở phía trên
const iron = '<path d="M356 470L446 178" stroke="#e8edef" stroke-width="10" stroke-linecap="round"/><path d="M440 190l10-34c18-10 40-6 48 8-6 20-28 34-58 26z" fill="#c4ced3"/><path d="M462 160l-6 28M474 158l-7 30M486 160l-7 26" stroke="#8d999f" stroke-width="3"/>';
const driver = '<path d="M356 470L440 184" stroke="#e8edef" stroke-width="10" stroke-linecap="round"/><path d="M432 194c-4-34 14-52 40-50 24 2 36 22 26 38-10 14-36 18-66 12z" fill="#222a30"/><path d="M446 164c8-8 20-10 30-6" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" fill="none"/>';
const ground = (g) => `<path d="M0 372c120-54 300-60 512-10v150H0z" fill="${g}"/>`;
const flag = '<path d="M74 380V168" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M78 170l62 24-62 26z" fill="#e24b3b"/>';

const person = ({ bg, grass, skin, shirt, collar, back = '', hair = '', face, hat, gear = iron, front = '', scene = flag }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${SIZE}" height="${SIZE}">
<rect width="512" height="512" fill="${bg}"/>${ground(grass)}${scene}${gear}${back}
<path d="M84 512c4-88 62-126 134-132h76c72 6 130 44 134 132z" fill="${shirt}"/>
<path d="M216 330h80v62c-14 26-66 26-80 0z" fill="${skin}"/><path d="M216 350c20 22 60 22 80 0v16c-20 20-60 20-80 0z" fill="${shade}"/>
<path d="M212 374l44 48-34 30-34-66zM300 374l-44 48 34 30 34-66z" fill="${collar}"/><circle cx="256" cy="452" r="5" fill="${collar}"/><circle cx="256" cy="478" r="5" fill="${collar}"/>
<ellipse cx="148" cy="258" rx="18" ry="25" fill="${skin}"/><ellipse cx="364" cy="258" rx="18" ry="25" fill="${skin}"/>
<path d="M150 210c0-70 40-104 106-104s106 34 106 104v48c0 64-46 106-106 106s-106-42-106-106z" fill="${skin}"/>
${hair}<path d="M250 262c-6 14-8 22 8 22" stroke="${shade}" stroke-width="7" stroke-linecap="round" fill="none"/>
<g fill="#e0634f" opacity=".22"><circle cx="190" cy="290" r="17"/><circle cx="322" cy="290" r="17"/></g>${face}${hat}${front}</svg>`;

const sides = (c) => `<path d="M146 196h26c-2 24-6 40-16 52-8-10-12-30-10-52zM366 196h-26c2 24 6 40 16 52 8-10 12-30 10-52z" fill="${c}"/>`;
const AVATARS = {
  'mu-xanh': person({ bg: '#BFE3F2', grass: '#6DB56F', skin: '#F2C29B', shirt: '#0E4D2F', collar: '#1F7A4D', hair: sides('#2b211c'), face: eyes + brows('#2b211c') + smile, hat: cap('#1F7A4D', '#0E4D2F') + badge }),
  'duoi-ngua': person({ bg: '#FBD9CF', grass: '#8CC084', skin: '#F7CFAE', shirt: '#E8617A', collar: '#fff', back: '<path d="M340 130c70-10 104 40 92 104-8 44-30 70-52 84 6-60 0-120-40-188z" fill="#4a2c20"/>', hair: '<path d="M144 220c-4-90 44-132 112-132s116 42 112 132c-20-30-40-46-60-52-40 12-90 14-124 4-16 10-30 26-40 48z" fill="#4a2c20"/>', face: eyes + lashes + brows('#4a2c20') + grin, hat: visor('#fff', '#E8617A') }),
  'co-dien': person({ bg: '#F1E2B8', grass: '#7FAE68', skin: '#EDB98F', shirt: '#7A4A2B', collar: '#F3E6CC', hair: sides('#5b3a22'), face: eyes + brows('#5b3a22') + '<path d="M256 292c-14-12-44-8-54 14 18 8 42 6 54-6 12 12 36 14 54 6-10-22-40-26-54-14z" fill="#5b3a22"/><path d="M238 322c10 8 26 8 36 0" stroke="#8a3b2e" stroke-width="6" stroke-linecap="round" fill="none"/>', hat: flat('#A8794B', '#84592F'), gear: driver }),
  'kinh-ram': person({ bg: '#FFCF8A', grass: '#5FA777', skin: '#C98B5F', shirt: '#1F3B5C', collar: '#F4B53F', hair: sides('#17120f'), face: glasses + smile, hat: cap('#fff', '#DDE3E6').replace('fill="#DDE3E6"/><circle', 'fill="#EEF1F2"/><circle'), gear: driver }),
  'mu-vanh': person({ bg: '#D9E9C6', grass: '#73B06A', skin: '#F5C9A6', shirt: '#fff', collar: '#C8A24A', back: '<path d="M136 200c-14 70-16 140 4 190h232c20-50 18-120 4-190z" fill="#1f1a1a"/>', hair: '<path d="M146 236c-2-70 40-110 110-110s112 40 110 110c-14-32-34-50-60-58-30 8-70 8-100 0-26 8-46 26-60 58z" fill="#1f1a1a"/>', face: eyes + lashes + brows('#1f1a1a') + smile, hat: bucket('#F0DDB0', '#0E4D2F') }),
  'rau-bac': person({ bg: '#C9D6EC', grass: '#6FAA74', skin: '#F0BF9C', shirt: '#8E2F3C', collar: '#F6F1E6', hair: sides('#d5dadc') + '<path d="M150 246c10 28 26 40 52 42 30-14 78-14 108 0 26-2 42-14 52-42 4 84-36 134-106 134s-110-50-106-134z" fill="#E6EAEB"/>', face: eyes + brows('#d5dadc') + '<path d="M224 312c18 18 46 18 64 0" stroke="#8a3b2e" stroke-width="8" stroke-linecap="round" fill="none"/>', hat: cap('#24466B', '#18324E') + badge }),
  'golfer-nhi': person({ bg: '#FFE48A', grass: '#7CC47A', skin: '#F4C5A0', shirt: '#2F86C9', collar: '#fff', hair: sides('#1d1715') + '<path d="M186 196c10 22 26 24 36 8 8 18 28 20 38 0 10 16 30 18 44-8z" fill="#1d1715"/>', face: eyes + brows('#1d1715') + grin + '<g fill="#c98a62"><circle cx="196" cy="276" r="3.5"/><circle cx="208" cy="282" r="3.5"/><circle cx="304" cy="282" r="3.5"/><circle cx="316" cy="276" r="3.5"/></g>', hat: '<path d="M140 200C138 108 192 76 256 76s118 32 116 124c-60-22-172-22-232 0z" fill="#E24B3B"/><path d="M206 184c8-34 92-34 100 0" fill="none" stroke="#B93628" stroke-width="10"/><path d="M140 200c60-24 172-24 232 0l-2 14c-64-20-164-20-228 0z" fill="#B93628"/>' }),
  'bong-golf': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${SIZE}" height="${SIZE}"><rect width="512" height="512" fill="#0E4D2F"/>${ground('#1F7A4D')}<path d="M226 424h60l-20 88h-20z" fill="#E2BF6A"/><circle cx="256" cy="274" r="158" fill="#fff"/><path d="M256 432a158 158 0 0 0 140-232c10 110-70 200-230 204 26 18 58 28 90 28z" fill="#DCE3DE"/><g fill="#D3DAD5">${[[150, 300], [178, 338], [142, 256], [214, 370], [256, 384], [298, 370], [334, 338], [362, 300], [370, 256], [256, 236]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</g>${glasses.replace('<path', '<g transform="translate(0 12)"><path')}</g><path d="M208 326c26 28 70 28 96 0" stroke="#1c2430" stroke-width="9" stroke-linecap="round" fill="none"/>${cap('#E2BF6A', '#C8A24A').replaceAll('/>', ' transform="translate(-38 -14) scale(1.15)"/>')}</svg>`,
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, svg] of Object.entries(AVATARS)) {
  const data = await page.evaluate(
    async ([src, size]) => {
      const img = new Image();
      img.src = `data:image/svg+xml,${encodeURIComponent(src)}`;
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
      c.getContext('2d').drawImage(img, 0, 0, size, size);
      return c.toDataURL('image/webp', 0.9).split(',')[1];
    },
    [svg, SIZE],
  );
  writeFileSync(new URL(`${name}.webp`, OUT), Buffer.from(data, 'base64'));
}
await browser.close();
