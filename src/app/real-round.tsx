import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chips } from '../components/Chips';
import { Field } from '../components/Field';
import { Gate } from '../components/social/Gate';
import { Btn, ErrorText, Footer, ui } from '../components/social/ui';
import { colors } from '../lib/theme';
import { parseRound } from '../lib/realRound.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const two = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export default function RealRoundScreen() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Ghi vòng chơi thật') }} />
      <Gate>
        <Form />
      </Gate>
    </>
  );
}

function Form() {
  useLang();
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
        <Text style={ui.muted}>{tr('Điểm do bạn tự ghi, kể cả gậy phạt. App không tính handicap chính thức từ đây.')}</Text>
        <Field label={tr('Sân')} value={course} onChangeText={setCourse} placeholder={tr('Ví dụ: Long Biên')} autoCapitalize="words" maxLength={60} />
        <View style={[ui.row, { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Field label={tr('Ngày chơi')} value={date} onChangeText={setDate} placeholder="29/12/2026" keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={tr('Tee (không bắt buộc)')} value={tee} onChangeText={setTee} placeholder={tr('Trắng')} maxLength={20} />
          </View>
        </View>
        <Text style={ui.strong}>{tr('Số hố đã chơi')}</Text>
        <Chips options={[{ key: '18', label: tr('18 hố') }, { key: '9', label: tr('9 hố') }, { key: 'other', label: tr('Khác') }]} value={count} onChange={setCount} />
        {count === 'other' && <Field label={tr('Số hố (1 đến 18)')} value={custom} onChangeText={setCustom} keyboardType="number-pad" maxLength={2} />}
        <Text style={ui.strong}>{tr('Cách nhập điểm')}</Text>
        <Chips options={[{ key: 'total', label: tr('Nhập tổng gậy') }, { key: 'holes', label: tr('Nhập từng hố') }]} value={mode} onChange={setMode} />
        {mode === 'total' ? (
          <Field label={tr('Tổng số gậy')} value={total} onChangeText={setTotal} keyboardType="number-pad" maxLength={3} />
        ) : (
          <>
            <View style={st.grid}>
              {Array.from({ length: cells }, (_, i) => (
                <View key={i} style={st.cell}>
                  <Text style={ui.muted}>{tr('Hố {0}', i + 1)}</Text>
                  <TextInput
                    value={strokes[i] ?? ''}
                    onChangeText={(t) => setStrokes((s) => Array.from({ length: Math.max(s.length, i + 1) }, (_, k) => (k === i ? t.replace(/\D/g, '') : (s[k] ?? ''))))}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={st.input}
                    accessibilityLabel={tr('Số gậy hố {0}', i + 1)}
                  />
                </View>
              ))}
            </View>
            <Text style={ui.head}>{tr('Tổng {0} gậy', sum)}</Text>
          </>
        )}
        <Field label={tr('Par của các hố đã chơi (không bắt buộc)')} value={par} onChangeText={setPar} keyboardType="number-pad" maxLength={3} placeholder="72" />
        <ErrorText text={error} />
      </ScrollView>
      <Footer>
        <Btn text={tr('Xem trước')} onPress={next} />
      </Footer>
    </KeyboardAvoidingView>
  );
}
const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 62, alignItems: 'center', gap: 4 },
  input: { width: '100%', height: 50, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: '#fff', textAlign: 'center', fontSize: 20, fontWeight: '700', color: colors.ink },
});
