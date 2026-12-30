import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SearchBox } from '../components/academy/parts';
import { Chips } from '../components/Chips';
import { Btn, Check, ErrorText, ui } from '../components/social/ui';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';
import { useAcademy } from '../lib/academy';
import { filterItems, itemLabel, type Catalog } from '../lib/academyRules.ts';
import { confirmDestructive } from '../lib/confirm';
import { coverage, l10nState, type L10nState, type Row } from '../lib/l10nAdmin.ts';
import { canPick, pickText } from '../lib/pickFile';
import { useAction, useLoad } from '../lib/social';
import { rpc, SocialError } from '../lib/socialApi';
import { colors, radius } from '../lib/theme';

const LOCALE = 'en';
const CHUNK = 15;
type Stats = { users: Record<string, number>; events: Record<string, number>; plays: Record<string, number> };
type Loaded = { catalog: Catalog; enabled: boolean; rows: Record<string, Row>; stats: Stats };
const load = async (): Promise<Loaded> => {
  const [catalog, list, stats] = await Promise.all([
    rpc<Catalog>('academy_catalog', { p_review: true }),
    rpc<{ enabled: boolean; items: Record<string, Row> }>('admin_l10n_list', { p_locale: LOCALE }),
    rpc<Stats>('admin_l10n_stats'),
  ]);
  return { catalog, enabled: list.enabled, rows: list.items, stats };
};
const STATES: { key: string; label: string }[] = [
  { key: 'all', get label() { return tr('Mọi trạng thái'); } },
  { key: 'missing', get label() { return tr('Chưa dịch'); } },
  { key: 'stale', get label() { return tr('Bản gốc đã đổi'); } },
  { key: 'draft', get label() { return tr('Chờ duyệt'); } },
  { key: 'live', get label() { return tr('Đang dùng'); } },
  { key: 'issues', get label() { return tr('Có báo lỗi'); } },
];
export const stateLabel = (s: L10nState) => STATES.find((x) => x.key === s)!.label;
const sum = (o: Record<string, number>, ok: (k: string) => boolean) => Object.entries(o).reduce((n, [k, v]) => n + (ok(k) ? v : 0), 0);

/** Duyệt bản dịch giáo trình. Quyền do database kiểm tra */
export default function AdminTranslations() {
  useLang();
  const from = useLoad(load);
  const { refresh } = useAcademy();
  const { busy, error, run } = useAction();
  const [state, setState] = useState('all');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const { data } = from;
  const list = useMemo(
    () => (data ? filterItems(data.catalog.items, { types: null, level: 'all', skill: 'all', q, saved: false }, {}).filter((i) => state === 'all' || (state === 'issues' ? !!data.rows[i.id]?.issues : l10nState(data.rows[i.id]) === state)) : []),
    [data, q, state],
  );
  const waiting = data ? list.filter((i) => l10nState(data.rows[i.id]) === 'draft') : [];
  const count = (s: L10nState) => (data ? data.catalog.items.filter((i) => l10nState(data.rows[i.id]) === s).length : 0);
  const cover = coverage(data?.rows ?? {});
  const vnPlays = sum(data?.stats.plays ?? {}, (k) => k.startsWith('VN/'));

  const reload = async () => {
    await from.reload();
    refresh();
  };
  const approve = () =>
    confirmDestructive(tr('Duyệt các bản dịch đang hiện?'), tr('{0} bản dịch đang lọc sẽ hiện cho học viên chọn tiếng Anh.', waiting.length), tr('Duyệt {0} bản dịch', waiting.length), () =>
      run(async () => {
        const skipped = await rpc<string[]>('admin_l10n_approve', { p_locale: LOCALE, p_items: waiting.map((i) => ({ id: i.id, v: data!.rows[i.id].v })), p_reason: tr('Duyệt theo nhóm') });
        setNote(tr('Đã duyệt {0} bản dịch, bỏ qua {1}.', waiting.length - skipped.length, skipped.length));
        await reload();
      }),
    );
  const upload = () =>
    run(async () => {
      const text = await pickText();
      if (!text) return;
      let file: { locale?: string; items?: unknown[] } | null = null;
      try {
        file = JSON.parse(text);
      } catch {}
      if (file?.locale !== LOCALE || !Array.isArray(file.items)) throw new SocialError('BAD_INPUT');
      const all = file.items;
      const got = { added: 0, same: 0, kept: 0, changed: [] as string[], unknown: [] as string[] };
      for (let n = 0; n < all.length; n += CHUNK) {
        setNote(tr('Đang nạp {0}/{1}…', n, all.length));
        const r = await rpc<typeof got>('admin_l10n_import', { p_locale: LOCALE, p_items: all.slice(n, n + CHUNK) });
        got.added += r.added;
        got.same += r.same;
        got.kept += r.kept;
        got.changed.push(...r.changed);
        got.unknown.push(...r.unknown);
      }
      const odd = [...got.changed, ...got.unknown];
      setNote(
        [
          tr('Đã nạp {0} bản dịch mới, đang chờ duyệt. {1} mục không đổi, {2} mục giữ bản bạn đã sửa tay.', got.added, got.same, got.kept),
          odd.length ? tr('{0} mục không khớp giáo trình trên máy chủ nên chưa nạp: {1}', odd.length, odd.slice(0, 12).join(', ') + (odd.length > 12 ? '…' : '')) : '',
        ].filter(Boolean).join(' '),
      );
      await reload();
    });
  const toggle = () => {
    const go = () =>
      run(async () => {
        await rpc('admin_l10n_switch', { p_locale: LOCALE, p_on: !data!.enabled });
        await reload();
      });
    if (data!.enabled) confirmDestructive(tr('Tắt tiếng Anh cho mọi người?'), tr('Người đang dùng tiếng Anh sẽ thấy tiếng Việt khi mở lại app. Lựa chọn của họ vẫn được giữ, mở lại lúc nào cũng được.'), tr('Tắt tiếng Anh'), go);
    else go();
  };

  if (from.code === 'ADMIN') return <Text style={[ui.text, { padding: 24, textAlign: 'center' }]}>{tr('Chỉ tài khoản quản trị xem được trang này.')}</Text>;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: tr('Bản dịch tiếng Anh') }} />
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, width: '100%', maxWidth: 760, alignSelf: 'center' }}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            <View style={ui.card}>
              {data && (
                <>
                  <Text style={ui.big}>{cover.percent}%</Text>
                  <Text style={ui.text}>{tr('{0}/{1} mục đang dùng đã có tiếng Anh. Mục còn lại hiện nguyên bản tiếng Việt, có ghi chú.', cover.done, cover.all)}</Text>
                  <Text style={ui.muted}>
                    {(['draft', 'stale', 'missing'] as const).map((s) => `${stateLabel(s)}: ${count(s)}`).join(' · ')}
                  </Text>
                  <Check on={data.enabled} title={tr('Cho phép dùng tiếng Anh')} note={tr('Tắt khi bản dịch có lỗi lớn. Tiếng Việt luôn dùng được.')} onPress={() => !busy && toggle()} />
                  <Text style={ui.muted}>
                    {tr('Tài khoản đã chọn tiếng Anh: {0}. Chọn tiếng Việt: {1}.', sum(data.stats.users, (k) => k.endsWith('/en')), sum(data.stats.users, (k) => k.endsWith('/vi')))}
                    {vnPlays > 0 ? ` ${tr('Người chọn Việt Nam mở {0} video trong 30 ngày, {1}% là video trong nước.', vnPlays, Math.round((sum(data.stats.plays, (k) => k === 'VN/local') / vnPlays) * 100))}` : ''}
                  </Text>
                </>
              )}
              {canPick ? <Btn small quiet icon="cloud-upload-outline" text={tr('Nạp file bản dịch')} disabled={busy || !data} onPress={upload} /> : <Text style={ui.muted}>{tr('Nạp file bản dịch trên bản web.')}</Text>}
              {!!note && (
                <Text style={ui.text} accessibilityLiveRegion="polite">
                  {note}
                </Text>
              )}
              <ErrorText text={error ?? from.error} />
            </View>
            <SearchBox value={q} onChange={setQ} placeholder={tr('Tìm theo mã hoặc tên')} />
            <Chips options={STATES} value={state} onChange={setState} />
            <Text style={ui.strong}>{from.loading && !data ? tr('Đang tải…') : tr('{0} mục', list.length)}</Text>
            {waiting.length > 0 && <Btn quiet icon="checkmark-done" text={tr('Duyệt {0} bản dịch đang hiện', waiting.length)} disabled={busy} onPress={approve} />}
            <View />
          </View>
        }
        renderItem={({ item: i }) => {
          const r = data!.rows[i.id];
          const s = l10nState(r);
          return (
            <Pressable onPress={() => router.push({ pathname: '/translation/[id]', params: { id: i.id } })} accessibilityRole="button" style={({ pressed }) => [st.row, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={ui.muted}>
                  {i.id} · {itemLabel(i)}
                </Text>
                <Text style={ui.strong}>{i.title}</Text>
                <Text style={[st.state, { color: s === 'live' ? colors.greenMid : s === 'stale' ? '#B3261E' : '#8A5200' }]}>
                  {stateLabel(s)}
                  {r?.issues ? ` · ${tr('{0} báo lỗi', r.issues)}` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 8 },
  state: { fontSize: 14, lineHeight: 19, fontWeight: '700' },
});
