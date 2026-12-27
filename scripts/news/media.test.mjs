import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as stats from '../../src/lib/golfStats.ts';
import { dropRepeats } from './parse.mjs';
import { fetchTour, pack, parseEvent, summarize, unpack } from './scores.mjs';

const now = Date.parse('2026-12-26T10:00:00Z');

test('tiêu đề gần giống bị bỏ, khác số vòng thì giữ', () => {
  const t = (...titles) => dropRepeats(titles.map((title) => ({ title }))).length;
  assert.equal(t('Scheffler wins The Masters again', 'Scheffler wins the Masters again!'), 1);
  assert.equal(t('Full highlights round 1 The Masters 2026', 'Full highlights round 2 The Masters 2026'), 2);
});

const player = (id, order, score, rounds, extra = {}) => ({
  id, order, score, type: 'athlete', athlete: { displayName: `P${id}`, flag: { alt: 'Việt Nam' } },
  linescores: rounds.map((value, i) => ({ value, displayValue: 'E', period: i + 1 })), ...extra,
});
const event = (id, date, competitors, state = 'post') => ({
  id, name: `Giải ${id}`, date, endDate: date, season: { year: 2026 }, status: { type: { state, name: 'X' } }, competitions: [{ competitors }],
});

test('thứ hạng: play-off, đồng hạng, bị loại', () => {
  const e = parseEvent(event('1', '2026-04-09T05:00Z', [
    player('b', 2, '-12', [70, 70, 70, 66]), player('a', 1, '-12', [68, 70, 70, 68]),
    player('c', 3, '-10', [70, 70, 70, 68]), player('d', 4, '-10', [70, 70, 70, 68]), player('m', 5, '+5', [75, 74]), player('x', 6, null, []),
  ]), now);
  assert.deepEqual(e.rows.map((r) => stats.posText(r)), ['1', '2', 'T3', 'T3', '–']);
  const live = parseEvent(event('2', '2026-12-25T05:00Z', [player('a', 1, '-3', [69]), player('b', 2, '-3', [69]), player('c', 3, 'E', [72])], 'in'), now);
  assert.deepEqual(live.rows.map((r) => stats.posText(r)), ['T1', 'T1', '3']);
});

test('gậy play-off không tính vào điểm và số vòng', () => {
  const lines = (...v) => v.map(([value, displayValue], i) => ({ value, displayValue, period: i + 1 }));
  const e = parseEvent(event('1', '2026-11-05T05:00Z', [
    player('a', 1, '-7', [], { linescores: lines([66, '-6'], [73, '+1'], [8, '-2']) }),
    player('b', 2, '-6', [], { linescores: lines([67, '-5'], [72, 'E'], [4, '-1']) }),
    player('c', 3, '-4', [], { linescores: lines([70, '-2'], [70, '-2'], [0, '-']) }),
  ]), now);
  assert.deepEqual(e.rows.map((r) => [stats.posText(r), r.score, r.rounds.length]), [['1', -5, 2], ['2', -5, 2], ['3', -4, 2]]);
});

test('cập nhật tour: nạp bù giải thiếu, không hỏi lại giải trống, thống kê mùa', async () => {
  const calls = [];
  const get = async (url) => {
    const dates = new URL(url).searchParams.get('dates');
    calls.push(dates);
    if (!dates)
      return {
        leagues: [{ season: { year: 2026 }, calendar: [
          { id: '1', label: 'Giải 1', startDate: '2026-04-09T05:00Z', endDate: '2026-04-12T05:00Z' },
          { id: '2', label: 'Giải 2', startDate: '2026-05-01T05:00Z', endDate: '2026-05-04T05:00Z' },
          { id: '9', label: 'Giải 9', startDate: '2027-01-14T05:00Z', endDate: '2027-01-17T05:00Z' },
        ] }],
        events: [event('3', '2026-12-10T05:00Z', [player('a', 1, '-3', [69, 69]), player('b', 2, '-1', [70, 70])])],
      };
    return dates === '20260412' ? { events: [event('1', '2026-04-09T05:00Z', [player('b', 1, '-9', [67, 68]), player('a', 2, '-5', [70, 70])])] } : { events: [] };
  };
  const tour = { key: 'pga', name: 'PGA Tour' };
  const first = await fetchTour({ tour, get, now });
  assert.deepEqual(calls, [null, '20260504', '20260412']);
  assert.deepEqual(first.events.filter((e) => e.rows.length).map((e) => e.id), ['3', '1']);

  const packed = JSON.parse(JSON.stringify(pack(first)));
  assert.deepEqual(unpack(packed), JSON.parse(JSON.stringify(first)));
  assert.deepEqual(stats.unpack(packed), unpack(packed));

  calls.length = 0;
  await fetchTour({ tour, get, now, previous: unpack(packed) });
  assert.deepEqual(calls, [null]);

  const s = summarize(tour, first, now);
  assert.equal(s.current.id, '3');
  assert.deepEqual(s.upcoming.map((c) => c.id), ['9']);

  assert.deepEqual(stats.seasonStats(first.events, 2026).map((p) => [p.id, p.events, p.wins, p.top10]), [['a', 2, 1, 2], ['b', 2, 1, 2]]);
  assert.deepEqual(stats.playerResults(first.events, 'b', 2026).map((r) => r.row.pos), [2, 1]);
});
