import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { lengthFrom } from '../../sim/engine.ts';
import { courseOf, COURSES, HOLE_1, holeOf, shortName } from '../../sim/holes.ts';
import { totalsOf, vsPar, type RoundResult } from '../../sim/round.ts';
import { bestKey, teeOf, useGame } from '../../sim/SimProvider.tsx';
import { far, scoreName } from '../../sim/text.ts';
import type { Hole } from '../../sim/types.ts';
import { IMAGES } from './HoleMap';
import { Button, iqColor } from './ResultPanel';
import { dayText, parOf, Stat } from './RoundSummary';

const SHOWN = 6;
/** 3215 yd thành 3.215 yd */
const dotted = (s: string) => s.replace(/(\d)(\d{3})(?=\D)/, '$1.$2');

/** Trang chính của tab Chiến thuật: vào vòng 9 hố, chọn hố lẻ, xem lại kết quả */
export function TacticsHome({ friends, onPlay, onBag, onResult, onDropNine }: { /** Mục chơi cùng bạn bè, do màn hình ngoài đưa vào */ friends?: ReactNode; onPlay: () => void; onBag: () => void; onResult: (id: string) => void; onDropNine: () => void }) {
  const api = useGame();
  const { unit, tee, bag, going, history } = api;
  const [all, setAll] = useState(false);
  const rounds = Object.values(history).sort((a, b) => b.date.localeCompare(a.date));
  const course = COURSES.find((c) => c.id === api.course)!;
  const nine = course.holes;
  const par = nine.reduce((n, h) => n + h.par, 0);
  const nines = rounds.filter((r) => r.holes.length > 1 && courseOf(r.holes[0].hole) === course).map((r) => totalsOf(r.holes, parOf));
  const iq = rounds.length ? totalsOf(rounds.flatMap((r) => r.holes), parOf).iq : null;
  const best = nines.reduce<number | null>((a, t) => (a === null || t.strokes < a ? t.strokes : a), null);
  const on = bag.filter((c) => c.on);
  const length = (tees: number) => nine.reduce((n, h) => n + lengthFrom(h, teeOf(h, tees).at), 0);
  const soFar = going ? totalsOf(going.results, parOf) : null;

  return (
    <ScrollView contentContainerStyle={st.page}>
      <View style={st.card}>
        <Text style={st.title}>Sân Long Biên</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {COURSES.map((c) => (
            <Pressable key={c.id} onPress={() => api.patch({ course: c.id })} style={[st.tee, c === course && st.teeOn]} accessibilityRole="radio" accessibilityState={{ checked: c === course }}>
              <Text style={st.strong}>{c.name}</Text>
              <Text style={st.small}>Par {c.holes.reduce((n, h) => n + h.par, 0)}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={st.muted}>{course.name} có 9 hố, par {par}. Chọn gậy, hướng ngắm rồi canh thanh lực; mỗi cú đều được chấm quyết định đúng đến đâu.</Text>
        <View style={{ flexDirection: 'row', marginTop: 4 }}>
          <Stat n={String(nines.length)} label={`Vòng ${course.inline}`} />
          <Stat n={best === null ? '–' : `${best} (${vsPar(best - par)})`} label="Vòng tốt nhất" />
          <Stat n={iq === null ? '–' : String(iq)} label={iq === null ? 'Strategy IQ' : `IQ trung bình ${rounds.reduce((n, r) => n + r.holes.length, 0)} hố`} />
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [st.play, pressed && { opacity: 0.85 }]}
        onPress={() => {
          api.openNine();
          onPlay();
        }}
        accessibilityRole="button"
      >
        <Text style={st.playTitle}>{going ? `Chơi tiếp vòng 9 hố, hố ${shortName(holeOf(going.round.hole))}` : `Chơi 9 hố ${course.inline}`}</Text>
        <Text style={st.playText}>
          {going
            ? soFar && going.results.length
              ? `Đã xong ${going.results.length} hố, ${soFar.strokes} gậy (${vsPar(soFar.strokes - soFar.par)}). Tee ${teeOf(nine[0], going.tee).label.toLowerCase()}`
              : `Tee ${teeOf(nine[0], going.tee).label.toLowerCase()}, chưa xong hố đầu`
            : `Từ hố ${shortName(nine[0])} tới ${shortName(nine[8])}, tee ${teeOf(nine[0], tee).label.toLowerCase()}, ${dotted(far(length(tee), unit))}. Nghỉ giữa chừng được`}
        </Text>
      </Pressable>
      {going && (
        <Pressable onPress={onDropNine} style={st.drop} accessibilityRole="button">
          <Text style={st.dropText}>Bỏ vòng đang chơi</Text>
        </Pressable>
      )}

      {friends}

      <View style={st.card}>
        <Text style={st.head}>Chọn tee</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {nine[0].tees.map((t, i) => (
            <Pressable key={t.label} onPress={() => api.patch({ tee: i })} style={[st.tee, i === tee && st.teeOn]} accessibilityRole="radio" accessibilityState={{ checked: i === tee }}>
              <View style={[st.teeDot, { backgroundColor: t.color }]} />
              <Text style={st.strong}>{t.label}</Text>
              <Text style={st.small}>{dotted(far(length(i), unit))}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={st.muted}>
          {on.length} gậy, mức {api.levelLabel}. {on[0]?.name} bay {far(on[0]?.carry ?? 0, unit)}.
        </Text>
        <Button quiet text="Chỉnh túi gậy và trình độ" onPress={onBag} />
      </View>

      <Text style={st.section}>Kết quả</Text>
      {rounds.length === 0 && <Text style={st.muted}>Chưa có kết quả nào. Chơi xong một hố hoặc một vòng là kết quả hiện ở đây.</Text>}
      {rounds.slice(0, all ? undefined : SHOWN).map((r) => (
        <ResultRow key={r.id} round={r} onPress={() => onResult(r.id)} />
      ))}
      {rounds.length > SHOWN && (
        <Pressable onPress={() => setAll(!all)} style={st.drop} accessibilityRole="button">
          <Text style={[st.dropText, { color: colors.greenMid }]}>{all ? 'Thu gọn' : `Xem cả ${rounds.length} kết quả`}</Text>
        </Pressable>
      )}

      <Text style={st.section}>Chơi từng hố {course.inline}</Text>
      {[...nine, HOLE_1].map((h) => (
        <HoleCard
          key={h.id}
          hole={h}
          length={far(lengthFrom(h, teeOf(h, tee).at), unit)}
          best={api.best[bestKey(h.id, tee)] ?? null}
          going={api.round !== null && api.mode === 'single' && api.round.hole === h.id && api.round.tee === tee && !api.round.done && api.round.shots.length > 0}
          onPress={() => {
            api.openHole(h.id);
            onPlay();
          }}
        />
      ))}
      <Text style={st.muted}>Bản đồ dựng theo sơ đồ sân Long Biên. Khoảng cách từ tee vàng đúng theo sân; ba tee còn lại, độ dốc green và mặt sân phẳng là ước lượng.</Text>
    </ScrollView>
  );
}

function ResultRow({ round, onPress }: { round: RoundResult; onPress: () => void }) {
  const t = totalsOf(round.holes, parOf);
  const nine = round.holes.length > 1;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.card, st.result, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <Text style={st.strong}>{nine ? `9 hố ${courseOf(round.holes[0].hole).inline} Long Biên` : holeOf(round.holes[0].hole).name}</Text>
        <Text style={st.muted}>{dayText(round.date)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={st.strong}>{nine ? `${t.strokes} gậy (${vsPar(t.strokes - t.par)})` : `${t.strokes} gậy, ${scoreName(t.strokes, t.par)}`}</Text>
        <Text style={[st.small, { color: iqColor(t.iq), fontWeight: '700' }]}>IQ {t.iq}</Text>
      </View>
    </Pressable>
  );
}

function HoleCard({ hole, length, best, going, onPress }: { hole: Hole; length: string; best: number | null; going: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.card, st.hole, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <Image source={IMAGES[hole.id].mini} style={st.mini} resizeMode="cover" />
      <View style={{ flex: 1, gap: 3, paddingVertical: 12 }}>
        <Text style={st.holeName}>{hole.name}</Text>
        <Text style={st.strong}>
          Par {hole.par}, {length}
          {hole.index ? `, index ${hole.index}` : ''}
        </Text>
        <Text style={st.muted}>{hole.about}</Text>
        {(going || best !== null) && <Text style={st.best}>{going ? 'Đang chơi dở' : `Tốt nhất ${best} gậy (${vsPar(best! - hole.par)})`}</Text>}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, gap: 12, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 24, fontWeight: '800', color: colors.green },
  head: { fontSize: 17, fontWeight: '800', color: colors.green },
  section: { fontSize: 19, fontWeight: '800', color: colors.green, marginTop: 10 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  small: { fontSize: 13, color: colors.muted },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  play: { backgroundColor: colors.green, borderRadius: radius, padding: 18, gap: 3 },
  playTitle: { color: '#fff', fontSize: 19, fontWeight: '800' },
  playText: { color: '#D7EBDD', fontSize: 14, lineHeight: 20 },
  drop: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  dropText: { fontSize: 14, fontWeight: '700', color: '#B3261E' },
  tee: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  teeOn: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  teeDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: '#9AA59E' },
  result: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  hole: { flexDirection: 'row', padding: 0, overflow: 'hidden', gap: 14, paddingRight: 14 },
  mini: { width: 84, height: '100%', minHeight: 128 },
  holeName: { fontSize: 17, fontWeight: '800', color: colors.green },
  best: { fontSize: 14, fontWeight: '700', color: colors.greenMid },
});
