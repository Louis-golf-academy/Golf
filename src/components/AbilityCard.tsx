import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { abilities, abilitiesBefore, axisDrills, BEFORE_DAYS, nextAxis, STEADY_MIN } from '../lib/ability';
import { FOCUSES, hcpText } from '../lib/coach';
import { useAcademy } from '../lib/academy';
import { measuredOf } from '../lib/academyRules.ts';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { LEVELS } from '../sim/config.ts';
import { useGame } from '../sim/SimProvider';
import { AbilityChart } from './AbilityChart';
import { openDrill } from './DrillRow';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Hồ sơ năng lực: lục giác 6 trục, handicap và bài nên tập tiếp */
export function AbilityCard() {
  const lang = useLang();
  const { scores, profile } = useProgress();
  const { sessions } = useAcademy();
  const course = useMemo(() => measuredOf(sessions), [sessions]);
  const { history } = useGame();
  const [rules, setRules] = useState(false);
  const now = useMemo(() => abilities(scores, history, undefined, course), [scores, history, course, lang]);
  const before = useMemo(() => abilitiesBefore(scores, history, undefined, course), [scores, history, course, lang]);
  const { axis, measured } = nextAxis(now);
  const drills = axisDrills(axis.key);
  // Gợi ý bài chưa đo hoặc bài có tỷ lệ gần nhất thấp nhất trong nhóm
  const rate = (id: string) => (scores[id]?.[0] ? scores[id][0].hit / scores[id][0].of : -1);
  const drill = drills.reduce((a, b) => (rate(b.id) < rate(a.id) ? b : a));
  const setup = () => router.push('/setup');

  return (
    <View style={st.card}>
      <Text style={st.head}>{tr('Hồ sơ năng lực golfer')}</Text>
      <Text style={st.text}>{now.some((a) => a.value !== null) ? tr('Thang 0–100, tính từ kết quả bạn đã ghi.') : tr('Ghi kết quả bài tập và chơi sân 2D để hình lục giác hiện ra.')}</Text>
      <AbilityChart now={now} before={before} />
      <View style={st.legend}>
        <View style={[st.key, { backgroundColor: colors.greenMid }]} />
        <Text style={st.legendText}>{tr('Hiện tại')}</Text>
        <View style={[st.key, { backgroundColor: colors.gold }]} />
        <Text style={st.legendText}>{tr('{0} ngày trước{1}', BEFORE_DAYS, before.every((a) => a.value === null) ? tr(' (chưa có kết quả)') : '')}</Text>
      </View>
      <Pressable onPress={() => openDrill(drill.id)} accessibilityRole="button" style={({ pressed }) => [st.next, pressed && { opacity: 0.85 }]}>
        <View style={{ flex: 1 }}>
          <Text style={st.nextHead}>{measured ? tr('{0} đang thấp nhất trong 4 kỹ năng', axis.label) : tr('Chưa đo {0}', axis.label)}</Text>
          <Text style={st.nextText}>{tr('Tập: {0}', drill.title)}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.green} />
      </Pressable>
      <Pressable onPress={() => setRules(!rules)} accessibilityRole="button" accessibilityState={{ expanded: rules }} style={st.toggle}>
        <Text style={st.link}>{tr('Cách tính điểm')}</Text>
        <Ionicons name={rules ? 'chevron-up' : 'chevron-down'} size={18} color={colors.greenMid} />
      </Pressable>
      {rules && (
        <View style={{ gap: 8, marginBottom: 6 }}>
          <Text style={st.text}>{tr('Driver, Approach, Short game, Putting: tỷ lệ thành công trung bình của 3 lần ghi gần nhất ở mỗi bài trong nhóm. Được 7/10 là 70 điểm. Approach gồm gậy sắt, hybrid và gỗ.')}</Text>
          <Text style={st.text}>{tr('Ổn định: trong 10 lượt tập gần nhất, bao nhiêu phần trăm đạt mức của bài. Cần ít nhất {0} lượt.', STEADY_MIN)}</Text>
          <Text style={st.text}>{tr('Chiến thuật (2D): Strategy IQ trung bình 9 hố gần nhất trên sân 2D. Đây là điểm trong trò chơi, không phải kết quả ngoài sân, nên được đánh dấu bằng chấm rỗng.')}</Text>
          <Text style={st.text}>{tr('Điểm này giúp bạn so với chính mình, không thay cho handicap.')}</Text>
        </View>
      )}
      <View style={st.hcp}>
        <Hcp label={tr('Handicap mục tiêu')} n={profile?.goal ?? null} />
        <Hcp label={tr('Handicap hiện tại')} n={profile?.handicap ?? null} />
      </View>
      {profile && (
        <Text style={st.text}>{tr('{0}, ưu tiên {1}', LEVELS[profile.level].label, FOCUSES.find((f) => f.key === profile.focus)?.label.toLowerCase())}</Text>
      )}
      <Pressable onPress={setup} accessibilityRole="button" style={st.toggle}>
        <Text style={st.link}>{profile ? tr('Sửa hồ sơ') : tr('Thiết lập hồ sơ trong 3 bước')}</Text>
      </Pressable>
    </View>
  );
}

const Hcp = ({ label, n }: { label: string; n: number | null }) => (
  <View style={{ flex: 1 }}>
    <Text style={st.text}>{label}</Text>
    <Text style={st.big}>{n === null ? '–' : hcpText(n)}</Text>
  </View>
);

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.line, gap: 6 },
  head: { fontSize: 19, lineHeight: 25, fontWeight: '800', color: colors.green },
  text: { fontSize: 14, lineHeight: 20, color: colors.muted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 6 },
  key: { width: 11, height: 11, borderRadius: 6, marginLeft: 8 },
  legendText: { fontSize: 14, color: colors.ink },
  next: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, backgroundColor: colors.greenSoft, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  nextHead: { fontSize: 14, lineHeight: 19, color: colors.ink },
  nextText: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: colors.green },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  link: { fontSize: 15, fontWeight: '700', color: colors.greenMid },
  hcp: { flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  big: { fontSize: 28, lineHeight: 36, fontWeight: '800', color: colors.green },
});
