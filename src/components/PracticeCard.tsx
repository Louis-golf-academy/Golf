import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getLesson, getPractice } from '../content';
import { drillOf, lessonChecks, lessonDrills } from '../content/drills';
import { kpiStatus, passedBy } from '../lib/coach';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { DrillCounter } from './DrillCounter';
import { dateOf, tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const fmt = (iso: string) => dateOf(new Date(iso));

/** Checklist tự luyện, và KPI nhập bằng số: app tự so với mức đạt */
export function PracticeCard({ lesson }: { lesson: number }) {
  useLang();
  const l = getLesson(lesson);
  const practice = l ? getPractice(l) : null;
  const { ready, drills, toggleDrill, resetDrills, kpi, scores, checks, addScore, toggleCheck } = useProgress();
  const [draft, setDraft] = useState<Record<string, number>>({});
  if (!practice) return null;
  const k = kpi[lesson];
  const status = kpiStatus(lesson, { kpi, scores, checks });
  const measured = lessonDrills(lesson);
  const logs = measured
    .flatMap((d) => (scores[d.id] ?? []).map((s) => ({ ...s, id: d.id })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const save = () => {
    for (const [id, hit] of Object.entries(draft)) addScore(id, hit, drillOf(id)!.of);
    setDraft({});
  };
  const doneCount = practice.drills.filter((_, i) => drills[`${lesson}-${i}`]).length;

  return (
    <View>
      <View style={st.card}>
        <View style={st.row}>
          <Text style={st.head}>{tr('Checklist tự luyện')}</Text>
          <Text style={st.count}>
            {doneCount}/{practice.drills.length}
          </Text>
        </View>
        {practice.drills.map((d, i) => {
          const on = !!drills[`${lesson}-${i}`];
          return (
            <Pressable key={i} onPress={() => toggleDrill(lesson, i)} style={st.drill} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.greenMid : colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={st.drillTime}>{d.time}</Text>
                <Text style={[st.drillText, on && { color: colors.muted, textDecorationLine: 'line-through' }]}>{d.text}</Text>
              </View>
            </Pressable>
          );
        })}
        {doneCount > 0 && (
          <Pressable onPress={() => resetDrills(lesson)} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
            <Text style={{ color: colors.greenMid, fontWeight: '600' }}>{tr('Bắt đầu buổi tập mới')}</Text>
          </Pressable>
        )}
      </View>

      <View style={st.card}>
        <View style={st.row}>
          <Text style={st.head}>{tr('KPI buổi {0}', lesson)}</Text>
          <View style={[st.badge, status === 'passed' ? st.bPass : status === 'trying' ? st.bTry : null]}>
            <Text style={[st.badgeText, status !== 'none' && { color: '#fff' }]}>{status === 'passed' ? tr('Đã đạt') : status === 'trying' ? tr('Đang luyện') : tr('Chưa đo')}</Text>
          </View>
        </View>
        <Text style={st.kpi}>{practice.kpi}</Text>
        {measured.map((d) => {
          const done = scores[d.id] ?? [];
          const best = done.reduce((n, s) => Math.max(n, s.hit), 0);
          const ok = done.some((s) => passedBy(d, s));
          return (
            <View key={d.id} style={st.item}>
              <View style={st.itemHead}>
                <Text style={st.itemTitle}>{d.title}</Text>
                {ok && <Ionicons name="checkmark-circle" size={20} color={colors.greenMid} accessibilityLabel={tr('Đã đạt')} />}
              </View>
              <Text style={st.itemNote}>{tr('Đạt từ {0}/{1} {2}{3}', d.target, d.of, d.unit, done.length ? tr('. Tốt nhất {0}/{1}', best, d.of) : '')}</Text>
              <DrillCounter drill={d} value={draft[d.id] ?? null} onChange={(v) => setDraft({ ...draft, [d.id]: v })} />
            </View>
          );
        })}
        <Pressable onPress={save} disabled={!ready || !Object.keys(draft).length} accessibilityRole="button" style={[st.btn, !Object.keys(draft).length && { opacity: 0.45 }]}>
          <Text style={st.btnText}>{tr('Lưu kết quả đo')}</Text>
        </Pressable>
        {lessonChecks(lesson).map((c) => (
          <Pressable key={c.id} onPress={() => toggleCheck(c.id)} style={[st.drill, { alignItems: 'center', minHeight: 48 }]} accessibilityRole="checkbox" accessibilityState={{ checked: !!checks[c.id] }}>
            <Ionicons name={checks[c.id] ? 'checkbox' : 'square-outline'} size={24} color={checks[c.id] ? colors.greenMid : colors.muted} />
            <Text style={[st.drillText, { flex: 1 }]}>{c.label}</Text>
          </Pressable>
        ))}
        {(logs.length > 0 || !!k?.logs.length) && (
          <View style={{ marginTop: 10 }}>
            <Text style={st.logHead}>{tr('Lịch sử')}</Text>
            {logs.map((g) => (
              <Text key={g.id + g.date} style={st.log}>
                {fmt(g.date)} · {drillOf(g.id)!.title} {g.hit}/{g.of} · {passedBy(drillOf(g.id)!, g) ? tr('Đạt') : tr('Chưa đạt')}
              </Text>
            ))}
            {k?.logs.slice(0, 5).map((g, i) => (
              <Text key={i} style={st.log}>
                {fmt(g.date)} · {g.passed ? tr('Đạt') : tr('Chưa đạt')}
                {g.note ? ` · ${g.note}` : ''}
              </Text>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, marginTop: 12, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  head: { fontSize: 16, fontWeight: '800', color: colors.green },
  count: { fontWeight: '700', color: colors.muted },
  drill: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#EEF1EE' },
  drillTime: { fontSize: 12, fontWeight: '700', color: colors.greenMid },
  drillText: { fontSize: 15, color: colors.ink, lineHeight: 21 },
  kpi: { fontSize: 15, lineHeight: 22, color: colors.ink, marginBottom: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.greenSoft },
  bPass: { backgroundColor: colors.greenMid },
  bTry: { backgroundColor: '#B9770E' },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.green },
  btn: { alignItems: 'center', justifyContent: 'center', borderRadius: 24, minHeight: 48, backgroundColor: colors.green, marginVertical: 10 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  item: { borderTopWidth: 1, borderTopColor: '#EEF1EE', paddingVertical: 12, gap: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemTitle: { flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  itemNote: { fontSize: 14, lineHeight: 20, color: colors.muted, marginBottom: 4 },
  logHead: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 4 },
  log: { fontSize: 13, color: colors.ink, lineHeight: 20 },
});
