// Gom dữ liệu bản tin vào public/data/: tin từ RSS (news.json), video YouTube (videos.json),
// bảng điểm (scores.json, results-<tour>.json) và lịch giải Việt Nam (tournaments.json).
// GitHub Actions chạy script này trước mỗi lần build web. Nguồn lỗi chỉ bị bỏ qua, không làm hỏng build.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { mergeNews, parseFeed } from './parse.mjs';
import { TOURS, fetchTour, pack, summarize, unpack } from './scores.mjs';
import { fetchVideos, mergeVideos } from './videos.mjs';

const root = new URL('../../', import.meta.url);
const json = async (p) => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const get = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; golf-news-reader)' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
};

const sources = await json('scripts/news/sources.json');
const seed = await json('src/content/live/news-seed.json');
const LIVE = process.env.NEWS_LIVE_URL;
const YOUTUBE_KEY = process.env.YOUTUBE_API_KEY;

/** File đang phát hành trên web, hoặc null khi chưa có */
async function published(file) {
  if (!LIVE) return null;
  try {
    return await (await get(new URL(file, LIVE))).json();
  } catch (e) {
    console.log(`Chưa có ${file} đang phát hành (${e.message})`);
    return null;
  }
}
const getJson = async (url) => (await get(url)).json();
const publish = (file, data) => writeFile(new URL(`public/data/${file}`, root), JSON.stringify(data));

// Tin đang phát hành: giữ lại để tin golf không mất khi trôi khỏi RSS thể thao chung
let previous = seed;
if (LIVE) {
  try {
    const live = await (await get(LIVE)).json();
    if (Array.isArray(live.items) && live.items.length) previous = live;
  } catch (e) {
    console.log(`::warning::Chưa đọc được bản tin đang phát hành (${e.message}), dùng tin lưu sẵn`);
  }
}

let ok = 0;
const results = await Promise.all(
  sources.map(async (s) => {
    try {
      const xml = await (await get(s.url)).text();
      if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error('không phải RSS/Atom');
      const items = parseFeed(xml, s);
      ok++;
      console.log(`${s.name}: ${items.length} tin golf`);
      return items;
    } catch (e) {
      console.log(`::warning::Nguồn ${s.name} lỗi: ${e.message}`);
      return [];
    }
  }),
);

// Tin cũ cũng phải đúng chuyên mục golf của nguồn
const rule = new Map(sources.map((s) => [s.name, s.urlContains]));
const kept = previous.items.filter((i) => !rule.get(i.source) || i.url.includes(rule.get(i.source)));
const items = mergeNews(results.flat(), kept);
await mkdir(new URL('public/data/', root), { recursive: true });
// Mọi nguồn đều lỗi → giữ giờ cập nhật cũ để app không báo nhầm là tin mới
await publish('news.json', { generatedAt: ok ? new Date().toISOString() : previous.generatedAt, items });
await publish('tournaments.json', await json('src/content/live/tournaments.json'));
console.log(`Tin: ${items.length} tin, ${ok}/${sources.length} nguồn hoạt động`);

const oldVideos = await published('videos.json');
let videos = { generatedAt: oldVideos?.generatedAt ?? null, items: mergeVideos([], oldVideos?.items ?? []) };
if (YOUTUBE_KEY) {
  const channels = await json('scripts/news/video-channels.json');
  const got = await fetchVideos({ channels, key: YOUTUBE_KEY, get: getJson, previous: videos.items });
  if (got.ok) videos = { generatedAt: new Date().toISOString(), items: got.items };
  console.log(`Video: ${videos.items.length} video, ${got.ok}/${channels.length} kênh hoạt động`);
} else {
  console.log('::warning::Chưa có YOUTUBE_API_KEY, bỏ qua phần video (xem HUONG_DAN.md mục 6)');
}
await publish('videos.json', videos);

const oldScores = await published('scores.json');
let scoresOk = 0;
const tours = await Promise.all(
  TOURS.map(async (tour) => {
    const file = `results-${tour.key}.json`;
    const old = await published(file);
    let data = old ? unpack(old) : { calendar: [], events: [] };
    try {
      data = await fetchTour({ tour, previous: data, get: getJson });
      scoresOk++;
    } catch (e) {
      console.log(`::warning::Bảng điểm ${tour.name} lỗi: ${e.message}`);
    }
    await publish(file, pack(data));
    console.log(`${tour.name}: ${data.events.length} giải có kết quả`);
    return summarize(tour, data);
  }),
);
await publish('scores.json', { generatedAt: scoresOk ? new Date().toISOString() : (oldScores?.generatedAt ?? null), tours });
