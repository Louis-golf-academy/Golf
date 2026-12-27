import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tournamentDate, type ResultFeed, type TourName } from '../content/live';
import { openLink } from '../lib/openLink';
import { colors, radius } from '../lib/theme';
import { Chips } from './Chips';

const TOURS: { key: TourName; label: string; live: string }[] = [
  { key: 'PGA Tour', label: 'PGA Tour', live: 'https://www.pgatour.com/leaderboard' },
  { key: 'DP World Tour', label: 'DP World Tour', live: 'https://www.europeantour.com/dpworld-tour/' },
  { key: 'LPGA', label: 'LPGA', live: 'https://www.lpga.com/leaderboard' },
  { key: 'VGA', label: 'VGA', live: 'https://vga.com.vn/trang-chu' },
];
const PREVIEW_ROWS = 3;
const points = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

function Source({ name, url }: { name: string; url: string }) {
  return (
    <Pressable onPress={() => openLink(url)} accessibilityRole="link" hitSlop={8} style={st.source}>
      <Text style={st.sourceText}>Nguồn: {name}</Text>
    </Pressable>
  );
}

/** Kết quả mới nhất của từng hệ thống giải. `compact`: chỉ giải gần nhất, 3 vị trí đầu */
export function Scoreboard({ data, compact = false }: { data: ResultFeed; compact?: boolean }) {
  const [tour, setTour] = useState<TourName>('PGA Tour');
  const all = data.results.filter((r) => r.tour === tour).sort((a, b) => b.end.localeCompare(a.end));
  const results = compact ? all.slice(0, 1) : all;
  const standings = compact ? [] : data.standings.filter((s) => s.tour === tour);

  return (
    <View>
      <Chips options={TOURS} value={tour} onChange={setTour} />
      {results.map((r) => (
        <View key={r.id} style={st.card}>
          <Text style={st.event}>{r.event}</Text>
          <Text style={st.meta}>{[`Kết quả chung cuộc ${tournamentDate({ start: r.start ?? r.end, end: r.end })}`, r.venue].filter(Boolean).join(' · ')}</Text>
          {!!r.note && !compact && <Text style={st.meta}>{r.note}</Text>}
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
          <Text style={st.event}>{s.title}</Text>
          <Text style={st.meta}>Tính đến {tournamentDate({ start: s.asOf })}</Text>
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
      {results.length === 0 && <Text style={st.empty}>Chưa có kết quả cho hệ thống giải này.</Text>}
      {!compact && (
        <Pressable onPress={() => openLink(TOURS.find((t) => t.key === tour)!.live)} accessibilityRole="link" style={({ pressed }) => [st.live, pressed && { opacity: 0.85 }]}>
          <Text style={st.liveText}>Mở trang chính thức của {tour}</Text>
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
