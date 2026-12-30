import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pick } from '../components/academy/Recorder';
import { FOCUSES, hcpText, parseHandicap, type Focus } from '../lib/coach';
import { trackByHandicap, trackLabel } from '../lib/practiceRules.ts';
import { useProgress } from '../lib/progress';
import { colors, radius } from '../lib/theme';
import { defaultBag } from '../sim/bag.ts';
import { LEVELS } from '../sim/config.ts';
import { useGame } from '../sim/SimProvider';
import { far } from '../sim/text.ts';
import type { Level } from '../sim/types.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const LEVEL_NOTE: Record<Level, string> = {
  get beginner() { return tr('Chưa chơi đủ 18 hố hoặc mới cầm gậy'); },
  get b100() { return tr('Đang trên 100 gậy, muốn xuống dưới 100'); },
  get b90() { return tr('Khoảng 90 đến 100 gậy, muốn xuống dưới 90'); },
  get b80() { return tr('Khoảng 80 đến 90 gậy, muốn xuống dưới 80'); },
};
const expertNote = () => tr('Thường xuyên dưới 80 gậy, học theo từng vấn đề');
const MINUTES = ['15', '30', '45', '60'];
const steps = () => [tr('Bạn đang ở trình độ nào?'), tr('Bạn muốn cải thiện điều gì?'), tr('Túi gậy của bạn')];
const SAMPLE = ['D', '7I', 'PW'];

export default function Setup() {
  useLang();
  const { ready } = useProgress();
  const game = useGame();
  // Đợi đọc xong dữ liệu đã lưu để điền sẵn
  if (!ready || !game.ready) return <ActivityIndicator style={{ marginTop: 60 }} color={colors.green} />;
  return <Form />;
}

function Form() {
  useLang();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProgress();
  const game = useGame();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level | null>(profile?.level ?? null);
  // Expert học lộ trình riêng, còn phần mô phỏng dùng mức Break 80
  const [expert, setExpert] = useState(profile?.track === 'expert');
  const [source, setSource] = useState(profile?.source);
  const [hand, setHand] = useState(profile?.hand);
  const [minutes, setMinutes] = useState(profile?.minutes);
  const [focus, setFocus] = useState<Focus | null>(profile?.focus ?? null);
  const [handicap, setHandicap] = useState(profile?.handicap != null ? hcpText(profile.handicap) : '');
  const [goal, setGoal] = useState(profile?.goal != null ? hcpText(profile.goal) : '');
  const edited = JSON.stringify(game.bag) !== JSON.stringify(defaultBag(game.level));
  const [bag, setBag] = useState<'keep' | 'sample' | 'own'>(edited ? 'keep' : 'sample');

  const now = parseHandicap(handicap);
  const target = parseHandicap(goal);
  const goalError = target === undefined ? tr('Nhập số từ 0 đến 54') : now != null && target !== null && target >= now ? tr('Mục tiêu cần thấp hơn handicap hiện tại') : null;
  const canNext = step === 0 ? level !== null && now !== undefined : step === 1 ? focus !== null && !goalError : true;

  const choose = (k: Level, pro: boolean) => {
    setLevel(k);
    setExpert(pro);
  };
  const chosen = expert ? 'expert' : level === 'beginner' ? 'newbie' : level;
  const hint = trackByHandicap(now ?? null);

  const finish = () => {
    if (!level || !focus || now === undefined || target === undefined) return;
    game.setLevel(level);
    if (bag === 'sample') game.patch({ bag: defaultBag(level) });
    const track = expert ? 'expert' : level === 'beginner' ? 'newbie' : level;
    setProfile({ level, handicap: now, goal: target, focus, track, ...(now !== null && source && { source }), ...(hand && { hand }), ...(minutes && { minutes }) });
    if (bag === 'own') router.replace('/golf-bag');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Hồ sơ golfer') }} />
      <ScrollView contentContainerStyle={st.page} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {steps().map((s, i) => (
            <View key={s} style={[st.step, i <= step && { backgroundColor: colors.gold }]} />
          ))}
        </View>
        <Text style={st.count}>{tr('Bước {0} trong 3', step + 1)}</Text>
        <Text style={st.title}>{steps()[step]}</Text>
        {step === 0 && (
          <>
            {(Object.keys(LEVELS) as Level[]).map((k) => (
              <Option key={k} title={LEVELS[k].label} note={LEVEL_NOTE[k]} on={level === k && !expert} onPress={() => choose(k, false)} />
            ))}
            <Option title="Expert" note={expertNote()} on={expert} onPress={() => choose('b80', true)} />
            <Number label={tr('Handicap hiện tại, để trống nếu chưa có')} value={handicap} onChange={setHandicap} error={now === undefined ? tr('Nhập số từ 0 đến 54') : null} />
            {now != null && (
              <>
                <Pick options={['Handicap Index WHS', tr('Tôi tự ước lượng')]} value={source === 'whs' ? 'Handicap Index WHS' : source === 'estimate' ? tr('Tôi tự ước lượng') : undefined} onPick={(v) => setSource(v === tr('Tôi tự ước lượng') ? 'estimate' : 'whs')} />
                {!!hint && hint !== chosen && <Text style={st.note}>{tr('Theo handicap này, cấp độ hợp với bạn là {0}. Bạn vẫn chọn được cấp khác.', trackLabel(hint))}</Text>}
              </>
            )}
          </>
        )}
        {step === 1 && (
          <>
            {FOCUSES.map((f) => (
              <Option key={f.key} title={f.label} note={f.note} on={focus === f.key} onPress={() => setFocus(f.key)} />
            ))}
            <Number label={tr('Handicap mục tiêu, để trống nếu chưa đặt')} value={goal} onChange={setGoal} error={goalError} />
            <Text style={st.label}>{tr('Tay thuận, không bắt buộc')}</Text>
            <Pick options={[tr('Tay phải'), tr('Tay trái')]} value={hand === 'left' ? tr('Tay trái') : hand === 'right' ? tr('Tay phải') : undefined} onPick={(v) => setHand(v === tr('Tay trái') ? 'left' : 'right')} />
            <Text style={st.label}>{tr('Số phút tập mỗi buổi, không bắt buộc')}</Text>
            <Pick options={MINUTES} value={minutes ? String(minutes) : undefined} onPick={(v) => setMinutes(+v)} />
          </>
        )}
        {step === 2 && level && (
          <>
            {edited && <Option title={tr('Giữ túi gậy đang có')} note={tr('Dùng khoảng cách bạn đã nhập trước đây')} on={bag === 'keep'} onPress={() => setBag('keep')} />}
            <Option
              title={tr('Dùng túi mẫu mức {0}', LEVELS[level].label)}
              note={tr('{0}. Sửa lại lúc nào cũng được', defaultBag(level)
                .filter((c) => SAMPLE.includes(c.id))
                .map((c) => `${c.name} ${far(c.carry, game.unit)}`)
                .join(', '))}
              on={bag === 'sample'}
              onPress={() => setBag('sample')}
            />
            <Option title={tr('Nhập khoảng cách từng gậy')} note={tr('Mở túi gậy sau khi lưu hồ sơ')} on={bag === 'own'} onPress={() => setBag('own')} />
          </>
        )}
      </ScrollView>
      <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={st.footerRow}>
          {step > 0 && (
            <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button" style={[st.button, st.quiet]}>
              <Text style={[st.buttonText, { color: colors.green }]}>{tr('Quay lại')}</Text>
            </Pressable>
          )}
          <Pressable onPress={step < 2 ? () => setStep(step + 1) : finish} disabled={!canNext} accessibilityRole="button" style={[st.button, { flex: 2 }, !canNext && { opacity: 0.45 }]}>
            <Text style={st.buttonText}>{step < 2 ? tr('Tiếp tục') : tr('Lưu hồ sơ')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Option({ title, note, on, onPress }: { title: string; note: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={({ pressed }) => [st.option, on && st.optionOn, pressed && { opacity: 0.85 }]}>
      <View style={[st.radio, on && { borderColor: colors.green }]}>{on && <View style={st.radioDot} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={st.optionTitle}>{title}</Text>
        <Text style={st.note}>{note}</Text>
      </View>
    </Pressable>
  );
}

function Number({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error: string | null }) {
  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput style={[st.input, !!error && { borderColor: '#B3261E' }]} value={value} onChangeText={onChange} keyboardType="decimal-pad" maxLength={4} accessibilityLabel={label} />
      {!!error && (
        <Text style={st.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  step: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line },
  count: { fontSize: 14, color: colors.muted, marginTop: 4 },
  title: { fontSize: 24, lineHeight: 31, fontWeight: '800', color: colors.green, marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10 },
  optionOn: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  optionTitle: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: colors.ink },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#9AA59E', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.green },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  input: { width: 120, height: 50, borderWidth: 1, borderColor: '#B9C2BB', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 18, color: colors.ink },
  error: { fontSize: 14, lineHeight: 20, color: '#B3261E' },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  footerRow: { flexDirection: 'row', gap: 10, width: '100%', maxWidth: 528, alignSelf: 'center' },
  button: { flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  quiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.green },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
