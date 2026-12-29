import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Gate } from '../components/social/Gate';
import { Btn, ErrorText, Footer, ui } from '../components/social/ui';
import { colors } from '../lib/theme';
import { parseRound } from '../lib/realRound.ts';

const two = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export default function RealRoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Ghi vòng chơi thật' }} />
      <Gate>
        <Form />
      </Gate>
    </>
  );
}

function Form() {
  const [course, setCourse] = useState('');
  const [date, setDate] = useState(today);
  const [tee, setTee] = useState('');
  const [count, setCount] = useState('18');
  const [custom, setCustom] = useState('');
  const [par, setPar] = useState('');
  const [mode, setMode] = useState<'holes' | 'total'>('total');
  const [total, setTotal] = useState('');
  const [strokes, setStrokes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const holes = Number(count === 'other' ? custom : count);
  const cells = Number.isInteger(holes) && holes > 0 && holes <= 18 ? holes : 0;
  const sum = strokes.slice(0, cells).reduce((n, s) => n + (Number(s) || 0), 0);
  const next = () => {
    const r = parseRound({ course, date, tee, holes, par, total, strokes: mode === 'holes' ? strokes.slice(0, cells) : null });
    if ('error' in r) return setError(r.error);
    setError(null);
    router.replace({ pathname: '/share', params: { kind: 'round', data: JSON.stringify(r.round) } });
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page}>
        <Text style={ui.muted}>Điểm do bạn tự ghi, kể cả gậy phạt. App không tính handicap chính thức từ đây.</Text>
        <Field label="Sân" value={course} onChangeText={setCourse} placeholder="Ví dụ: Long Biên" autoCapitalize="words" maxLength={60} />
        <View style={[ui.row, { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Field label="Ngày chơi" value={date} onChangeText={setDate} placeholder="29/12/2026" keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Tee (không bắt buộc)" value={tee} onChangeText={setTee} placeholder="Trắng" maxLength={20} />
          </View>
        </View>
        <Text style={ui.strong}>Số hố đã chơi</Text>
        <Chips options={[{ key: '18', label: '18 hố' }, { key: '9', label: '9 hố' }, { key: 'other', label: 'Khác' }]} value={count} onChange={setCount} />
        {count === 'other' && <Field label="Số hố (1 đến 18)" value={custom} onChangeText={setCustom} keyboardType="number-pad" maxLength={2} />}
        <Text style={ui.strong}>Cách nhập điểm</Text>
        <Chips options={[{ key: 'total', label: 'Nhập tổng gậy' }, { key: 'holes', label: 'Nhập từng hố' }]} value={mode} onChange={setMode} />
        {mode === 'total' ? (
          <Field label="Tổng số gậy" value={total} onChangeText={setTotal} keyboardType="number-pad" maxLength={3} />
        ) : (
          <>
            <View style={st.grid}>
              {Array.from({ length: cells }, (_, i) => (
                <View key={i} style={st.cell}>
                  <Text style={ui.muted}>Hố {i + 1}</Text>
                  <TextInput
                    value={strokes[i] ?? ''}
                    onChangeText={(t) => setStrokes((s) => Array.from({ length: Math.max(s.length, i + 1) }, (_, k) => (k === i ? t.replace(/\D/g, '') : (s[k] ?? ''))))}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={st.input}
                    accessibilityLabel={`Số gậy hố ${i + 1}`}
                  />
                </View>
              ))}
            </View>
            <Text style={ui.head}>Tổng {sum} gậy</Text>
          </>
        )}
        <Field label="Par của các hố đã chơi (không bắt buộc)" value={par} onChangeText={setPar} keyboardType="number-pad" maxLength={3} placeholder="72" />
        <ErrorText text={error} />
      </ScrollView>
      <Footer>
        <Btn text="Xem trước" onPress={next} />
      </Footer>
    </KeyboardAvoidingView>
  );
}
const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 62, alignItems: 'center', gap: 4 },
  input: { width: '100%', height: 50, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: '#fff', textAlign: 'center', fontSize: 20, fontWeight: '700', color: colors.ink },
});
