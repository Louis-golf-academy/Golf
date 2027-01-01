import assert from 'node:assert/strict';
import { test } from 'node:test';
import { remixNews, remixVideos, videoFront } from '../src/content/live/remix.ts';
import { clock, lessonFor, savedVideos, upNext, watchUrl } from '../src/content/live/videos.ts';
import { boardResults } from '../src/lib/golfStats.ts';

const now = Date.parse('2026-12-27T00:00:00Z');
const v = (id, over = {}) => ({ id, title: id, channel: 'K', lang: 'en', region: 'intl', group: 'highlights', publishedAt: '2026-12-26T00:00:00Z', ...over });

test('thời lượng', () => {
  assert.equal(clock(45), '0:45');
  assert.equal(clock(605), '10:05');
  assert.equal(clock(3723), '1:02:03');
});

const at = (h) => new Date(now - h * 3600000).toISOString();
const turn = (over = {}) => ({ seed: 7, n: 0, at: now, seen: {}, ...over });
const COUNT = { picks: 4, latest: 4 };
const ids = (list) => list.map((x) => x.id);
const many = [v('gear', { group: 'equipment', publishedAt: at(1) }), ...Array.from({ length: 13 }, (_, i) => v(`h${i}`, { publishedAt: at(2 + i * 5) })), v('old', { publishedAt: at(200) })];

test('video nổi bật: ghim trước, mỗi lượt một video tin tức hoặc highlights mới khác nhau', () => {
  assert.equal(videoFront({ featured: 'old', items: many }, turn(), COUNT).featured.id, 'old');
  const leads = Array.from({ length: 13 }, (_, n) => videoFront({ featured: 'gone', items: many }, turn({ n }), COUNT).featured.id);
  assert.equal(new Set(leads).size, 13, 'đi hết mọi video rồi mới lặp');
  assert.ok(!leads.includes('gear') && !leads.includes('old'));
  assert.equal(videoFront({ featured: null, items: [v('s', { short: true }), v('old', { publishedAt: at(900) })] }, turn(), COUNT).featured.id, 'old');
  assert.equal(videoFront({ featured: null, items: [] }, turn(), COUNT).featured, undefined);
});

test('đầu trang: video mới nhất đúng giờ đăng, không video nào lặp hoặc mất', () => {
  for (let n = 0; n < 13; n++) {
    const f = videoFront({ featured: null, items: many }, turn({ n }), COUNT);
    assert.deepEqual(ids(f.latest), ids(many.filter((x) => x !== f.featured).slice(0, 4)));
    assert.equal(f.picks.length, 4);
    assert.deepEqual(ids([f.featured, ...f.picks, ...f.latest, ...f.more]).sort(), ids(many).sort());
  }
});

test('mỗi máy một thứ tự; cùng lượt thì đứng yên kể cả khi có video mới về', () => {
  assert.notDeepEqual(ids(remixVideos(many, turn())), ids(remixVideos(many, turn({ seed: 8 }))));
  const t = turn({ n: 40 });
  const later = [v('new', { publishedAt: at(-1) }), ...many];
  const before = videoFront({ featured: null, items: many }, t, COUNT);
  const after = videoFront({ featured: null, items: later }, t, COUNT);
  assert.equal(after.featured.id, before.featured.id);
  assert.equal(after.latest[0].id, 'new');
  assert.deepEqual(ids(remixVideos(later, t)).filter((id) => id !== 'new'), ids(remixVideos(many, t)));
});

test('video đã xem lùi ra sau', () => {
  const seen = Object.fromEntries(many.slice(1, 13).map((x) => [watchUrl(x.id), true]));
  for (let n = 0; n < 5; n++) assert.equal(videoFront({ featured: null, items: many }, turn({ n, seen }), COUNT).featured.id, 'h12');
});

test('mục ít video: không đưa video cũ hơn 3 ngày lên nổi bật khi có video mới hơn', () => {
  const items = [v('a', { group: 'vietnam', publishedAt: at(20) }), v('b', { group: 'vietnam', publishedAt: at(40) }), v('old', { group: 'news', publishedAt: at(190) })];
  const leads = Array.from({ length: 6 }, (_, n) => videoFront({ featured: null, items }, turn({ n }), COUNT).featured.id);
  assert.deepEqual([...new Set(leads)].sort(), ['a', 'b']);
});

test('khoảng 20% là video nữ golfer, kể cả khi video nữ cũ hơn 3 ngày', () => {
  const women = Array.from({ length: 10 }, (_, i) => v(`w${i}`, { women: true, publishedAt: at(100 + i * 40) }));
  const items = [...many, ...women].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  for (const seed of [7, 8, 10]) {
    let leads = 0;
    let shown = 0;
    for (let n = 0; n < 50; n++) {
      const f = videoFront({ featured: null, items }, turn({ n, seed }), COUNT);
      const count = [f.featured, ...f.picks].filter((x) => x.women).length;
      assert.equal(count, 1, 'mỗi lượt đúng 1 trong 5 video đầu trang');
      leads += f.featured.women ? 1 : 0;
      shown += count;
      assert.deepEqual(ids([f.featured, ...f.picks, ...f.latest, ...f.more]).sort(), ids(items).sort());
    }
    assert.equal(leads, 10);
    assert.equal(shown, 50);
  }
  const list = remixVideos(items, turn());
  const sameChannel = new Set(Array.from({ length: 50 }, (_, n) => videoFront({ featured: null, items }, turn({ n }), COUNT)).flatMap((f) => [f.featured, ...f.picks]).filter((x) => x.women).map((x) => x.id));
  assert.ok(sameChannel.size <= 4, 'một kênh không chiếm hết chỗ của nữ golfer');
  assert.deepEqual(ids(list).sort(), ids(items).sort());
  assert.equal(list.slice(0, 10).filter((x) => x.women).length, 2);
});

test('mục chỉ có một hai video nữ cũ thì không kéo lên đầu; mục toàn video nữ vẫn đủ', () => {
  const items = [v('a', { publishedAt: at(5) }), v('b', { publishedAt: at(9) }), v('c', { publishedAt: at(12) }), v('w', { women: true, publishedAt: at(200) })];
  for (let n = 0; n < 6; n++) assert.notEqual(videoFront({ featured: null, items }, turn({ n }), COUNT).featured.id, 'w');
  const only = ['x', 'y', 'z'].map((id, i) => v(id, { women: true, publishedAt: at(5 + i) }));
  assert.deepEqual(ids(remixVideos(only, turn())).sort(), ['x', 'y', 'z']);
  assert.ok(videoFront({ featured: null, items: only }, turn(), COUNT).featured);
});

test('tin đọc: tin trong nước 7 ngày lên đầu, tin cũ giữ thứ tự', () => {
  const n = (id, region, h) => ({ id, region, publishedAt: h === null ? null : at(h) });
  const items = [n('i1', 'intl', 1), n('v1', 'vn', 5), n('i2', 'intl', 9), n('v2', 'vn', 30), n('i3', 'intl', 200), n('v3', 'vn', 300), n('x', 'intl', null)];
  const out = [0, 1].map((k) => ids(remixNews(items, turn({ n: k }))));
  for (const o of out) {
    assert.deepEqual(o.slice(0, 2).sort(), ['v1', 'v2']);
    assert.deepEqual(o.slice(4), ['i3', 'v3', 'x']);
  }
  assert.notEqual(out[0][0], out[1][0]);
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

test('AC10: vuốt ngang đổi đúng một video, không chặn cuộn dọc', async () => {
  const { isSwipe, swipeStep } = await import('../src/lib/swipeRules.ts');
  assert.equal(swipeStep(-120, 10, -0.2), 1, 'vuốt trái sang video sau');
  assert.equal(swipeStep(120, -8, 0.2), -1, 'vuốt phải về video trước');
  assert.equal(swipeStep(-30, 4, -0.9), 1, 'vuốt ngắn nhưng nhanh');
  assert.equal(swipeStep(-30, 4, -0.1), 0, 'chưa đủ xa');
  assert.equal(swipeStep(-120, 4, 0.9), 0, 'kéo ngược lại là đổi ý');
  assert.equal(swipeStep(-60, 200, -1), 0, 'cuộn dọc');
  assert.equal(isSwipe(5, 0), false);
});

test('AC10: thứ tự video ngắn đứng yên trong một lượt, không trùng, có video trong nước', async () => {
  const { shortsFeed } = await import('../src/content/live/remix.ts');
  const at = Date.parse('2027-01-01T00:00:00Z');
  const items = Array.from({ length: 60 }, (_, i) => ({ id: `v${i}`, title: '', channel: 'X', lang: 'en', group: 'shorts', region: i > 50 ? 'vn' : 'intl', short: i % 6 !== 5, publishedAt: new Date(at - i * 7200_000).toISOString() }));
  const turn = { seed: 7, n: 2, at, seen: {} };
  const a = shortsFeed(items, turn, 'VN');
  assert.deepEqual(shortsFeed(items, turn, 'VN').map((v) => v.id), a.map((v) => v.id));
  assert.equal(new Set(a.map((v) => v.id)).size, items.filter((v) => v.short).length);
  const local = a.slice(0, 20).filter((v) => v.region === 'vn').length;
  assert.ok(local >= 2 && local <= 4, String(local));
});
