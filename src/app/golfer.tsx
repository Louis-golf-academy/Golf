import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { eventDates, parText, playerResults, posText, seasonStats, type TourKey } from '../lib/golfStats';
import { colors, radius } from '../lib/theme';
import { useResults } from '../lib/useResults';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const TOURS: TourKey[] = ['pga', 'eur', 'lpga'];

/** Kết quả của một golfer trong một mùa giải */
export default function Golfer() {
  useLang();
  const params = useLocalSearchParams<{ tour: string; id: string; season: string }>();
  const { data, failed } = useResults(TOURS.find((t) => t === params.tour) ?? null);
  const season = Number(params.season);
  const results = useMemo(() => playerResults(data?.events ?? [], params.id, season), [data, params.id, season]);
  const stats = useMemo(() => seasonStats(data?.events ?? [], season).find((p) => p.id === params.id), [data, params.id, season]);
  const player = results[0]?.row;

  if (!player)
    return (
      <View style={st.center}>{data || failed ? <Text style={st.meta}>{failed ? tr('Chưa tải được kết quả.') : tr('Không có kết quả của golfer này.')}</Text> : <ActivityIndicator color={colors.green} />}</View>
    );

  return (
    <ScrollView contentContainerStyle={st.page}>
      <Stack.Screen options={{ title: player.name }} />
      <View style={st.summary}>
        <Text style={st.name}>{player.name}</Text>
        <Text style={st.meta}>{[player.country, tr('Mùa {0}', season)].filter(Boolean).join(' · ')}</Text>
        {stats && (
          <View style={st.stats}>
            <Stat n={stats.events} label={tr('Giải')} />
            <Stat n={stats.wins} label={tr('Vô địch')} />
            <Stat n={stats.top10} label="Top 10" />
            <Stat n={stats.cuts} label={tr('Đấu đủ vòng')} />
          </View>
        )}
      </View>
      {results.map(({ event, row }) => (
        <View key={event.id} style={st.card}>
          <Text style={[st.pos, row.pos === 1 && { color: '#8A6410' }]}>{posText(row)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={st.event}>{event.name}</Text>
            <Text style={st.meta}>
              {eventDates(event)}
              {event.state === 'in' ? tr(' · Đang diễn ra') : ''}
            </Text>
            <Text style={st.meta}>{tr('Các vòng: {0}', row.rounds.join(' – '))}</Text>
          </View>
          <Text style={[st.score, row.score < 0 && { color: '#C0392B' }]}>{parText(row.score)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.big}>{n}</Text>
      <Text style={st.meta}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  summary: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 4, marginBottom: 14 },
  name: { fontSize: 22, fontWeight: '800', color: colors.green },
  stats: { flexDirection: 'row', gap: 8, marginTop: 10 },
  big: { fontSize: 22, fontWeight: '800', color: colors.green },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 8 },
  pos: { width: 40, fontSize: 16, fontWeight: '800', color: colors.green, fontVariant: ['tabular-nums'] },
  event: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, lineHeight: 18, color: colors.muted },
  score: { fontSize: 16, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
});
