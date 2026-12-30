import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SearchBox } from '../components/academy/parts';
import { Chips } from '../components/Chips';
import { Btn, Check, ErrorText, ui } from '../components/social/ui';
import { useAcademy } from '../lib/academy';
import { filterItems, itemLabel, TYPE_NAMES, type Catalog, type Item, type ItemType } from '../lib/academyRules.ts';
import { confirmDestructive } from '../lib/confirm';
import { canPick, pickText } from '../lib/pickFile';
import { TRACKS } from '../lib/practiceRules.ts';
import { useAction, useLoad } from '../lib/social';
import { rpc, SocialError } from '../lib/socialApi';
import { colors, radius } from '../lib/theme';

const load = () => rpc<Catalog>('academy_catalog', { p_review: true });
const CHUNK = 15;
type State = 'draft' | 'changed' | 'live';
export const stateOf = (i: Pick<Item, 'v' | 'live'>): State => (i.live == null ? 'draft' : i.live === i.v ? 'live' : 'changed');
const STATES = [
  { key: 'all', label: 'Mọi trạng thái' },
  { key: 'draft', label: 'Chưa duyệt' },
  { key: 'changed', label: 'Có bản sửa mới' },
  { key: 'live', label: 'Đang dùng' },
];
const TYPES = [{ key: 'all', label: 'Mọi loại' }, ...Object.entries(TYPE_NAMES).map(([key, label]) => ({ key, label }))];
const LEVELS = [{ key: 'all', label: 'Mọi cấp độ' }, ...TRACKS.map((t) => ({ key: t.key as string, label: t.label }))];

/** Duyệt giáo trình: học viên chỉ thấy mục đã duyệt. Quyền do database kiểm tra */
export default function AdminContent() {
  const from = useLoad(load);
  const { refresh } = useAcademy();
  const { busy, error, run } = useAction();
  const [state, setState] = useState('all');
  const [type, setType] = useState('all');
  const [level, setLevel] = useState('all');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const items = useMemo(() => from.data?.items ?? [], [from.data]);
  const list = useMemo(
    () => filterItems(items, { types: type === 'all' ? null : [type as ItemType], level, skill: 'all', q, saved: false }, {}).filter((i) => (state === 'all' || stateOf(i) === state) && (!mine || !!i.suggested?.length)),
    [items, type, level, q, state, mine],
  );
  const waiting = list.filter((i) => stateOf(i) !== 'live');
  const count = (s: State) => items.filter((i) => stateOf(i) === s).length;

  const reload = async () => {
    await from.reload();
    refresh();
  };
  const approve = () =>
    confirmDestructive('Duyệt các mục đang hiện?', `${waiting.length} mục đang lọc sẽ hiện ngay cho học viên. Chỉ bấm khi bạn đã xem hết các mục này.`, `Duyệt ${waiting.length} mục`, () =>
      run(async () => {
        const skipped = await rpc<string[]>('admin_content_approve', { p_items: waiting.map((i) => ({ id: i.id, v: i.v })), p_reason: 'Duyệt theo nhóm' });
        setNote(skipped.length ? `Đã duyệt ${waiting.length - skipped.length} mục. ${skipped.length} mục vừa có bản sửa mới nên chưa duyệt.` : `Đã duyệt ${waiting.length} mục.`);
        await reload();
      }),
    );
  const upload = () =>
    run(async () => {
      const text = await pickText();
      if (!text) return;
      let all: unknown;
      try {
        all = JSON.parse(text);
      } catch {
        all = null;
      }
      if (!Array.isArray(all)) throw new SocialError('BAD_INPUT');
      let changed = 0;
      for (let n = 0; n < all.length; n += CHUNK) {
        setNote(`Đang nạp ${n}/${all.length}…`);
        changed += await rpc<number>('admin_content_import', { p_items: all.slice(n, n + CHUNK), p_from: n });
      }
      setNote(`Đã nạp ${all.length} mục, ${changed} mục mới hoặc có thay đổi. Tất cả đang chờ duyệt.`);
      await reload();
    });

  if (from.code === 'ADMIN') return <Text style={[ui.text, { padding: 24, textAlign: 'center' }]}>Chỉ tài khoản quản trị xem được trang này.</Text>;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Duyệt giáo trình' }} />
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 760, alignSelf: 'center' }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={ui.card}>
              <View style={{ flexDirection: 'row' }}>
                <Stat n={count('live')} label="Đang dùng" />
                <Stat n={count('draft')} label="Chưa duyệt" />
                <Stat n={count('changed')} label="Có bản sửa" />
              </View>
              <Check
                on={!!from.data?.membersOnly}
                title="Chỉ thành viên xem được từ Break 100 trở lên"
                note="Newbie luôn miễn phí. Hạn thành viên đặt ở trang Tài khoản đăng ký."
                onPress={() =>
                  run(async () => {
                    await rpc('admin_members_only', { p_on: !from.data?.membersOnly });
                    await reload();
                  })
                }
              />
              {canPick ? <Btn small quiet icon="cloud-upload-outline" text="Nạp file giáo trình" disabled={busy} onPress={upload} /> : <Text style={ui.muted}>Nạp file giáo trình trên bản web.</Text>}
              {!!note && (
                <Text style={ui.text} accessibilityLiveRegion="polite">
                  {note}
                </Text>
              )}
              <ErrorText text={error ?? from.error} />
            </View>
            <SearchBox value={q} onChange={setQ} placeholder="Tìm theo mã hoặc tên" />
            <View>
              <Chips options={STATES} value={state} onChange={setState} />
              <Chips options={TYPES} value={type} onChange={setType} />
              <Chips options={LEVELS} value={level} onChange={setLevel} />
              <Check on={mine} title="Chỉ mục có phần Claude soạn thêm" note="Phương án tình huống, bài liên quan, cách đo bài tập" onPress={() => setMine(!mine)} />
            </View>
            <Text style={ui.strong}>{from.loading && !from.data ? 'Đang tải…' : `${list.length} mục`}</Text>
            {waiting.length > 0 && <Btn quiet icon="checkmark-done" text={`Duyệt ${waiting.length} mục đang hiện`} disabled={busy} onPress={approve} />}
            <View />
          </View>
        }
        renderItem={({ item: i }) => {
          const s = stateOf(i);
          return (
            <Pressable onPress={() => router.push({ pathname: '/review/[id]', params: { id: i.id } })} accessibilityRole="button" style={({ pressed }) => [st.row, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={ui.muted}>
                  {i.id} · {itemLabel(i)}
                </Text>
                <Text style={ui.strong}>{i.title}</Text>
                <Text style={[st.state, { color: s === 'live' ? colors.greenMid : '#8A5200' }]}>{STATES.find((x) => x.key === s)!.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={ui.big}>{n}</Text>
      <Text style={ui.muted}>{label}</Text>
    </View>
  );
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 8 },
  state: { fontSize: 14, lineHeight: 19, fontWeight: '700' },
});
