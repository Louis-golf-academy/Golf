import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../../lib/theme';
import type { Relief } from '../../sim/engine.ts';
import { dist, strikeOf } from '../../sim/engine.ts';
import { explain, far, near, outcomeTitle, scoreName, SURFACE_LABEL } from '../../sim/text.ts';
import type { Hole, Shot, Unit } from '../../sim/types.ts';
import { PowerBar } from './HoldButton';
import type { Played } from '../../sim/SimProvider.tsx';
import { decimal, tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export const iqColor = (iq: number) => (iq >= 70 ? colors.greenMid : iq >= 45 ? '#9A6206' : '#B3261E');
const STRIKE = { get soft() { return tr('Đánh nhẹ'); }, get good() { return tr('Chuẩn'); }, get over() { return tr('Quá lực'); } };
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function Button({ text, onPress, quiet = false }: { text: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.btn, quiet && st.quiet, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <Text style={[st.btnText, quiet && { color: colors.green }]}>{text}</Text>
    </Pressable>
  );
}

/** Giải thích cú vừa đánh: bóng đi thế nào, và quyết định tốt đến đâu */
export function ShotReport({ played, unit }: { played: Played; unit: Unit }) {
  useLang();
  const { world, from, choice, release, result, verdict } = played;
  if (!verdict)
    return (
      <View style={{ gap: 6 }}>
        <Text style={st.title}>{outcomeTitle(world, result, unit)}</Text>
        <Text style={st.muted}>{tr('Đang phân tích quyết định…')}</Text>
      </View>
    );
  const x = explain(world, from, choice, result, verdict, unit, release);
  return (
    <View style={{ gap: 14 }}>
      <View style={st.top}>
        <Text style={[st.title, { flex: 1 }]}>{x.title}</Text>
        <View style={{ alignItems: 'center' }}>
          <Text style={[st.iq, { color: iqColor(verdict.iq) }]}>{verdict.iq}</Text>
          <Text style={st.iqLabel}>Strategy IQ</Text>
        </View>
      </View>
      <View style={{ gap: 5 }}>
        <View style={st.between}>
          <Text style={st.head}>{tr('Thanh lực')}</Text>
          <Text style={st.strong}>{STRIKE[strikeOf(release).quality]} ({pct(release)})</Text>
        </View>
        <PowerBar at={release} />
      </View>
      <View style={{ gap: 4 }}>
        <Text style={st.head}>{x.verdict}</Text>
        <Text style={st.text}>{x.reason}</Text>
        {x.alternative && (
          <View style={st.better}>
            <Text style={st.betterHead}>{tr('Nên thử')}</Text>
            <Text style={st.text}>{x.alternative}</Text>
          </View>
        )}
      </View>
      {x.risks.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={st.head}>{tr('Rủi ro của lựa chọn')}</Text>
          {x.risks.map((r) => (
            <View key={r.label} style={{ gap: 3 }}>
              <View style={st.between}>
                <Text style={st.text}>{r.label}</Text>
                <Text style={st.muted}>{tr('bạn chọn ')}<Text style={st.strong}>{pct(r.mine)}</Text>
                  {x.alternative ? tr(', nên thử {0}', pct(r.best)) : ''}
                </Text>
              </View>
              <View style={st.bar}>
                <View style={[st.fill, { width: `${r.mine * 100}%`, backgroundColor: r.mine - r.best > 0.06 ? '#C4473A' : colors.greenMid }]} />
              </View>
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 2 }}>
        <Text style={st.head}>{tr('Vì sao bóng tới đây')}</Text>
        {x.parts.map((p) => (
          <View key={p.label} style={st.part}>
            <Text style={st.text}>{p.label}</Text>
            <Text style={st.strong}>{p.value}</Text>
          </View>
        ))}
        {x.sideNote && <Text style={[st.text, { marginTop: 4 }]}>{x.sideNote}</Text>}
      </View>
    </View>
  );
}

export function ReliefChooser({ options, suggested, hole, unit, onPick }: { options: Relief[]; suggested: Relief | null; hole: Hole; unit: Unit; onPick: (r: Relief) => void }) {
  useLang();
  return (
    <View style={{ gap: 8 }}>
      <Text style={st.head}>{tr('Chọn cách xử lý theo luật')}</Text>
      {options.map((o) => (
        <Pressable key={o.id} onPress={() => onPick(o)} style={({ pressed }) => [st.relief, pressed && { backgroundColor: colors.greenSoft }]} accessibilityRole="button">
          <Text style={st.strong}>
            {o.label}
            {options.length > 1 && o.id === suggested?.id ? <Text style={{ color: colors.greenMid }}>{tr(' · có lợi nhất')}</Text> : null}
          </Text>
          <Text style={st.muted}>{tr('{0}. Còn {1}, bóng nằm ở {2}.', o.note, far(dist(o.ball, hole.pin), unit), SURFACE_LABEL[o.ball.surface].toLowerCase())}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Scorecard({ hole, strokes, shots, best, unit }: { hole: Hole; strokes: number; shots: Shot[]; best: number | null; unit: Unit }) {
  useLang();
  const rated = shots.filter((s) => s.iq !== null);
  const iq = rated.length ? Math.round(rated.reduce((n, s) => n + s.iq!, 0) / rated.length) : null;
  const pure = shots.filter((s) => strikeOf(s.release).quality === 'good').length;
  const penalties = shots.filter((s) => s.penalty).length;
  const worst = rated.reduce<Shot | null>((a, s) => ((s.loss ?? 0) > (a?.loss ?? 0.1) ? s : a), null);
  return (
    <View style={{ gap: 14 }}>
      <View style={st.top}>
        <View style={{ flex: 1 }}>
          <Text style={st.score}>{scoreName(strokes, hole.par)}</Text>
          <Text style={st.muted}>{tr('{0} gậy, par {1}{2}{3}', strokes, hole.par, penalties ? tr(', có {0} gậy phạt', penalties) : '', best !== null ? tr('. Tốt nhất của bạn: {0}', best) : '')}</Text>
        </View>
        {iq !== null && (
          <View style={{ alignItems: 'center' }}>
            <Text style={[st.iq, { color: iqColor(iq) }]}>{iq}</Text>
            <Text style={st.iqLabel}>Strategy IQ</Text>
          </View>
        )}
      </View>
      <View>
        {shots.map((s, i) => {
          const green = s.from.surface === 'green';
          const club = s.choice.kind === 'full' ? tr(s.club?.name ?? '') : s.choice.kind === 'putt' ? 'Putt' : s.choice.kind === 'chip' ? 'Chip' : 'Pitch';
          const d = dist(s.from, hole.pin);
          return (
            <View key={i} style={st.shot}>
              <Text style={[st.strong, { width: 68 }]} numberOfLines={1}>{club}</Text>
              <Text style={[st.muted, { flex: 1 }]}>{tr('từ {0} → {1}{2}', green ? near(d, unit) : far(d, unit), s.holed ? tr('vào lỗ') : SURFACE_LABEL[s.end.surface], s.penalty ? ' (+1)' : '')}</Text>
              <Text style={[st.strong, { color: s.iq === null ? colors.muted : iqColor(s.iq) }]}>{s.iq ?? '…'}</Text>
            </View>
          );
        })}
      </View>
      <Text style={st.text}>
        {worst
          ? tr('Quyết định mất điểm nhiều nhất là cú {0}, tốn thêm khoảng {1} gậy so với lựa chọn tốt nhất.', shots.indexOf(worst) + 1, decimal(worst.loss!.toFixed(1)))
          : tr('Không có quyết định nào làm mất nhiều điểm. Phần còn lại là độ lệch của từng cú đánh.')}
      </Text>
      <Text style={st.text}>{tr('Thả lực chuẩn {0} trên {1} cú. Strategy IQ chỉ chấm gậy, tầm và hướng, không chấm tay thả lực.', pure, shots.length)}</Text>
      <Text style={st.muted}>{tr('Điểm và Strategy IQ là chỉ số trong game, không thay handicap chính thức.')}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  score: { fontSize: 30, fontWeight: '800', color: colors.green },
  iq: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
  iqLabel: { fontSize: 13, color: colors.muted },
  head: { fontSize: 16, fontWeight: '800', color: colors.green },
  text: { fontSize: 15, lineHeight: 21, color: colors.ink },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  muted: { fontSize: 14, lineHeight: 20, color: colors.muted },
  better: { backgroundColor: colors.greenSoft, borderRadius: 10, padding: 12, marginTop: 6 },
  betterHead: { fontSize: 14, fontWeight: '700', color: colors.greenMid },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E8ECE8', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  part: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#EEF1EE' },
  relief: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, gap: 2, backgroundColor: '#fff' },
  shot: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EEF1EE' },
  btn: { minHeight: 50, borderRadius: radius, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  quiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  btnText: { fontSize: 17, fontWeight: '800', color: '#fff' },
});
