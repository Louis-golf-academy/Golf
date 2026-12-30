import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chips } from '../components/Chips';
import { Leaderboard } from '../components/Leaderboard';
import { eventDates, parText, seasonsOf, seasonStats, type TourKey } from '../lib/golfStats';
import { plain } from '../lib/text';
import { colors, radius } from '../lib/theme';
import { useResults } from '../lib/useResults';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const TOURS: { key: TourKey; label: string }[] = [
  { key: 'pga', label: 'PGA Tour' },
  { key: 'eur', label: 'DP World Tour' },
  { key: 'lpga', label: 'LPGA' },
];
const VIEWS = [
  { key: 'events' as const, get label() { return tr('Kết quả từng giải'); } },
  { key: 'players' as const, get label() { return tr('Thành tích golfer'); } },
];
const PAGE = 50;

export default function Scores() {
  useLang();
  const params = useLocalSearchParams<{ tour?: string }>();
  const [tour, setTour] = useState<TourKey>(TOURS.find((t) => t.key === params.tour)?.key ?? 'pga');
  const [view, setView] = useState<'events' | 'players'>('events');
  const [year, setYear] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const { data, failed, retry } = useResults(tour);

  const seasons = useMemo(() => (data ? seasonsOf(data.events.filter((e) => e.rows.length)) : []), [data]);
  const season = year && seasons.includes(year) ? year : seasons[0];
  const events = useMemo(() => (data?.events ?? []).filter((e) => e.season === season && e.rows.length), [data, season]);
  const players = useMemo(() => {
    const nq = plain(q);
    return seasonStats(data?.events ?? [], season).filter((p) => !nq || plain(p.name).includes(nq));
  }, [data, season, q]);
  const opened = open ?? events[0]?.id;

  return (
    <ScrollView contentContainerStyle={st.page} keyboardShouldPersistTaps="handled">
      <Chips
        options={TOURS}
        value={tour}
        onChange={(t) => {
          setTour(t);
          setOpen(null);
          setYear(null);
          setShown(PAGE);
        }}
      />
      <Chips options={VIEWS} value={view} onChange={setView} />
      {seasons.length > 1 && (
        <Chips
          options={seasons.map((y) => ({ key: String(y), label: tr('Mùa {0}', y) }))}
          value={String(season)}
          onChange={(y) => {
            setYear(Number(y));
            setOpen(null);
          }}
        />
      )}

      {!data && !failed && <ActivityIndicator color={colors.green} style={{ padding: 32 }} />}
      {failed && (
        <View style={st.center}>
          <Text style={st.lead}>{tr('Chưa tải được bảng điểm.')}</Text>
          <Pressable onPress={retry} style={st.button} accessibilityRole="button">
            <Text style={st.buttonText}>{tr('Thử lại')}</Text>
          </Pressable>
        </View>
      )}
      {data && events.length === 0 && <Text style={[st.lead, { padding: 24, textAlign: 'center' }]}>{tr('Chưa có kết quả của tour này.')}</Text>}

      {view === 'events' &&
        events.map((e) =>
          e.id === opened ? (
            <Leaderboard key={e.id} event={e} tour={tour} />
          ) : (
            <Pressable key={e.id} onPress={() => setOpen(e.id)} style={({ pressed }) => [st.event, pressed && { opacity: 0.85 }]} accessibilityRole="button">
              <Text style={st.name}>{e.name}</Text>
              <Text style={st.meta}>
                {eventDates(e)}
                {e.state === 'post' ? tr(' · Vô địch: {0} ({1})', e.rows[0].name, parText(e.rows[0].score)) : tr(' · Đang diễn ra')}
              </Text>
            </Pressable>
          ),
        )}

      {view === 'players' && events.length > 0 && (
        <>
          <Text style={st.lead}>{tr('Tính từ kết quả {0} giải đã xong của mùa {1}, xếp theo số lần vô địch rồi số lần vào Top 10. Đây không phải bảng điểm FedExCup hay Race to Dubai.', events.filter((e) => e.state === 'post').length, season)}</Text>
          <TextInput style={st.search} value={q} onChangeText={setQ} placeholder={tr('Tìm golfer…')} placeholderTextColor={colors.muted} accessibilityLabel={tr('Tìm golfer')} />
          <View style={st.table}>
            <View style={st.row}>
              <Text style={[st.player, st.th]}>Golfer</Text>
              {[tr('Giải'), tr('Vô địch'), 'Top 10'].map((h) => (
                <Text key={h} style={[st.num, st.th]}>
                  {h}
                </Text>
              ))}
            </View>
            {players.slice(0, shown).map((p) => (
              <Pressable
                key={p.id}
                onPress={() => router.push({ pathname: '/golfer', params: { tour, id: p.id, season: String(season) } })}
                style={({ pressed }) => [st.row, st.line, pressed && { backgroundColor: colors.greenSoft }]}
                accessibilityRole="button"
              >
                <View style={st.player}>
                  <Text style={st.playerName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={st.meta}>{p.country}</Text>
                </View>
                <Text style={st.num}>{p.events}</Text>
                <Text style={[st.num, p.wins > 0 && { color: colors.greenMid, fontWeight: '800' }]}>{p.wins}</Text>
                <Text style={st.num}>{p.top10}</Text>
              </Pressable>
            ))}
            {players.length === 0 && <Text style={[st.lead, { padding: 14 }]}>{tr('Không tìm thấy golfer phù hợp.')}</Text>}
          </View>
          {players.length > shown && (
            <Pressable onPress={() => setShown((n) => n + PAGE)} style={st.button} accessibilityRole="button">
              <Text style={st.buttonText}>{tr('Xem thêm')}</Text>
            </Pressable>
          )}
        </>
      )}
      {data && events.length > 0 && <Text style={[st.meta, { marginTop: 12 }]}>{tr('Nguồn dữ liệu: ESPN. T là đồng hạng, dấu gạch ngang là bị cắt loại hoặc bỏ cuộc.')}</Text>}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingTop: 6, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  center: { alignItems: 'center', gap: 12, padding: 24 },
  lead: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  button: { alignSelf: 'center', backgroundColor: colors.green, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12, marginTop: 12 },
  buttonText: { color: '#fff', fontWeight: '700' },
  event: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4, marginBottom: 10 },
  name: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 12, lineHeight: 17, color: colors.muted },
  search: { marginVertical: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.ink },
  table: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 14, paddingVertical: 6 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  th: { fontSize: 12, fontWeight: '700', color: colors.muted },
  player: { flex: 1, paddingRight: 6 },
  playerName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  num: { width: 54, textAlign: 'right', fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
});
