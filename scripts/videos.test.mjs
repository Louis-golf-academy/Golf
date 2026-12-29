import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, lessonFor, newsFirst, pickFeatured, savedVideos, upNext } from '../src/content/live/videos.ts';
import { boardResults } from '../src/lib/golfStats.ts';

const now = Date.parse('2026-12-27T00:00:00Z');
const v = (id, over = {}) => ({ id, title: id, channel: 'K', lang: 'en', region: 'intl', group: 'highlights', publishedAt: '2026-12-26T00:00:00Z', ...over });

test('thời lượng', () => {
  assert.equal(clock(45), '0:45');
  assert.equal(clock(605), '10:05');
  assert.equal(clock(3723), '1:02:03');
});

test('video nổi bật: ghim trước, rồi video vừa đăng, rồi mỗi giờ một video khác', () => {
  const HOUR = 3600000;
  const at = (h) => ({ publishedAt: new Date(now - h * HOUR).toISOString() });
  const items = [v('s', { short: true, ...at(1) }), ...[5, 10, 20, 30, 40, 50, 100].map((h) => v(`h${h}`, at(h)))];
  assert.equal(pickFeatured({ featured: 's', items }, now).id, 's');
  assert.equal(pickFeatured({ featured: null, items: [v('new', at(2)), ...items] }, now).id, 'new');
  const day = Array.from({ length: 12 }, (_, h) => pickFeatured({ featured: 'gone', items }, now + h * HOUR).id);
  assert.ok(day.every((id, i) => i === 0 || id !== day[i - 1]), 'giờ nào cũng đổi');
  assert.deepEqual([...new Set(day.slice(0, 6))].sort(), ['h10', 'h20', 'h30', 'h40', 'h5', 'h50']);
  assert.equal(pickFeatured({ featured: null, items: [items[0], v('old', at(900))] }, now).id, 'old');
  assert.equal(pickFeatured({ featured: null, items: [] }, now), undefined);
});

test('mục ít video: không đưa video cũ hơn 3 ngày lên nổi bật khi có video mới hơn', () => {
  const at = (h) => ({ group: 'vietnam', publishedAt: new Date(now - h * 3600000).toISOString() });
  const items = [v('a', at(20)), v('b', at(40)), v('old', { ...at(190), group: 'news' })];
  const day = Array.from({ length: 12 }, (_, h) => pickFeatured({ featured: null, items }, now + h * 3600000).id);
  assert.deepEqual([...new Set(day)].sort(), ['a', 'b']);
});

test('tin tức và highlights mới được ưu tiên hơn loại khác', () => {
  const at = (h) => new Date(now - h * 3600000).toISOString();
  const items = [v('gear', { group: 'equipment', publishedAt: at(4) }), v('news', { group: 'news', publishedAt: at(9) }), v('old', { publishedAt: at(200) })];
  assert.deepEqual(newsFirst(items, now).map((x) => x.id), ['news', 'gear', 'old']);
  const many = [items[0], ...[5, 6, 7, 8, 9, 10].map((h) => v(`h${h}`, { publishedAt: at(h) }))];
  for (let h = 0; h < 7; h++) assert.notEqual(pickFeatured({ featured: null, items: many }, now + h * 3600000).id, 'gear');
});

test('xem tiếp: cùng loại, chưa xem và cùng nhóm trước', () => {
  const items = [v('a'), v('b', { group: 'stories' }), v('c'), v('d'), v('s', { short: true })];
  assert.deepEqual(upNext(items, items[0], { 'https://www.youtube.com/watch?v=c': true }).map((x) => x.id), ['d', 'b', 'c']);
});

test('video đã lưu: còn xem được khi đã rời bản tin, đọc được cả bản thử cũ', () => {
  assert.deepEqual(savedVideos({ gone: v('gone'), b: null, 'yt:a': true, 'yt:x': true, 'yt:c': false }, [v('a'), v('b'), v('c')]).map((x) => x.id), ['a', 'gone']);
});

test('bài học ứng với cú đánh', () => {
  assert.equal(lessonFor('Rory nearly aces with his putter'), 11);
  assert.equal(lessonFor('Best bunker shots of 2026'), 10);
  assert.equal(lessonFor('Longest drives'), 9);
  assert.equal(lessonFor('Hits 7-iron to two feet'), 6);
  assert.equal(lessonFor('Final Round Highlights'), null);
});

test('bảng điểm: thêm giải mới tự cập nhật, không lặp giải báo chí đã có, giải đang đấu lên đầu', () => {
  const press = { updatedAt: '2026-12-01', standings: [], results: [{ id: 'cme', tour: 'LPGA', event: 'CME', end: '2026-11-22', rows: [], source: 'Báo', url: '' }] };
  const row = { id: '1', name: 'A', country: '', team: false, pos: 1, tied: true, score: -3, rounds: [69, 70] };
  const event = (id, start, end, state) => ({ id, name: id, start: `${start}T05:00Z`, end: `${end}T05:00Z`, season: 2026, state, rows: [row] });
  const tours = [
    { key: 'lpga', name: 'LPGA', upcoming: [], current: event('x', '2026-11-19', '2026-11-22', 'post') },
    { key: 'eur', name: 'DP World Tour', upcoming: [], current: event('y', '2026-12-10', '2026-12-13', 'post') },
    { key: 'pga', name: 'PGA Tour', upcoming: [], current: event('z', '2026-12-03', '2026-12-06', 'in') },
  ];
  const out = boardResults(press, { generatedAt: null, tours });
  assert.deepEqual(out.map((r) => r.id), ['z', 'y', 'cme']);
  assert.deepEqual(out[1].rows, [{ pos: 'T1', name: 'A', score: '-3', total: 139 }]);
  assert.equal(out[0].rows[0].total, undefined);
});
