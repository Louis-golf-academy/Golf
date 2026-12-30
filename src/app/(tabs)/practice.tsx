import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SessionRow } from '../../components/academy/parts';
import { PracticeHistory, PracticeLibrary } from '../../components/academy/PracticeLibrary';
import { Chips } from '../../components/Chips';
import { DrillRow } from '../../components/DrillRow';
import { ProgressBar } from '../../components/ProgressBar';
import { TodayCard } from '../../components/TodayCard';
import { getPractice, lessons, niceTitle } from '../../content';
import { SKILLS } from '../../content/drills';
import { PASS_SCORE } from '../../content/quizzes';
import { useAcademy } from '../../lib/academy';
import { byNewest } from '../../lib/academyRules.ts';
import { GOALS, goalDrills, kpiStatus, practiceDrills } from '../../lib/coach';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';

type Mode = 'library' | 'skill' | 'goal' | 'course' | 'history';
const MODES: { key: Mode; label: string }[] = [
  { key: 'skill', label: 'Kỹ năng' },
  { key: 'goal', label: 'Mục tiêu' },
  { key: 'course', label: 'Giáo trình' },
];

export default function Practice() {
  const { profile } = useProgress();
  const { off, items, sessions } = useAcademy();
  const library = !off && items.some((i) => i.type === 'drill');
  const open = byNewest(sessions).filter((s) => s.status === 'in_progress');
  const [picked, setMode] = useState<Mode | null>(null);
  const mode = picked ?? (library ? 'library' : 'skill');
  const modes = library ? [{ key: 'library' as Mode, label: 'Thư viện' }, { key: 'history' as Mode, label: 'Lịch sử' }, { ...MODES[0], label: 'Bài nhanh' }, ...MODES.slice(1)] : MODES;
  const [chosen, setGoal] = useState<(typeof GOALS)[number]['key'] | null>(null);
  const goal = chosen ?? (profile && profile.level !== 'beginner' ? profile.level : 'b100');

  return (
    <ScrollView contentContainerStyle={st.page}>
      {open.length > 0 && (
        <>
          <Text style={st.section}>Đang ghi dở</Text>
          {open.slice(0, 3).map((s) => (
            <SessionRow key={s.id} s={s} />
          ))}
        </>
      )}
      <Text style={st.section}>Bài hôm nay</Text>
      <TodayCard />
      <View style={{ marginTop: 14 }}>
        <Chips options={modes} value={mode} onChange={setMode} />
      </View>
      {mode === 'library' && <PracticeLibrary />}
      {mode === 'history' && <PracticeHistory />}
      {mode === 'skill' &&
        SKILLS.map((s) => (
          <View key={s.key}>
            <Text style={st.section}>{s.label}</Text>
            {practiceDrills
              .filter((d) => d.skill === s.key)
              .map((d) => (
                <DrillRow key={d.id} drill={d} />
              ))}
          </View>
        ))}
      {mode === 'goal' && (
        <>
          <Chips options={GOALS} value={goal} onChange={setGoal} />
          <Text style={st.lead}>{GOALS.find((g) => g.key === goal)?.note}</Text>
          {goalDrills(goal).map((d) => (
            <DrillRow key={d.id} drill={d} />
          ))}
        </>
      )}
      {mode === 'course' && <Course />}
    </ScrollView>
  );
}

/** Phần thực hành của 12 buổi: giáo án, checklist và KPI */
function Course() {
  const { kpi, scores, checks, drills, quiz } = useProgress();
  const status = (id: number) => kpiStatus(id, { kpi, scores, checks });
  const passed = lessons.filter((l) => status(l.id) === 'passed').length;
  return (
    <>
      <View style={st.summary}>
        <Text style={st.big}>
          {passed}/{lessons.length} KPI đã đạt
        </Text>
        <ProgressBar value={passed / lessons.length} height={8} />
      </View>
      {lessons.map((l) => {
        const p = getPractice(l);
        if (!p) return null;
        const s = status(l.id);
        const doneDrills = p.drills.filter((_, i) => drills[`${l.id}-${i}`]).length;
        const q = quiz[l.id];
        return (
          <Pressable
            key={l.id}
            accessibilityRole="button"
            style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}
            onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: String(l.id), page: String(p.pageIndex) } })}
          >
            <View style={st.row}>
              <Text style={st.title}>
                Buổi {l.id} · {niceTitle(l.title)}
              </Text>
              <Ionicons name={s === 'passed' ? 'trophy' : s === 'trying' ? 'barbell' : 'ellipse-outline'} size={20} color={s === 'passed' ? colors.gold : s === 'trying' ? '#B9770E' : colors.muted} />
            </View>
            <Text style={st.kpi} numberOfLines={3}>
              {p.kpi}
            </Text>
            <Text style={st.meta}>
              {s === 'passed' ? 'KPI đạt' : s === 'trying' ? 'KPI đang luyện' : 'Chưa đo KPI'} · Tự luyện {doneDrills}/{p.drills.length} · {q ? `Kiểm tra ${q.best}/${q.total}${q.best >= PASS_SCORE ? ', đạt' : ''}` : 'Chưa làm kiểm tra'}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 860, alignSelf: 'center' },
  section: { fontSize: 18, fontWeight: '800', color: colors.green, marginTop: 6, marginBottom: 10 },
  lead: { fontSize: 15, lineHeight: 22, color: colors.ink, marginBottom: 12 },
  summary: { backgroundColor: colors.card, borderRadius: radius, padding: 16, gap: 10, marginTop: 4, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  big: { fontSize: 20, fontWeight: '800', color: colors.green },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.line, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  kpi: { fontSize: 15, lineHeight: 21, color: colors.ink },
  meta: { fontSize: 13, lineHeight: 19, color: colors.muted, fontWeight: '600' },
});
