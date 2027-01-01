import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getLesson, niceTitle } from '../../content';
import { lessonPhoto } from '../../content/photos';
import { itemLabel, itemProgress, SKILL_LESSON, type Item, type Session, type Step } from '../../lib/academyRules.ts';
import { needText, trackLabel, VERDICT, type Verdict } from '../../lib/practiceRules.ts';
import { useProgress } from '../../lib/progress';
import { dateText } from '../../lib/socialRules.ts';
import { colors, radius } from '../../lib/theme';
import { ProgressBar } from '../ProgressBar';
import { ui, type IconName } from '../social/ui';
import { Thumb } from './Thumb';
import { LockTag } from '../Locked';
import { openPaywall, usePremium } from '../../lib/premium';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export const skillPhoto = (skill: string) => lessonPhoto(SKILL_LESSON[skill] ?? 1);
export const openItem = (i: Pick<Item, 'id' | 'type'>) => router.push(i.type === 'drill' ? { pathname: '/exercise/[id]', params: { id: i.id } } : { pathname: '/study/[id]', params: { id: i.id } });
/** Mục đang khóa thì mở popup tại chỗ, không rời danh sách */
export const lockedItem = (i: Pick<Item, 'id' | 'type' | 'levels' | 'title' | 'summary' | 'skill' | 'protocol'>) =>
  openPaywall({ kind: i.type === 'drill' ? 'drill' : 'lesson', title: i.title, level: i.type === 'drill' ? trackLabel(i.levels[0]) : itemLabel(i), goal: i.protocol ? needText(i.protocol) : i.summary, photo: skillPhoto(i.skill) });
export const openStep = (s: Step) => router.push({ pathname: `/${s.kind}/[id]`, params: { id: s.id, ...(s.page ? { page: String(s.page) } : {}) } });

/** Một mục trong danh sách. Buổi học có ảnh sân, mục khác có ảnh nhỏ đúng nội dung của nó */
export function ItemRow({ item, snippet }: { item: Item; snippet?: string | null }) {
  useLang();
  const { done, marks, picks } = useProgress();
  const p = itemProgress(item, done);
  const seen = item.type === 'case' ? !!picks[item.id] : p === 1;
  return (
    <Pressable onPress={() => (item.locked ? lockedItem(item) : openItem(item))} accessibilityRole="button" style={({ pressed }) => [st.card, pressed && { opacity: 0.8 }]}>
      {item.type === 'session' || item.type === 'expert' ? <Image source={skillPhoto(item.skill)} style={st.photo} contentFit="cover" /> : <Thumb item={item} />}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.label}>{itemLabel(item)}{item.source ? ` · ${tr('Tiếng Việt')}` : ''}</Text>
        <Text style={st.title}>{item.title}</Text>
        {item.protocol ? (
          <>
            <Text style={ui.muted}>{tr('{0} phút · {1}', item.protocol.minutes, item.protocol.place)}</Text>
            <Text style={ui.muted}>{needText(item.protocol)}</Text>
          </>
        ) : (
          !!(snippet || item.summary) && (
            <Text style={ui.muted} numberOfLines={2}>
              {snippet ? `…${snippet}…` : item.summary}
            </Text>
          )
        )}
        {item.pages > 1 && p > 0 && <ProgressBar value={p} height={4} />}
      </View>
      {marks[item.id]?.on && <Ionicons name="bookmark" size={18} color={colors.gold} accessibilityLabel={tr('Đã lưu')} />}
      {item.locked ? <LockTag /> : <Ionicons name={seen ? 'checkmark-circle' : 'chevron-forward'} size={seen ? 20 : 18} color={seen ? colors.greenMid : colors.muted} accessibilityLabel={seen ? tr('Đã xem') : undefined} />}
    </Pressable>
  );
}

/** Buổi học Newbie, có sẵn trong app */
export function LessonRow({ id, note }: { id: number; note?: string }) {
  useLang();
  const l = getLesson(id);
  const { lessonProgress } = useProgress();
  const { lessonLocked, openLesson } = usePremium();
  if (!l) return null;
  const p = lessonProgress(id);
  return (
    <Pressable onPress={() => openLesson(id)} accessibilityRole="button" style={({ pressed }) => [st.card, pressed && { opacity: 0.8 }]}>
      <Image source={lessonPhoto(id)} style={st.photo} contentFit="cover" />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.label}>{tr('Newbie · Buổi {0}', id)}</Text>
        <Text style={st.title}>{niceTitle(l.title)}</Text>
        {!!note && <Text style={ui.muted}>{note}</Text>}
        {p > 0 && <ProgressBar value={p} height={4} />}
      </View>
      {lessonLocked(id) ? <LockTag /> : <Ionicons name={p === 1 ? 'checkmark-circle' : 'chevron-forward'} size={18} color={p === 1 ? colors.greenMid : colors.muted} />}
    </Pressable>
  );
}

export function StepRow({ step }: { step: Step }) {
  const icon: IconName = step.kind === 'study' ? 'book' : step.kind === 'session' ? 'time' : 'barbell';
  return (
    <Pressable onPress={() => openStep(step)} accessibilityRole="button" style={({ pressed }) => [st.step, pressed && { opacity: 0.8 }]}>
      <View style={st.stepIcon}>
        <Ionicons name={icon} size={20} color={colors.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={st.title}>{step.title}</Text>
        <Text style={ui.muted}>{step.reason}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export const TONE: Record<Verdict, { bg: string; ink: string; icon: IconName }> = {
  pass: { bg: colors.greenSoft, ink: colors.greenMid, icon: 'checkmark-circle' },
  fail: { bg: colors.warn, ink: '#8A5200', icon: 'refresh-circle' },
  insufficient: { bg: '#ECEFEC', ink: colors.muted, icon: 'help-circle' },
  estimated: { bg: '#ECEFEC', ink: colors.muted, icon: 'eye' },
  recorded: { bg: colors.greenSoft, ink: colors.greenMid, icon: 'document-text' },
};

export function SessionRow({ s }: { s: Session }) {
  useLang();
  const v = s.result && VERDICT[s.result.verdict];
  const open = s.status === 'in_progress';
  return (
    <Pressable onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })} accessibilityRole="button" style={({ pressed }) => [st.card, pressed && { opacity: 0.8 }]}>
      <Ionicons name={open ? 'time' : s.result ? TONE[s.result.verdict].icon : 'document'} size={26} color={open ? '#8A5200' : s.result ? TONE[s.result.verdict].ink : colors.muted} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={st.title}>{s.title}</Text>
        <Text style={ui.muted}>
          {dateText(s.started)} · {open ? tr('Đang ghi dở') : v?.label}
          {!open && s.result?.hit !== undefined ? ` ${s.result.hit}/${s.result.n}` : ''}
        </Text>
        {s.pending && <Text style={st.unsent}>{s.error ? tr('Máy chủ chưa nhận phiên này') : tr('Chưa đồng bộ, đã lưu trên máy')}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function SearchBox({ value, onChange, placeholder, onPress }: { value: string; onChange?: (t: string) => void; placeholder: string; onPress?: () => void }) {
  useLang();
  if (onPress)
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={placeholder} style={st.search}>
        <Ionicons name="search" size={20} color={colors.muted} />
        <Text style={{ fontSize: 16, color: colors.muted }}>{placeholder}</Text>
      </Pressable>
    );
  return (
    <View style={st.search}>
      <Ionicons name="search" size={20} color={colors.muted} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted} accessibilityLabel={placeholder} autoCapitalize="none" autoCorrect={false} style={st.input} />
      {!!value && (
        <Pressable onPress={() => onChange?.('')} accessibilityRole="button" accessibilityLabel={tr('Xóa chữ đang tìm')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close-circle" size={20} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, backgroundColor: colors.card, borderRadius: radius, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  photo: { width: 84, height: 84, borderRadius: 10, backgroundColor: colors.greenSoft },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.greenMid },
  title: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  stepIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.greenSoft, alignItems: 'center', justifyContent: 'center' },
  unsent: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: '#8A5200' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, borderRadius: 25, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', paddingLeft: 16, paddingRight: 4 },
  input: { flex: 1, minWidth: 0, height: 48, fontSize: 16, color: colors.ink, outlineStyle: 'solid', outlineWidth: 0 },
});
