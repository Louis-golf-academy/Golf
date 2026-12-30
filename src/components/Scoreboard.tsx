import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tournamentDate, type ResultFeed, type TourName } from '../content/live';
import { boardResults, type ScoreFeed, type TourKey } from '../lib/golfStats';
import { openLink } from '../lib/openLink';
import { colors, radius } from '../lib/theme';
import { Chips } from './Chips';
import { localeTag, tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** `season`: tour có kết quả từng giải và thành tích golfer theo mùa */
const TOURS: { key: TourName; label: string; live: string; season?: TourKey }[] = [
  { key: 'PGA Tour', label: 'PGA Tour', live: 'https://www.pgatour.com/leaderboard', season: 'pga' },
  { key: 'DP World Tour', label: 'DP World Tour', live: 'https://www.europeantour.com/dpworld-tour/', season: 'eur' },
  { key: 'LPGA', label: 'LPGA', live: 'https://www.lpga.com/leaderboard', season: 'lpga' },
  { key: 'VGA', label: 'VGA', live: 'https://vga.com.vn/trang-chu' },
];
const PREVIEW_ROWS = 3;
const points = (n: number) => n.toLocaleString(localeTag(), { maximumFractionDigits: 2 });

function Source({ name, url }: { name: string; url: string }) {
  useLang();
  return (
    <Pressable onPress={() => openLink(url)} accessibilityRole="link" hitSlop={8} style={st.source}>
      <Text style={st.sourceText}>{tr('Nguồn: {0}', name)}</Text>
    </Pressable>
  );
}

/** Kết quả mới nhất của từng hệ thống giải. `compact`: chỉ giải gần nhất, 3 vị trí đầu */
export function Scoreboard({ data, scores, compact = false }: { data: ResultFeed; scores: ScoreFeed; compact?: boolean }) {
  useLang();
  const [chosen, setTour] = useState<TourName | null>(null);
  const board = useMemo(() => boardResults(data, scores), [data, scores]);
  // Chưa chọn thì mở tour đang có giải đấu
  const tour = chosen ?? board.find((r) => r.live)?.tour ?? 'PGA Tour';
  const { live, season } = TOURS.find((t) => t.key === tour)!;
  const all = board.filter((r) => r.tour === tour);
  const results = compact ? all.slice(0, 1) : all;
  const standings = compact ? [] : data.standings.filter((s) => s.tour === tour);

  return (
    <View>
      <Chips options={TOURS} value={tour} onChange={setTour} />
      {results.map((r) => (
        <View key={r.id} style={st.card}>
          <Text style={st.event}>{tr(r.event)}</Text>
          <Text style={st.meta}>{[`${r.live ? tr('Đang diễn ra') : tr('Kết quả chung cuộc')} ${tournamentDate({ start: r.start ?? r.end, end: r.end })}`, r.venue && tr(r.venue)].filter(Boolean).join(' · ')}</Text>
          {!!r.note && !compact && <Text style={st.meta}>{tr(r.note)}</Text>}
          <View style={st.table}>
            {(compact ? r.rows.slice(0, PREVIEW_ROWS) : r.rows).map((p) => (
              <View key={p.name} style={st.line}>
                <Text style={st.pos}>{p.pos}</Text>
                <Text style={[st.name, p.pos === '1' && { fontWeight: '800' }]}>{p.name}</Text>
                {!!p.total && <Text style={st.total}>{p.total}</Text>}
                <Text style={[st.score, p.score.startsWith('-') && { color: '#B3261E' }]}>{p.score.replace('-', '−')}</Text>
              </View>
            ))}
          </View>
          <Source name={r.source} url={r.url} />
        </View>
      ))}
      {standings.map((s) => (
        <View key={s.id} style={st.card}>
          <Text style={st.event}>{tr(s.title)}</Text>
          <Text style={st.meta}>{tr('Tính đến {0}', tournamentDate({ start: s.asOf }))}</Text>
          <View style={st.table}>
            {s.rows.map((p, i) => (
              <View key={p.name} style={st.line}>
                <Text style={st.pos}>{i + 1}</Text>
                <Text style={st.name}>{p.name}</Text>
                <Text style={st.points}>{points(p.points)}</Text>
              </View>
            ))}
          </View>
          <Source name={s.source} url={s.url} />
        </View>
      ))}
      {results.length === 0 && <Text style={st.empty}>{tr('Chưa có kết quả cho hệ thống giải này.')}</Text>}
      {!compact && season && (
        <Pressable onPress={() => router.push({ pathname: '/scores', params: { tour: season } })} accessibilityRole="link" style={({ pressed }) => [st.live, pressed && { opacity: 0.85 }]}>
          <Text style={st.liveText}>{tr('Kết quả cả mùa và thành tích golfer')}</Text>
        </Pressable>
      )}
      {!compact && (
        <Pressable onPress={() => openLink(live)} accessibilityRole="link" style={({ pressed }) => [st.live, pressed && { opacity: 0.85 }]}>
          <Text style={st.liveText}>{tr('Mở trang chính thức của {0}', tour)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  event: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 2 },
  table: { marginTop: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  pos: { width: 30, fontSize: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  name: { flex: 1, fontSize: 15, color: colors.ink },
  total: { width: 36, textAlign: 'right', fontSize: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  score: { width: 40, textAlign: 'right', fontSize: 15, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  points: { textAlign: 'right', fontSize: 15, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  source: { alignSelf: 'flex-start', marginTop: 8 },
  sourceText: { fontSize: 13, fontWeight: '600', color: colors.greenMid },
  live: { borderRadius: 999, backgroundColor: colors.greenSoft, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  liveText: { color: colors.green, fontWeight: '700', fontSize: 14 },
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
});
