import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { LEVELS } from '../../sim/config.ts';
import { courseOf, holeOf, shortName } from '../../sim/holes.ts';
import { PART_LABEL, PART_LESSON, totalsOf, vsPar, type HoleResult, type RoundResult } from '../../sim/round.ts';
import { teeOf } from '../../sim/SimProvider.tsx';
import { scoreName } from '../../sim/text.ts';
import type { Hole } from '../../sim/types.ts';
import { Button, iqColor } from './ResultPanel';
import { dateOf, decimal, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export const parOf = (id: string) => holeOf(id).par;
export const dayText = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${dateOf(d)}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};
const over = (d: number) => (d === 0 ? tr('đúng par') : d > 0 ? tr('hơn par {0} gậy', d) : tr('dưới par {0} gậy', -d));
const short = (id: string) => shortName(holeOf(id));

/** Ô số gậy theo lối scorecard: vòng tròn là dưới par, ô vuông là trên par */
function Score({ n, par }: { n: number | undefined; par: number }) {
  if (n === undefined) return <Text style={st.dash}>–</Text>;
  const d = n - par;
  return (
    <View style={[st.mark, d < 0 && { borderColor: '#B3261E', borderRadius: 13 }, d > 0 && { borderColor: '#5A6FA8' }, d > 1 && { backgroundColor: '#E3E8F5' }]}>
      <Text style={st.score}>{n}</Text>
    </View>
  );
}

/** Dải điểm 9 hố, hiện giữa các hố */
export function RoundStrip({ holes, results }: { holes: Hole[]; results: HoleResult[] }) {
  useLang();
  const t = totalsOf(results, parOf);
  return (
    <View style={st.strip}>
      <View style={st.row}>
        {holes.map((h, i) => (
          <View key={h.id} style={st.cell}>
            <Text style={st.small}>{short(h.id)}</Text>
            <Score n={results[i]?.strokes} par={h.par} />
          </View>
        ))}
      </View>
      {results.length > 0 && (
        <Text style={st.text}>{tr('Sau {0} hố: {1} gậy, {2}. Strategy IQ {3}.', results.length, t.strokes, over(t.strokes - t.par), t.iq)}</Text>
      )}
    </View>
  );
}

/** Bảng kết quả một vòng hoặc một hố lẻ đã chơi */
export function RoundSummary({ round, onLesson }: { round: RoundResult; onLesson: (lesson: number) => void }) {
  useLang();
  const { holes } = round;
  const t = totalsOf(holes, parOf);
  const nine = holes.length > 1;
  const first = holeOf(holes[0].hole);
  const rows: [string, (h: HoleResult) => string, string][] = [
    ['Par', (h) => String(parOf(h.hole)), String(t.par)],
    [tr('Gậy'), () => '', String(t.strokes)],
    ['Putt', (h) => String(h.putts), String(t.putts)],
    [tr('Phạt'), (h) => (h.penalties ? String(h.penalties) : ''), String(t.penalties)],
    ['IQ', (h) => String(totalsOf([h], parOf).iq), String(t.iq)],
  ];
  return (
    <ScrollView contentContainerStyle={st.page}>
      <View style={st.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={st.big}>
              {t.strokes} <Text style={st.vs}>({vsPar(t.strokes - t.par)})</Text>
            </Text>
            <Text style={st.muted}>
              {nine ? tr('9 hố {0} Long Biên, {1}', courseOf(first.id).inline, over(t.strokes - t.par)) : `${first.name}, ${scoreName(t.strokes, t.par)}`}
            </Text>
            <Text style={st.muted}>{tr('{0}. Tee {1}, mức {2}', dayText(round.date), teeOf(first, round.tee).label.toLowerCase(), LEVELS[round.level].label)}</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={[st.iq, { color: iqColor(t.iq) }]}>{t.iq}</Text>
            <Text style={st.muted}>Strategy IQ</Text>
          </View>
        </View>
      </View>

      {nine && (
        <View style={[st.card, { paddingHorizontal: 8 }]}>
          <View style={st.row}>
            <Text style={st.label}>{tr('Hố')}</Text>
            {holes.map((h) => (
              <Text key={h.hole} style={[st.num, st.strong]}>{short(h.hole)}</Text>
            ))}
            <Text style={[st.sum, st.strong]}>{tr('Tổng')}</Text>
          </View>
          {rows.map(([label, value, total]) => (
            <View key={label} style={[st.row, st.line]}>
              <Text style={st.label}>{label}</Text>
              {holes.map((h) =>
                label === tr('Gậy') ? (
                  <View key={h.hole} style={st.cell}>
                    <Score n={h.strokes} par={parOf(h.hole)} />
                  </View>
                ) : (
                  <Text key={h.hole} style={st.num}>{value(h)}</Text>
                ),
              )}
              <Text style={[st.sum, st.strong]}>{total}</Text>
            </View>
          ))}
          <Text style={[st.muted, { paddingHorizontal: 6 }]}>{tr('Vòng tròn đỏ là dưới par, ô vuông xanh là trên par.')}</Text>
        </View>
      )}

      <View style={st.card}>
        <View style={{ flexDirection: 'row' }}>
          <Stat n={t.fairwayHoles ? `${t.fairways}/${t.fairwayHoles}` : '–'} label={tr('Trúng fairway')} />
          <Stat n={`${t.gir}/${holes.length}`} label={tr('Lên green đúng chuẩn')} />
          <Stat n={decimal((t.putts / holes.length).toFixed(1))} label={tr('Putt mỗi hố')} />
        </View>
      </View>

      <View style={st.card}>
        <Text style={st.head}>{tr('Quyết định theo từng phần')}</Text>
        {t.parts.map((p) => (
          <View key={p.part} style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={st.text}>
                {PART_LABEL[p.part]} <Text style={st.muted}>{tr('({0} cú)', p.shots)}</Text>
              </Text>
              <Text style={[st.strong, { color: iqColor(p.iq) }]}>{p.iq}</Text>
            </View>
            <View style={st.bar}>
              <View style={{ height: 8, borderRadius: 4, width: `${p.iq}%`, backgroundColor: iqColor(p.iq) }} />
            </View>
          </View>
        ))}
        {t.strong && <Text style={st.text}>{tr('Điểm mạnh: {0}.', PART_LABEL[t.strong].toLowerCase())}</Text>}
        {t.weak ? (
          <>
            <Text style={st.text}>{tr('Cần cải thiện: {0}. Các quyết định ở phần này làm mất khoảng {1} gậy so với lựa chọn tốt nhất.', PART_LABEL[t.weak].toLowerCase(), decimal(t.parts.find((p) => p.part === t.weak)!.loss.toFixed(1)))}</Text>
            <Button quiet text={tr('Ôn buổi {0}: {1}', PART_LESSON[t.weak].id, PART_LESSON[t.weak].name)} onPress={() => onLesson(PART_LESSON[t.weak!].id)} />
          </>
        ) : (
          <Text style={st.text}>{tr('Không phần nào mất nhiều gậy vì quyết định sai.')}</Text>
        )}
      </View>
      <Text style={st.muted}>{tr('Điểm và Strategy IQ là chỉ số trong game, không thay handicap chính thức.')}</Text>
    </ScrollView>
  );
}

export function Stat({ n, label }: { n: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
      <Text style={st.stat}>{n}</Text>
      <Text style={[st.muted, { textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.line },
  strip: { gap: 8 },
  big: { fontSize: 38, lineHeight: 46, fontWeight: '800', color: colors.green },
  vs: { fontSize: 24, color: colors.muted },
  iq: { fontSize: 34, lineHeight: 40, fontWeight: '800' },
  head: { fontSize: 17, fontWeight: '800', color: colors.green },
  text: { fontSize: 15, lineHeight: 21, color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted, fontWeight: '400' },
  strong: { fontWeight: '800', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { borderTopWidth: 1, borderTopColor: '#EEF1EE', paddingTop: 8 },
  label: { width: 38, fontSize: 13, color: colors.muted, paddingLeft: 4 },
  cell: { flex: 1, alignItems: 'center', gap: 3 },
  num: { flex: 1, textAlign: 'center', fontSize: 14, color: colors.ink },
  sum: { width: 38, textAlign: 'center', fontSize: 14 },
  small: { fontSize: 12, color: colors.muted },
  mark: { width: 26, height: 26, borderRadius: 4, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  score: { fontSize: 15, lineHeight: 19, fontWeight: '800', color: colors.ink },
  dash: { height: 26, lineHeight: 26, fontSize: 15, color: colors.muted },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E8ECE8', overflow: 'hidden' },
  stat: { fontSize: 22, fontWeight: '800', color: colors.green },
});
