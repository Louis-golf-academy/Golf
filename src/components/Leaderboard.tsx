import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { eventDates, parText, posText, type GolfEvent, type TourKey } from '../lib/golfStats';
import { colors, radius } from '../lib/theme';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Bảng điểm một giải. `limit` cho bản rút gọn trên trang chủ */
export function Leaderboard({ event, tour, limit }: { event: GolfEvent; tour: TourKey; limit?: number }) {
  useLang();
  const rows = event.rows.slice(0, limit);
  const rounds = limit ? 0 : Math.max(0, ...event.rows.map((r) => r.rounds.length));
  return (
    <View style={st.card}>
      <View style={st.head}>
        <View style={{ flex: 1 }}>
          <Text style={st.name}>{event.name}</Text>
          <Text style={st.meta}>{eventDates(event)}</Text>
        </View>
        <Text style={[st.badge, event.state === 'in' && { backgroundColor: '#C0392B' }]}>{event.state === 'in' ? tr('Đang diễn ra') : tr('Kết quả')}</Text>
      </View>
      {rounds > 0 && (
        <View style={st.row}>
          <Text style={[st.pos, st.th]}>{tr('Hạng')}</Text>
          <Text style={[st.player, st.th]}>Golfer</Text>
          {Array.from({ length: rounds }, (_, i) => (
            <Text key={i} style={[st.round, st.th]}>
              {tr('V{0}', i + 1)}
            </Text>
          ))}
          <Text style={[st.score, st.th]}>{tr('Điểm')}</Text>
        </View>
      )}
      {rows.map((r) => (
        <Pressable
          key={r.id}
          disabled={r.team}
          onPress={() => router.push({ pathname: '/golfer', params: { tour, id: r.id, season: String(event.season) } })}
          accessibilityRole="button"
          accessibilityLabel={tr('{0}, hạng {1}, {2}', r.name, posText(r), parText(r.score))}
          style={({ pressed }) => [st.row, pressed && { backgroundColor: colors.greenSoft }]}
        >
          <Text style={st.pos}>{posText(r)}</Text>
          <View style={st.player}>
            <Text style={st.playerName} numberOfLines={1}>
              {r.name}
            </Text>
            {!!r.country && !rounds && (
              <Text style={st.meta} numberOfLines={1}>
                {r.country}
              </Text>
            )}
          </View>
          {Array.from({ length: rounds }, (_, i) => (
            <Text key={i} style={st.round}>
              {r.rounds[i] ?? ''}
            </Text>
          ))}
          <Text style={[st.score, r.score < 0 && { color: '#C0392B' }]}>{parText(r.score)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const nums = { fontVariant: ['tabular-nums' as const] };
const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  badge: { fontSize: 11, fontWeight: '700', color: '#fff', backgroundColor: colors.greenMid, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 14, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
  th: { fontSize: 12, fontWeight: '700', color: colors.muted },
  pos: { width: 42, fontSize: 14, fontWeight: '700', color: colors.green, ...nums },
  player: { flex: 1, paddingRight: 6 },
  playerName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  round: { width: 28, textAlign: 'right', fontSize: 13, color: colors.muted, ...nums },
  score: { width: 44, textAlign: 'right', fontSize: 15, fontWeight: '800', color: colors.ink, ...nums },
});
