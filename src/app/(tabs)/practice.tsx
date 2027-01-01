import Ionicons from '@expo/vector-icons/Ionicons';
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
import { usePremium } from '../../lib/premium';
import { LockTag } from '../../components/Locked';
import { useProgress } from '../../lib/progress';
import { colors, radius } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

type Mode = 'library' | 'skill' | 'goal' | 'course' | 'history';
const MODES: { key: Mode; label: string }[] = [
  { key: 'skill', get label() { return tr('Kỹ năng'); } },
  { key: 'goal', get label() { return tr('Mục tiêu'); } },
  { key: 'course', get label() { return tr('Giáo trình'); } },
];

export default function Practice() {
  useLang();
  const { profile } = useProgress();
  const { off, items, sessions } = useAcademy();
  const library = !off && items.some((i) => i.type === 'drill');
  const open = byNewest(sessions).filter((s) => s.status === 'in_progress');
  const [picked, setMode] = useState<Mode | null>(null);
  const mode = picked ?? (library ? 'library' : 'skill');
  const modes = library ? [{ key: 'library' as Mode, label: tr('Thư viện') }, { key: 'history' as Mode, label: tr('Lịch sử') }, { ...MODES[0], label: tr('Bài nhanh') }, ...MODES.slice(1)] : MODES;
  const [chosen, setGoal] = useState<(typeof GOALS)[number]['key'] | null>(null);
  const goal = chosen ?? (profile && profile.level !== 'beginner' ? profile.level : 'b100');

  return (
    <ScrollView contentContainerStyle={st.page}>
      {open.length > 0 && (
        <>
          <Text style={st.section}>{tr('Đang ghi dở')}</Text>
          {open.slice(0, 3).map((s) => (
            <SessionRow key={s.id} s={s} />
          ))}
        </>
      )}
      <Text style={st.section}>{tr('Bài hôm nay')}</Text>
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
  useLang();
  const { kpi, scores, checks, drills, quiz } = useProgress();
  const { lessonLocked, openLesson } = usePremium();
  const status = (id: number) => kpiStatus(id, { kpi, scores, checks });
  const passed = lessons.filter((l) => status(l.id) === 'passed').length;
  return (
    <>
      <View style={st.summary}>
        <Text style={st.big}>{tr('{0}/{1} KPI đã đạt', passed, lessons.length)}</Text>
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
            onPress={() => openLesson(l.id, p.pageIndex)}
          >
            <View style={st.row}>
              <Text style={st.title}>{tr('Buổi {0} · {1}', l.id, niceTitle(l.title))}</Text>
              {lessonLocked(l.id) && <LockTag />}
              <Ionicons name={s === 'passed' ? 'trophy' : s === 'trying' ? 'barbell' : 'ellipse-outline'} size={20} color={s === 'passed' ? colors.gold : s === 'trying' ? '#B9770E' : colors.muted} />
            </View>
            {/* Buổi nằm trên máy chủ: KPI và checklist hiện trong buổi học */}
            {!!p.kpi && (
              <Text style={st.kpi} numberOfLines={3}>
                {p.kpi}
              </Text>
            )}
            <Text style={st.meta}>{tr('{0} · Tự luyện {1} · {2}', s === 'passed' ? tr('KPI đạt') : s === 'trying' ? tr('KPI đang luyện') : tr('Chưa đo KPI'), p.drills.length ? `${doneDrills}/${p.drills.length}` : doneDrills, q ? tr('Kiểm tra {0}/{1}{2}', q.best, q.total, q.best >= PASS_SCORE ? tr(', đạt') : '') : tr('Chưa làm kiểm tra'))}</Text>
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
