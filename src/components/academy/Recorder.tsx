import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { dec, STRIKES, type Protocol, type SessionData, type Shot, type Unit } from '../../lib/practiceRules.ts';
import { colors, radius } from '../../lib/theme';
import { Btn, Check, ErrorText, ui } from '../social/ui';

type Props = { p: Protocol; data: SessionData; onChange: (d: SessionData) => void };
const UNIT: Record<Unit, string> = { yd: 'yard', m: 'mét' };
const num = (t: string) => {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() && Number.isFinite(n) ? n : null;
};

/** Ghi kết quả ngay tại sân, mỗi kiểu bài một cách ghi. Mọi lần chạm đều được lưu nháp */
export function Recorder(props: Props) {
  const { mode } = props.p;
  if (mode === 'log') return <Notes {...props} />;
  if (mode === 'measure') return <Measure {...props} />;
  if (mode === 'shots') return <Shots {...props} />;
  return <Marks {...props} />;
}

function Marks({ p, data, onChange }: Props) {
  const marks = p.sets.map((_, k) => data.marks?.[k] ?? []);
  const now = marks.findIndex((m, k) => m.length < p.sets[k].of);
  const put = (k: number, list: (0 | 1)[]) => onChange({ ...data, marks: marks.map((m, i) => (i === k ? list : m)) });
  const lastSet = marks.findLastIndex((m) => m.length > 0);
  return (
    <>
      {p.sets.map((s, k) => (
        <View key={s.label} style={[ui.card, k === now && st.now]}>
          <View style={st.between}>
            <Text style={ui.head}>{s.label}</Text>
            <Text style={ui.strong}>
              {marks[k].filter((m) => m === 1).length} đạt · {marks[k].length}/{s.of}
            </Text>
          </View>
          <View style={st.dots} accessibilityLabel={`${marks[k].length} trên ${s.of} lượt đã ghi`}>
            {Array.from({ length: s.of }, (_, i) => {
              const m = marks[k][i];
              return (
                <View key={i} style={[st.dot, m === 1 && { backgroundColor: colors.greenMid, borderColor: colors.greenMid }, m === 0 && { backgroundColor: '#F3D9D6', borderColor: '#D9A39D' }]}>
                  {m !== undefined && <Ionicons name={m ? 'checkmark' : 'close'} size={15} color={m ? '#fff' : '#B3261E'} />}
                </View>
              );
            })}
          </View>
        </View>
      ))}
      {now >= 0 ? (
        <View style={{ gap: 10 }}>
          {p.sets.length > 1 && <Text style={[ui.strong, { textAlign: 'center' }]}>Đang ghi: {p.sets[now].label}</Text>}
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Big text="Không đạt" icon="close" onPress={() => put(now, [...marks[now], 0])} />
            <Big good text="Đạt" icon="checkmark" onPress={() => put(now, [...marks[now], 1])} />
          </View>
        </View>
      ) : (
        <Text style={[ui.strong, { textAlign: 'center' }]}>Đã ghi đủ. Bấm Hoàn thành để xem kết quả.</Text>
      )}
      {lastSet >= 0 && <Btn small quiet icon="arrow-undo" text="Bỏ lượt vừa ghi" onPress={() => put(lastSet, marks[lastSet].slice(0, -1))} />}
    </>
  );
}

function Big({ text, icon, good = false, onPress }: { text: string; icon: 'checkmark' | 'close'; good?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.big, good && { backgroundColor: colors.greenMid, borderColor: colors.greenMid }, pressed && { opacity: 0.75 }]}>
      <Ionicons name={icon} size={32} color={good ? '#fff' : '#B3261E'} />
      <Text style={[ui.strong, good && { color: '#fff' }]}>{text}</Text>
    </Pressable>
  );
}

function Measure({ p, data, onChange }: Props) {
  const values = p.sets.map((_, k) => data.values?.[k] ?? []);
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const now = values.findIndex((v, k) => v.length < p.sets[k].of);
  const unit = data.unit ?? 'yd';
  // Bài đo khoảng còn lại ghi bằng mét, không đổi theo đơn vị của carry
  const fixed = p.unit === 'm';
  const put = (k: number, list: number[]) => onChange({ ...data, ...(fixed && { unit: 'm' }), values: values.map((v, i) => (i === k ? list : v)) });
  const add = () => {
    const n = num(text);
    if (n === null || n < 0 || n > 400) return setBad(true);
    put(now, [...values[now], n]);
    setText('');
    setBad(false);
  };
  return (
    <>
      {!fixed && <UnitSwitch unit={unit} locked={values.some((v) => v.length > 0)} onChange={(u) => onChange({ ...data, unit: u })} />}
      {p.sets.map((s, k) => (
        <View key={s.label} style={[ui.card, k === now && st.now]}>
          <View style={st.between}>
            <Text style={ui.head}>{s.label}</Text>
            <Text style={ui.strong}>
              {values[k].length}/{s.of}
            </Text>
          </View>
          {values[k].length > 0 && <Text style={ui.text}>{values[k].map(dec).join(' · ')}</Text>}
        </View>
      ))}
      {now >= 0 ? (
        <View style={[ui.card, { gap: 12 }]}>
          <Input label={`${p.sets[now].label}, ${fixed ? 'bóng dừng cách hố (mét)' : `carry (${UNIT[unit]})`}`} value={text} onChange={setText} onDone={add} />
          <ErrorText text={bad ? 'Nhập một số từ 0 đến 400.' : null} />
          <Btn text="Ghi lượt này" onPress={add} disabled={!text.trim()} />
        </View>
      ) : (
        <Text style={[ui.strong, { textAlign: 'center' }]}>Đã ghi đủ. Bấm Hoàn thành để xem kết quả.</Text>
      )}
      {values.some((v) => v.length > 0) && (
        <Btn
          small
          quiet
          icon="arrow-undo"
          text="Bỏ lượt vừa ghi"
          onPress={() => {
            const k = values.findLastIndex((v) => v.length > 0);
            put(k, values[k].slice(0, -1));
          }}
        />
      )}
    </>
  );
}

function Shots({ p, data, onChange }: Props) {
  const shots = data.shots ?? [];
  const unit = data.unit ?? 'yd';
  const good = (k: number) => shots.filter((s) => s.set === k && s.valid !== false).length;
  const [set, setSet] = useState<number | null>(null);
  // Tự chuyển sang mốc còn thiếu ít nhất, để đổi mục tiêu sau mỗi cú
  const now = set ?? p.sets.reduce((best, s, k) => (good(k) < s.of && (best < 0 || good(k) < good(best)) ? k : best), -1);
  const [carry, setCarry] = useState('');
  const [side, setSide] = useState('');
  const [left, setLeft] = useState(false);
  const [strike, setStrike] = useState<string>();
  const [club, setClub] = useState('');
  const [guess, setGuess] = useState(false);
  const [why, setWhy] = useState('');
  const [skip, setSkip] = useState(false);
  // Phần ít dùng thu gọn, để nút ghi luôn gần ô nhập khi đang tập
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const c = num(carry);
    const s = side.trim() ? num(side) : undefined;
    if (c === null || c < 0 || c > 400) return setError('Nhập carry từ 0 đến 400.');
    if (s === null || (s !== undefined && (s < 0 || s > 200))) return setError('Độ lệch cần từ 0 đến 200, để trống nếu không đo.');
    if (skip && why.trim().length < 3) return setError('Ghi ngắn lý do không tính cú này.');
    const shot: Shot = { set: now, carry: c, source: guess ? 'estimated' : 'measured', ...(s !== undefined && { side: left ? -s : s }), ...(strike && { strike }), ...(club.trim() && { club: club.trim().slice(0, 20) }), ...(skip && { valid: false, why: why.trim().slice(0, 80) }) };
    onChange({ ...data, unit, shots: [...shots, shot] });
    setCarry('');
    setSide('');
    setStrike(undefined);
    setSkip(false);
    setWhy('');
    setSet(null);
    setError(null);
  };
  return (
    <>
      <UnitSwitch unit={unit} locked={shots.length > 0} onChange={(u) => onChange({ ...data, unit: u })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {p.sets.map((s, k) => (
          <Pressable key={s.label} onPress={() => setSet(k)} disabled={good(k) >= s.of} accessibilityRole="button" accessibilityState={{ selected: k === now }} style={[st.target, k === now && { backgroundColor: colors.green, borderColor: colors.green }]}>
            <Text style={[ui.strong, k === now && { color: '#fff' }]}>{s.label}</Text>
            <Text style={[ui.muted, k === now && { color: '#D7EBDD' }]}>
              {good(k)}/{s.of} cú
            </Text>
          </Pressable>
        ))}
      </View>
      {now >= 0 ? (
        <View style={[ui.card, { gap: 14 }]}>
          <Input label={`Carry (${UNIT[unit]}), tới chỗ bóng chạm đất đầu tiên`} value={carry} onChange={setCarry} onDone={add} />
          <View style={{ gap: 8 }}>
            <Input label={`Lệch ngang (${UNIT[unit]}), không bắt buộc`} value={side} onChange={setSide} onDone={add} />
            <Pick options={['Lệch trái', 'Lệch phải']} value={left ? 'Lệch trái' : 'Lệch phải'} onPick={(v) => setLeft(v === 'Lệch trái')} />
          </View>
          <ErrorText text={error} />
          <Btn text="Ghi cú này" onPress={add} disabled={!carry.trim()} />
          <Btn small quiet icon={more ? 'chevron-up' : 'chevron-down'} text="Điểm chạm, gậy, cú không tính" onPress={() => setMore(!more)} />
          {more && (
            <>
              <View style={{ gap: 8 }}>
                <Text style={ui.strong}>Điểm chạm bóng, không bắt buộc</Text>
                <Pick options={[...STRIKES]} value={strike} onPick={(v) => setStrike(v === strike ? undefined : v)} />
              </View>
              <Input label="Gậy, không bắt buộc" value={club} onChange={setClub} words />
              <Check on={guess} title="Carry này ước lượng bằng mắt" note="Vẫn được lưu, nhưng cả phiên sẽ không tính là đạt mức đo." onPress={() => setGuess(!guess)} />
              <Check on={skip} title="Không tính cú này" onPress={() => setSkip(!skip)} />
              {skip && <Input label="Lý do, ví dụ bóng hỏng hoặc bị người khác làm gián đoạn" value={why} onChange={setWhy} words />}
            </>
          )}
        </View>
      ) : (
        <Text style={[ui.strong, { textAlign: 'center' }]}>Đã ghi đủ. Bấm Hoàn thành để xem kết quả.</Text>
      )}
      {shots.length > 0 && <ShotList p={p} data={data} onUndo={() => onChange({ ...data, shots: shots.slice(0, -1) })} />}
    </>
  );
}

export function ShotList({ p, data, onUndo }: { p: Protocol; data: SessionData; onUndo?: () => void }) {
  const u = data.unit ?? 'yd';
  return (
    <View style={ui.card}>
      <Text style={ui.head}>Các cú đã ghi</Text>
      {(data.shots ?? []).map((s, i) => (
        <Text key={i} style={[ui.text, s.valid === false && { color: colors.muted }]}>
          {i + 1}. {p.sets[s.set].label}: carry {dec(s.carry)} {u}
          {s.side ? `, lệch ${s.side < 0 ? 'trái' : 'phải'} ${dec(Math.abs(s.side))}` : s.side === 0 ? ', thẳng' : ''}
          {s.strike ? `, ${s.strike.toLowerCase()}` : ''}
          {s.club ? `, ${s.club}` : ''}
          {s.source === 'estimated' ? ', ước lượng' : ''}
          {s.valid === false ? `. Không tính: ${s.why}` : ''}
        </Text>
      ))}
      {onUndo && <Btn small quiet icon="arrow-undo" text="Bỏ cú vừa ghi" onPress={onUndo} />}
    </View>
  );
}

function Notes({ data, onChange }: Props) {
  return (
    <View style={ui.card}>
      <Text style={ui.head}>Kết luận của bạn</Text>
      <TextInput
        value={data.notes ?? ''}
        onChangeText={(notes) => onChange({ ...data, notes })}
        multiline
        maxLength={3000}
        placeholder="Ví dụ: hay mất gậy ở cú tee hố hẹp, tập bài hành lang 40 m trong 2 tuần, đo lại ngày 15/1"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Kết luận của bạn"
        style={[st.input, { minHeight: 180, textAlignVertical: 'top', paddingTop: 12 }]}
      />
    </View>
  );
}

function UnitSwitch({ unit, locked, onChange }: { unit: Unit; locked: boolean; onChange: (u: Unit) => void }) {
  if (locked) return <Text style={ui.muted}>Phiên này ghi bằng {UNIT[unit]}. App tự đổi sang đơn vị của bài khi chấm.</Text>;
  return <Pick options={['Ghi bằng yard', 'Ghi bằng mét']} value={unit === 'yd' ? 'Ghi bằng yard' : 'Ghi bằng mét'} onPick={(v) => onChange(v === 'Ghi bằng yard' ? 'yd' : 'm')} />;
}
export function Pick({ options, value, onPick }: { options: string[]; value?: string; onPick: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onPick(o)} accessibilityRole="radio" accessibilityState={{ checked: o === value }} style={[st.pick, o === value && { backgroundColor: colors.green }]}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: o === value ? '#fff' : colors.green }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}
function Input({ label, value, onChange, onDone, words = false }: { label: string; value: string; onChange: (t: string) => void; onDone?: () => void; words?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={ui.strong}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} onSubmitEditing={onDone} keyboardType={words ? 'default' : 'decimal-pad'} accessibilityLabel={label} style={[st.input, !words && { fontSize: 24, fontWeight: '700' }]} />
    </View>
  );
}

const st = StyleSheet.create({
  now: { borderColor: colors.green, borderWidth: 2 },
  between: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#B9C2BB', alignItems: 'center', justifyContent: 'center' },
  big: { flex: 1, minHeight: 96, borderRadius: radius, borderWidth: 1.5, borderColor: '#D9A39D', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 4 },
  target: { flexGrow: 1, minHeight: 60, borderRadius: radius, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, justifyContent: 'center' },
  pick: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: colors.greenSoft },
  input: { minHeight: 52, borderWidth: 1, borderColor: '#B9C2BB', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 16, color: colors.ink },
});
