import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectVideos, fromApi, groupOf, mergeVideos, parseVideoFeed, seconds } from './videos.mjs';

const intl = { name: 'PGA TOUR', lang: 'en', region: 'intl', group: 'highlights' };
const vn = { name: 'VGA', lang: 'vi', region: 'vn', group: 'vietnam' };

test('xếp nhóm video', () => {
  const g = (title, c = intl, short = false) => groupOf({ title, short }, c);
  assert.equal(g('Top 10 shots of the year'), 'bestshots');
  assert.equal(g('60 Minutes Of The Best Golf Shots Of 2026'), 'bestshots');
  assert.equal(g('Unlucky Golf Shots | 2026 Edition'), 'bestshots');
  assert.equal(g('Final Round Highlights'), 'highlights');
  assert.equal(g("What's in the bag: Scheffler"), 'equipment');
  assert.equal(g('Course management with a caddie'), 'strategy');
  assert.equal(g('The journey of Jeeno Thitikul'), 'stories');
  assert.equal(g('Anything', intl, true), 'shorts');
  assert.equal(g('Press Conferences | TGL Match 2'), 'news');
  assert.equal(g('Tiger Woods REACTS to second-round performance'), 'news');
  assert.equal(g('Bản tin GolfNews 360 kỳ 783', vn), 'news');
  assert.equal(g('Final Round Highlights', vn), 'highlights');
  assert.equal(g('Cách putting bằng gậy hybrid', vn), 'vietnam');
  assert.equal(g('Bản tin nhanh', vn, true), 'vietnam');
  assert.equal(g('Something else'), 'highlights');
});

test('thời lượng ISO', () => {
  assert.equal(seconds('PT1H2M3S'), 3723);
  assert.equal(seconds('PT45S'), 45);
  assert.equal(seconds(undefined), 0);
});

test('RSS của kênh: giải mã tiêu đề, nhận ra video ngắn, bỏ mục hỏng', () => {
  const entry = (id, title, link) => `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><link rel="alternate" href="${link}"/><published>2026-12-20T10:00:00+00:00</published></entry>`;
  const out = parseVideoFeed(`<feed><title>Kênh</title>${entry('abcdefghijk', 'Tiger &amp; Rory', 'https://www.youtube.com/watch?v=abcdefghijk')}${entry('bcdefghijkl', 'Wow', 'https://www.youtube.com/shorts/bcdefghijkl')}${entry('bad', 'x', '')}</feed>`, intl);
  assert.deepEqual(out.map((v) => [v.id, v.title, v.group]), [['abcdefghijk', 'Tiger & Rory', 'highlights'], ['bcdefghijkl', 'Wow', 'shorts']]);
  assert.equal(out[0].publishedAt, '2026-12-20T10:00:00.000Z');
});

test('API: bỏ video không cho nhúng, riêng tư, đang phát trực tiếp hoặc bị chặn ở Việt Nam', () => {
  const v = (id, over = {}) => ({ id, snippet: { title: id, publishedAt: '2026-12-20T10:00:00Z', liveBroadcastContent: over.live ?? 'none' }, contentDetails: { duration: over.d ?? 'PT5M', regionRestriction: over.r }, status: { embeddable: over.embed ?? true, privacyStatus: over.p ?? 'public' } });
  const out = fromApi([v('a'), v('b', { embed: false }), v('c', { p: 'private' }), v('d', { live: 'live', d: 'P0D' }), v('e', { d: 'PT40S' }), v('f', { r: { blocked: ['VN'] } }), v('g', { r: { allowed: ['US'] } }), v('h', { r: { blocked: ['US'] } })], intl);
  assert.deepEqual(out.map((x) => [x.id, x.duration, x.group]), [['a', 300, 'highlights'], ['e', 40, 'shorts'], ['h', 300, 'highlights']]);
});

test('gộp video: bỏ trùng, mới nhất trước, giới hạn mỗi nhóm', () => {
  const v = (id, day, title = id) => ({ id, title, group: 'highlights', publishedAt: `2026-12-${day}T00:00:00Z` });
  assert.deepEqual(mergeVideos([v('a', 10), v('b', 12), v('a', 10), v('c', 11, 'B'), v('d', 9)], () => 2).map((x) => x.id), ['b', 'a']);
});

test('một kênh không chiếm hết tin tức và highlights', () => {
  const v = (id, channel, group) => ({ id: `${channel}${id}`, title: `${channel} ${id}`, channel, group, publishedAt: `2026-12-${20 - id}T00:00:00Z` });
  const ten = Array.from({ length: 10 }, (_, i) => i);
  const out = mergeVideos([...ten.map((i) => v(i, 'TGL', 'highlights')), v(15, 'PGA', 'highlights'), ...ten.map((i) => v(i, 'VN', 'vietnam'))]);
  const count = (c) => out.filter((x) => x.channel === c).length;
  assert.deepEqual([count('TGL'), count('PGA'), count('VN')], [6, 1, 10]);
});

test('kênh lỗi thì giữ video cũ còn hạn, bỏ video quá hạn', async (t) => {
  const now = Date.parse('2026-12-27T00:00:00Z');
  const old = (id, fetchedAt) => ({ id, title: id, channel: 'VGA', group: 'vietnam', publishedAt: '2026-10-01T00:00:00Z', fetchedAt });
  const previous = { generatedAt: '2026-12-26T00:00:00Z', items: [old('a', '2026-12-20T00:00:00Z'), old('b', '2026-11-01T00:00:00Z')] };
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }));
  const { feed, ok } = await collectVideos({ featured: null, channels: [vn] }, previous, undefined, now);
  assert.equal(ok, 0);
  assert.deepEqual(feed.items.map((v) => v.id), ['a']);
  assert.equal(feed.generatedAt, previous.generatedAt);
});

test('nhận ra video nữ golfer theo kênh và tiêu đề, không bị giải nam đẩy ra', () => {
  const v = (title, channel = intl) => fromApi([{ id: title, snippet: { title, publishedAt: '2026-12-20T10:00:00Z', liveBroadcastContent: 'none' }, contentDetails: { duration: 'PT5M' }, status: { embeddable: true, privacyStatus: 'public' } }], channel)[0].women;
  assert.equal(v('On repeat', { ...intl, women: true }), true);
  for (const t of ['Can Annika Sorenstam & Her Son Break 30?', "AIG Women's Open highlights", 'Giải nữ quốc gia', 'Lexi Thompson has the answers']) assert.equal(v(t), true, t);
  for (const t of ['Final Round Highlights', 'Rory McIlroy wins', 'Phụ kiện nữa cho golfer', 'Bản tin 783: ra mắt VGA Ladies Union Cup', 'GIẢI VÔ ĐỊCH NAM - NỮ 2026']) assert.equal(v(t), undefined, t);
  const item = (i, women) => ({ id: `${women}${i}`, title: `${women} ${i}`, channel: `K${i}`, group: 'highlights', publishedAt: `2026-12-${women ? 10 : 20}T00:00:00Z`, ...(women ? { women } : {}) });
  assert.equal(mergeVideos([...Array.from({ length: 40 }, (_, i) => item(i, false)), ...Array.from({ length: 8 }, (_, i) => item(i, true))]).filter((x) => x.women).length, 8);
});
