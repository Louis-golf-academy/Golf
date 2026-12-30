import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { openItem, SessionRow, TONE } from '../../components/academy/parts';
import { Recorder, ShotList } from '../../components/academy/Recorder';
import { Btn, Footer, Section, ui } from '../../components/social/ui';
import { useAcademy } from '../../lib/academy';
import { byNewest, type Session } from '../../lib/academyRules.ts';
import { confirmDestructive } from '../../lib/confirm';
import { dec, needText, practiceResult, VERDICT } from '../../lib/practiceRules.ts';
import { errorText } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function SessionScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessions, ready } = useAcademy();
  // Phiên bị tách ra vì xung đột mang mã mới, tìm theo giờ bắt đầu
  const [first] = useState(() => sessions[id]);
  const s = sessions[id] ?? Object.values(sessions).find((x) => first && x.split && x.started === first.started);
  if (!s) return <Text style={[ui.text, { padding: 24 }]}>{ready ? tr('Phiên tập này không còn.') : tr('Đang mở…')}</Text>;
  return s.status === 'completed' ? <Done s={s} /> : <Recording s={s} />;
}

/** Nói đúng trạng thái: đang nằm trên máy hay đã lên tài khoản */
function SyncLine({ s }: { s: Session }) {
  useLang();
  const { retry } = useAcademy();
  return (
    <View style={{ gap: 8 }}>
      <View style={ui.row} accessibilityLiveRegion="polite">
        <Ionicons name={s.pending ? 'phone-portrait-outline' : 'cloud-done-outline'} size={18} color={s.pending ? '#8A5200' : colors.greenMid} />
        <Text style={[ui.muted, { flex: 1 }]}>{s.error ? tr('Máy chủ chưa nhận: {0} Kết quả vẫn ở trên máy này.', errorText(s.error)) : s.pending ? tr('Đã lưu trên máy, đang chờ gửi lên tài khoản') : tr('Đã lưu vào tài khoản')}</Text>
      </View>
      {s.error && <Btn small quiet text={tr('Gửi lại')} onPress={() => retry(s.id)} />}
      {s.split && <Text style={ui.muted}>{tr('Phiên này được tách riêng vì máy khác đã ghi tiếp phiên cũ. Cả hai đều còn.')}</Text>}
    </View>
  );
}

function Recording({ s }: { s: Session }) {
  useLang();
  const { edit } = useAcademy();
  const now = practiceResult(s.protocol, s.data);
  const finish = () => {
    if (now.verdict !== 'insufficient') return edit(s.id, s.data, 'completed');
    confirmDestructive(tr('Kết thúc sớm?'), tr('Bạn chưa ghi đủ số lượt nên kết quả sẽ là "Chưa đủ dữ liệu". Bạn có thể rời màn hình này và quay lại ghi tiếp sau.'), tr('Kết thúc'), () => edit(s.id, s.data, 'completed'));
  };
  const drop = () =>
    confirmDestructive(tr('Hủy phiên tập?'), tr('Những lượt đã ghi trong phiên này sẽ mất.'), tr('Hủy phiên'), () => {
      edit(s.id, s.data, 'abandoned');
      router.back();
    });
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Đang tập') }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page}>
        <Text style={ui.big}>{s.title}</Text>
        <Text style={ui.muted}>{needText(s.protocol)}</Text>
        <Recorder p={s.protocol} data={s.data} onChange={(d) => edit(s.id, d)} />
        <SyncLine s={s} />
        <Btn small quiet danger text={tr('Hủy phiên này')} onPress={drop} />
      </ScrollView>
      <Footer>
        <Btn text={tr('Hoàn thành')} onPress={finish} disabled={s.protocol.mode === 'log' ? now.verdict === 'insufficient' : !now.n} />
      </Footer>
    </View>
  );
}

function Done({ s }: { s: Session }) {
  useLang();
  const { sessions, byId } = useAcademy();
  const r = s.result ?? practiceResult(s.protocol, s.data);
  const tone = TONE[r.verdict];
  const v = VERDICT[r.verdict];
  const p = s.protocol;
  const older = byNewest(sessions).filter((x) => x.drill === s.drill && x.id !== s.id && x.status === 'completed');
  // Chỉ so khi cùng cách đo và cả hai lần đều đủ số lượt
  const before = older.find((x) => x.started < s.started && x.v === s.v && x.result?.hit !== undefined && x.result.verdict !== 'insufficient');
  const drill = byId.get(s.drill);
  const parent = drill?.parent ? byId.get(drill.parent) : undefined;
  const gap = before && r.hit !== undefined ? r.hit - before.result!.hit! : 0;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Kết quả') }} />
      <ScrollView contentContainerStyle={ui.page}>
        <View style={[ui.card, { backgroundColor: tone.bg, alignItems: 'center', paddingVertical: 24 }]}>
          <Ionicons name={tone.icon} size={44} color={tone.ink} />
          <Text style={[ui.big, { color: tone.ink }]}>{v.label}</Text>
          {r.hit !== undefined && (
            <Text style={ui.big}>
              {r.hit}/{r.n}
            </Text>
          )}
          <Text style={[ui.text, { textAlign: 'center' }]}>{v.note}</Text>
        </View>
        <Text style={ui.strong}>{s.title}</Text>
        <Text style={ui.muted}>{needText(p)}</Text>
        {before && r.verdict !== 'insufficient' && r.hit !== undefined && <Text style={ui.text}>{gap === 0 ? tr('Bằng lần trước.') : tr('{0} lần trước {1} lượt (lần trước {2}/{3}).', gap > 0 ? tr('Hơn') : tr('Kém'), Math.abs(gap), before.result!.hit, before.result!.n)}</Text>}
        {!!r.sets?.length && (r.sets.length > 1 || p.mode === 'measure') && (
          <View style={ui.card}>
            {r.sets.map((x, k) => (
              <View key={p.sets[k].label}>
                <Text style={ui.strong}>
                  {p.sets[k].label}: {x.hit === undefined ? tr('{0}/{1} lượt', x.n, p.sets[k].of) : tr('{0}/{1} đạt', x.hit, x.n)}
                </Text>
                {x.mid != null && (
                  <Text style={ui.muted}>{tr('Trung vị {0} {1}{2}{3}', dec(x.mid), p.unit, x.min != null ? tr(', từ {0} đến {1}', dec(x.min), dec(x.max!)) : '', x.side != null && x.side !== 0 ? tr(', lệch {0} {1} {2}', x.side < 0 ? tr('trái') : tr('phải'), dec(Math.abs(x.side)), p.unit) : '')}</Text>
                )}
              </View>
            ))}
          </View>
        )}
        {p.mode === 'shots' && <ShotList p={p} data={s.data} />}
        {!!s.data.notes && (
          <View style={ui.card}>
            <Text style={ui.text}>{s.data.notes}</Text>
          </View>
        )}
        <SyncLine s={s} />
        {parent && r.verdict !== 'pass' && <Btn quiet icon="book-outline" text={tr('Xem lại bài học')} onPress={() => openItem(parent)} />}
        {older.length > 0 && (
          <View>
            <Section title={tr('Các lần khác')} />
            {older.slice(0, 5).map((x) => (
              <SessionRow key={x.id} s={x} />
            ))}
          </View>
        )}
      </ScrollView>
      <Footer>
        <Btn text={tr('Xong')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/practice'))} />
      </Footer>
    </View>
  );
}
