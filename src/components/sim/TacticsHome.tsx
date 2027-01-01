import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import { lengthFrom } from '../../sim/engine.ts';
import { courseOf, COURSES, HOLE_1, holeOf, shortName } from '../../sim/holes.ts';
import { totalsOf, vsPar, type RoundResult } from '../../sim/round.ts';
import { bestKey, teeOf, useGame } from '../../sim/SimProvider.tsx';
import { far, scoreName } from '../../sim/text.ts';
import type { Hole } from '../../sim/types.ts';
import { openPaywall, usePremium } from '../../lib/premium';
import { LockTag } from '../Locked';
import { IMAGES } from './HoleMap';
import { Button, iqColor } from './ResultPanel';
import { dayText, parOf, Stat } from './RoundSummary';
import { lang, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const SHOWN = 6;
/** 3215 yd thành 3.215 yd */
const dotted = (s: string) => s.replace(/(\d)(\d{3})(?=\D)/, lang() === 'vi' ? '$1.$2' : '$1,$2');

/** Trang chính của tab Chiến thuật: vào vòng 9 hố, chọn hố lẻ, xem lại kết quả */
export function TacticsHome({ friends, onPlay, onBag, onResult, onDropNine }: { /** Mục chơi cùng bạn bè, do màn hình ngoài đưa vào */ friends?: ReactNode; onPlay: () => void; onBag: () => void; onResult: (id: string) => void; onDropNine: () => void }) {
  useLang();
  const api = useGame();
  const { unit, tee, bag, going, history } = api;
  const [all, setAll] = useState(false);
  const { locked, holeLocked } = usePremium();
  const nineLocked = locked && !going;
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
        <Text style={st.title}>{tr('Sân Long Biên')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {COURSES.map((c) => (
            <Pressable key={c.id} onPress={() => api.patch({ course: c.id })} style={[st.tee, c === course && st.teeOn]} accessibilityRole="radio" accessibilityState={{ checked: c === course }}>
              <Text style={st.strong}>{c.name}</Text>
              <Text style={st.small}>Par {c.holes.reduce((n, h) => n + h.par, 0)}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={st.muted}>{tr('{0} có 9 hố, par {1}. Chọn gậy, hướng ngắm rồi canh thanh lực; mỗi cú đều được chấm quyết định đúng đến đâu.', course.name, par)}</Text>
        <View style={{ flexDirection: 'row', marginTop: 4 }}>
          <Stat n={String(nines.length)} label={tr('Vòng đã chơi')} />
          <Stat n={best === null ? '–' : `${best} (${vsPar(best - par)})`} label={tr('Vòng tốt nhất')} />
          <Stat n={iq === null ? '–' : String(iq)} label={iq === null ? 'Strategy IQ' : tr('IQ trung bình {0} hố', rounds.reduce((n, r) => n + r.holes.length, 0))} />
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [st.play, pressed && { opacity: 0.85 }]}
        onPress={() => {
          if (nineLocked) return openPaywall({ kind: 'course', goal: tr('Vòng 9 hố {0}, par {1}', course.inline, par) });
          api.openNine();
          onPlay();
        }}
        accessibilityRole="button"
      >
        {nineLocked && <View style={{ flexDirection: 'row', marginBottom: 4 }}><LockTag /></View>}
        <Text style={st.playTitle}>{going ? tr('Chơi tiếp vòng 9 hố, hố {0}', shortName(holeOf(going.round.hole))) : tr('Chơi 9 hố {0}', course.inline)}</Text>
        <Text style={st.playText}>
          {going
            ? soFar && going.results.length
              ? tr('Đã xong {0} hố, {1} gậy ({2}). Tee {3}', going.results.length, soFar.strokes, vsPar(soFar.strokes - soFar.par), teeOf(nine[0], going.tee).label.toLowerCase())
              : tr('Tee {0}, chưa xong hố đầu', teeOf(nine[0], going.tee).label.toLowerCase())
            : tr('Từ hố {0} tới {1}, tee {2}, {3}. Nghỉ giữa chừng được', shortName(nine[0]), shortName(nine[8]), teeOf(nine[0], tee).label.toLowerCase(), dotted(far(length(tee), unit)))}
        </Text>
      </Pressable>
      {going && (
        <Pressable onPress={onDropNine} style={st.drop} accessibilityRole="button">
          <Text style={st.dropText}>{tr('Bỏ vòng đang chơi')}</Text>
        </Pressable>
      )}

      {friends}

      <View style={st.card}>
        <Text style={st.head}>{tr('Chọn tee')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {nine[0].tees.map((t, i) => (
            <Pressable key={t.label} onPress={() => api.patch({ tee: i })} style={[st.tee, i === tee && st.teeOn]} accessibilityRole="radio" accessibilityState={{ checked: i === tee }}>
              <View style={[st.teeDot, { backgroundColor: t.color }]} />
              <Text style={st.strong}>{t.label}</Text>
              <Text style={st.small}>{dotted(far(length(i), unit))}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={st.muted}>{tr('{0} gậy, mức {1}. {2} bay {3}.', on.length, api.levelLabel, tr(on[0]?.name ?? ''), far(on[0]?.carry ?? 0, unit))}</Text>
        <Button quiet text={tr('Chỉnh túi gậy và trình độ')} onPress={onBag} />
      </View>

      <Text style={st.section}>{tr('Kết quả')}</Text>
      {rounds.length === 0 && <Text style={st.muted}>{tr('Chưa có kết quả nào. Chơi xong một hố hoặc một vòng là kết quả hiện ở đây.')}</Text>}
      {rounds.slice(0, all ? undefined : SHOWN).map((r) => (
        <ResultRow key={r.id} round={r} onPress={() => onResult(r.id)} />
      ))}
      {rounds.length > SHOWN && (
        <Pressable onPress={() => setAll(!all)} style={st.drop} accessibilityRole="button">
          <Text style={[st.dropText, { color: colors.greenMid }]}>{all ? tr('Thu gọn') : tr('Xem cả {0} kết quả', rounds.length)}</Text>
        </Pressable>
      )}

      <Text style={st.section}>{tr('Chơi từng hố {0}', course.inline)}</Text>
      {locked && <Text style={st.muted}>{tr('Ba hố đầu của đường A mở để bạn chơi thử.')}</Text>}
      {[...nine, HOLE_1].map((h) => (
        <HoleCard
          key={h.id}
          locked={holeLocked(h.id)}
          hole={h}
          length={far(lengthFrom(h, teeOf(h, tee).at), unit)}
          best={api.best[bestKey(h.id, tee)] ?? null}
          going={api.round !== null && api.mode === 'single' && api.round.hole === h.id && api.round.tee === tee && !api.round.done && api.round.shots.length > 0}
          onPress={() => {
            if (holeLocked(h.id)) return openPaywall({ kind: 'course', title: h.name, goal: h.about });
            api.openHole(h.id);
            onPlay();
          }}
        />
      ))}
      <Text style={st.muted}>{tr('Bản đồ dựng theo sơ đồ sân Long Biên. Khoảng cách từ tee vàng đúng theo sân; ba tee còn lại, độ dốc green và mặt sân phẳng là ước lượng.')}</Text>
    </ScrollView>
  );
}

function ResultRow({ round, onPress }: { round: RoundResult; onPress: () => void }) {
  useLang();
  const t = totalsOf(round.holes, parOf);
  const nine = round.holes.length > 1;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.card, st.result, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <Text style={st.strong}>{nine ? tr('9 hố {0} Long Biên', courseOf(round.holes[0].hole).inline) : holeOf(round.holes[0].hole).name}</Text>
        <Text style={st.muted}>{dayText(round.date)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={st.strong}>{nine ? tr('{0} gậy ({1})', t.strokes, vsPar(t.strokes - t.par)) : tr('{0} gậy, {1}', t.strokes, scoreName(t.strokes, t.par))}</Text>
        <Text style={[st.small, { color: iqColor(t.iq), fontWeight: '700' }]}>IQ {t.iq}</Text>
      </View>
    </Pressable>
  );
}

function HoleCard({ hole, length, best, going, locked, onPress }: { hole: Hole; locked: boolean; length: string; best: number | null; going: boolean; onPress: () => void }) {
  useLang();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.card, st.hole, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <Image source={IMAGES[hole.id].mini} style={st.mini} resizeMode="cover" />
      <View style={{ flex: 1, gap: 3, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[st.holeName, { flex: 1 }]}>{hole.name}</Text>
          {locked && <LockTag />}
        </View>
        <Text style={st.strong}>
          Par {hole.par}, {length}
          {hole.index ? `, index ${hole.index}` : ''}
        </Text>
        <Text style={st.muted}>{hole.about}</Text>
        {(going || best !== null) && <Text style={st.best}>{going ? tr('Đang chơi dở') : tr('Tốt nhất {0} gậy ({1})', best, vsPar(best! - hole.par))}</Text>}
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
