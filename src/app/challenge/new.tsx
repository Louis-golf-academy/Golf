import * as Crypto from 'expo-crypto';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Chips } from '../../components/Chips';
import { Gate } from '../../components/social/Gate';
import { Btn, Check, Empty, ErrorText, LoadPage, Section, ui } from '../../components/social/ui';
import { DRILLS } from '../../content/drills';
import { LockedView } from '../../components/Locked';
import { usePremium } from '../../lib/premium';
import { useAction, useLoad } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { holesText, parSum, type Challenge, type Home } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { TRIPLES } from '../../sim/contest.ts';
import { NINE } from '../../sim/holes.ts';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const drills = DRILLS.filter((d) => d.skill);
type Params = { code?: string; drill?: string; from?: string };
type Start = { home: Home; old: Challenge | null };

export default function NewChallenge() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Tạo thử thách') }} />
      <Gate>
        <Setup />
      </Gate>
    </>
  );
}

/** `from`: đấu lại, lấy luật và người chơi của trận cũ; người được mời vẫn phải nhận lời mới */
function Setup() {
  const { code, drill, from } = useLocalSearchParams<Params>();
  const { locked } = usePremium();
  const start = useLoad(
    useCallback(async (): Promise<Start> => {
      const [home, old] = await Promise.all([rpc<Home>('social_home'), from ? rpc<Challenge>('challenge_get', { p_id: from }) : null]);
      return { home, old };
    }, [from]),
  );
  if (locked) return <LockedView about={{ kind: 'duel' }} title={tr('Thách đấu cùng bạn golf')} back="/friends" />;
  return <LoadPage from={start}>{(s) => <Form {...s} code={code} drill={drill} />}</LoadPage>;
}

function Form({ home, old, code, drill }: Start & Params) {
  useLang();
  const { friends } = home;
  const [kind, setKind] = useState<'sim' | 'drill'>(old?.kind ?? (drill ? 'drill' : 'sim'));
  const was = old?.kind === 'sim' ? old.config : null;
  const [size, setSize] = useState<'1' | '3'>(was?.holes.length === 1 ? '1' : '3');
  const [triple, setTriple] = useState(String(Math.max(0, TRIPLES.findIndex((t) => t[0] === was?.holes[0]))));
  const [single, setSingle] = useState(was?.holes[0] ?? NINE[0].id);
  const [tee, setTee] = useState(String(was?.tee ?? 2));
  const [drillId, setDrillId] = useState(old?.kind === 'drill' ? old.config.drill : (drill ?? 'chip-10'));
  const [hours, setHours] = useState('48');
  const [picked, setPicked] = useState<string[]>(() => friends.map((f) => f.code).filter((c) => c === code || old?.players.some((p) => !p.me && p.code === c)));
  // Một mã cho cả màn hình: bấm hai lần hoặc gửi lại khi mất mạng cũng chỉ tạo một thử thách
  const [key] = useState(() => Crypto.randomUUID());
  const { busy, error, run } = useAction();

  if (friends.length === 0)
    return (
      <Empty icon="people-outline" title={tr('Cần ít nhất một người bạn')} text={tr('Thêm bạn golf rồi quay lại đây để thách đấu.')}>
        <Btn text={tr('Thêm bạn golf')} onPress={() => router.replace('/add-friend')} />
      </Empty>
    );
  const holes = size === '1' ? [single] : TRIPLES[Number(triple)];
  const d = drills.find((x) => x.id === drillId) ?? drills[0];
  const toggle = (c: string) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length < 3 ? [...p, c] : p));
  const send = () =>
    run(async () => {
      const c = await rpc<Challenge>('challenge_create', { p_key: key, p_kind: kind, p_setup: kind === 'sim' ? { holes, tee: Number(tee) } : { drill: d.id }, p_codes: picked, p_hours: Number(hours) });
      router.replace({ pathname: '/challenge/[id]', params: { id: c.id } });
    });

  return (
    <>
      <View style={st.tabs}>
        {([['sim', tr('Sân 2D')], ['drill', tr('Bài tập')]] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setKind(k)} accessibilityRole="tab" accessibilityState={{ selected: k === kind }} style={[st.tab, k === kind && { backgroundColor: colors.green }]}>
            <Text style={[st.tabText, k === kind && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {kind === 'sim' ? (
        <>
          <Section title={tr('Đường A sân Long Biên')} />
          <Chips options={[{ key: '3', label: tr('3 hố') }, { key: '1', label: tr('1 hố') }]} value={size} onChange={setSize} />
          {size === '3' ? (
            <Chips options={TRIPLES.map((t, i) => ({ key: String(i), label: holesText(t) }))} value={triple} onChange={setTriple} />
          ) : (
            <Chips options={NINE.map((h) => ({ key: h.id, label: `${holesText([h.id])}, par ${h.par}` }))} value={single} onChange={setSingle} />
          )}
          <Text style={ui.strong}>Tee</Text>
          <Chips options={NINE[0].tees.map((t, i) => ({ key: String(i), label: t.label }))} value={tee} onChange={setTee} />
          <View style={[ui.card, { backgroundColor: colors.greenSoft, borderColor: colors.greenSoft }]}>
            <Text style={ui.head}>{tr('Cùng điều kiện')}</Text>
            <Text style={ui.text}>{tr('Par {0}. Mọi người dùng túi gậy chuẩn, cùng gió và cùng độ may rủi ở mỗi cú, vẫn giữ và thả thanh lực. Mỗi hố tối đa gấp đôi par. Ít gậy nhất thắng.', parSum(holes))}</Text>
            <Text style={ui.muted}>{tr('Điểm mô phỏng, không liên quan handicap thật.')}</Text>
          </View>
        </>
      ) : (
        <>
          <Section title={tr('Chọn bài tập')} />
          <View style={{ gap: 8 }}>
            {drills.map((x) => (
              <Pressable key={x.id} onPress={() => setDrillId(x.id)} accessibilityRole="radio" accessibilityState={{ checked: x.id === d.id }} style={[st.drill, x.id === d.id && { borderColor: colors.green, backgroundColor: colors.greenSoft }]}>
                <Text style={[ui.strong, { flex: 1 }]}>{x.title}</Text>
                <Text style={ui.muted}>{tr('{0} lần', x.of)}</Text>
              </Pressable>
            ))}
          </View>
          <View style={[ui.card, { backgroundColor: colors.greenSoft, borderColor: colors.greenSoft }]}>
            <Text style={ui.head}>{d.title}</Text>
            <Text style={ui.text}>{d.how}</Text>
            <Text style={ui.muted}>{tr('Mỗi người tự ghi kết quả một lần. Ai đạt nhiều hơn thì thắng.')}</Text>
          </View>
        </>
      )}

      <Section title={tr('Mời bạn')} note={tr('{0}/4 người', picked.length + 1)} />
      <View style={[ui.card, { paddingVertical: 4, gap: 0 }]}>
        {friends.map((f) => (
          <Check key={f.code} on={picked.includes(f.code)} onPress={() => toggle(f.code)} title={f.name} />
        ))}
      </View>
      <Text style={ui.strong}>{tr('Hạn chơi xong')}</Text>
      <Chips options={[{ key: '24', label: tr('24 giờ') }, { key: '48', label: tr('48 giờ') }, { key: '72', label: tr('72 giờ') }]} value={hours} onChange={setHours} />
      <ErrorText text={error} />
      <Btn text={busy ? tr('Đang gửi…') : picked.length ? tr('Gửi lời thách đấu') : tr('Chọn ít nhất một người bạn')} disabled={busy || picked.length === 0} onPress={send} />
    </>
  );
}
const st = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: colors.greenSoft, borderRadius: 14, padding: 4 },
  tab: { flex: 1, minHeight: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 16, fontWeight: '800', color: colors.green },
  drill: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 8 },
});
