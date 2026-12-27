import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, lessonFor, pickFeatured, upNext } from '../src/content/live/videos.ts';

const now = Date.parse('2026-12-27T00:00:00Z');
const v = (id, over = {}) => ({ id, title: id, channel: 'K', lang: 'en', region: 'intl', group: 'highlights', publishedAt: '2026-12-26T00:00:00Z', ...over });

test('thời lượng', () => {
  assert.equal(clock(45), '0:45');
  assert.equal(clock(605), '10:05');
  assert.equal(clock(3723), '1:02:03');
});

test('video nổi bật: ghim trước, rồi trong nước mới, rồi video dài mới nhất', () => {
  const items = [v('s', { short: true }), v('a'), v('vn', { region: 'vn' })];
  assert.equal(pickFeatured({ featured: 's', items }, now).id, 's');
  assert.equal(pickFeatured({ featured: null, items }, now).id, 'vn');
  assert.equal(pickFeatured({ featured: 'gone', items: [items[0], items[1], v('old', { region: 'vn', publishedAt: '2026-11-01T00:00:00Z' })] }, now).id, 'a');
  assert.equal(pickFeatured({ featured: null, items: [] }, now), undefined);
});

test('xem tiếp: cùng loại, chưa xem và cùng nhóm trước', () => {
  const items = [v('a'), v('b', { group: 'stories' }), v('c'), v('d'), v('s', { short: true })];
  assert.deepEqual(upNext(items, items[0], { 'yt:c': true }).map((x) => x.id), ['d', 'b', 'c']);
});

test('bài học ứng với cú đánh', () => {
  assert.equal(lessonFor('Rory nearly aces with his putter'), 11);
  assert.equal(lessonFor('Best bunker shots of 2026'), 10);
  assert.equal(lessonFor('Longest drives'), 9);
  assert.equal(lessonFor('Hits 7-iron to two feet'), 6);
  assert.equal(lessonFor('Final Round Highlights'), null);
});
