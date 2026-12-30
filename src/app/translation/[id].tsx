import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Btn, ErrorText, LoadPage, ui } from '../../components/social/ui';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';
import { useAcademy, type FullItem } from '../../lib/academy';
import { l10nState, type Row } from '../../lib/l10nAdmin.ts';
import { checkTexts, textsOf, withTexts, type Problem, type Texts } from '../../lib/l10nTexts.ts';
import { useAction, useLoad } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { dateText } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { stateLabel } from '../admin-translations';
import { Preview } from '../review/[id]';

const LOCALE = 'en';
type Log = { v: number | null; action: string; reason: string; at: string };
type Draft = { v: number; live: number | null; sv: number; edited: boolean; texts: Texts; log: Log[] };
type Data = { item: FullItem; mine: Draft | null; row: Row };
/** Các câu của một mục, xếp như trong bài */
const sourceOf = (i: FullItem) => textsOf({ title: i.title, summary: i.summary, ...i.body });
const apply = (i: FullItem, texts: Texts): FullItem => {
  const { title, summary, ...body } = withTexts({ title: i.title, summary: i.summary, ...i.body }, texts);
  return { ...i, title, summary, body };
};
const WHY: Record<Problem['kind'], string> = {
  get missing() { return tr('Chưa có bản dịch'); },
  get extra() { return tr('Câu này không còn trong bản gốc'); },
  get vietnamese() { return tr('Còn chữ tiếng Việt'); },
  get number() { return tr('Con số khác bản gốc'); },
  get token() { return tr('Thiếu chỗ điền dạng {0}', '{…}'); },
  get long() { return tr('Dài hơn nhiều so với bản gốc'); },
};

export default function Translation() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(async (): Promise<Data> => {
    const [item, mine, list] = await Promise.all([
      rpc<FullItem>('academy_item', { p_id: id, p_review: true }),
      rpc<Draft | null>('admin_l10n_item', { p_id: id, p_locale: LOCALE }),
      rpc<{ items: Record<string, Row> }>('admin_l10n_list', { p_locale: LOCALE }),
    ]);
    return { item, mine, row: list.items[id] };
  }, [id]);
  const from = useLoad(load);
  const { refresh } = useAcademy();
  const { busy, error, run } = useAction();
  const [edit, setEdit] = useState<Texts | null>(null);
  const [reason, setReason] = useState('');
  const [taking, setTaking] = useState(false);
  const d = from.data;
  const source = useMemo(() => (d ? sourceOf(d.item) : {}), [d]);
  const texts = edit ?? d?.mine?.texts ?? {};
  // Câu không còn trong bản gốc thì bỏ khi lưu; hình đã đổi chữ thì giữ
  const kept = Object.fromEntries(Object.entries(texts).filter(([p]) => p in source || p.endsWith('.src')));
  const problems = d ? checkTexts(source, texts) : [];
  const state = l10nState(d?.row);
  const act = (name: string, args: Record<string, unknown>) =>
    run(async () => {
      await rpc(name, args);
      setEdit(null);
      setTaking(false);
      setReason('');
      await from.reload();
      refresh();
    });
  const save = () => act('admin_l10n_save', { p_id: id, p_locale: LOCALE, p_version: d!.mine?.v ?? 0, p_sv: d!.item.v, p_texts: kept });
  const older = [...new Set((d?.mine?.log ?? []).filter((l) => l.action === 'approve' && l.v != null && l.v !== d!.row.live).map((l) => l.v!))].slice(0, 3);
  const blocked = problems.some((p) => p.kind === 'missing');

  const footer = !d ? undefined : edit ? (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn quiet text={tr('Bỏ sửa')} onPress={() => setEdit(null)} />
      <View style={{ flex: 1 }}>
        <Btn text={tr('Lưu bản sửa')} disabled={busy || blocked} onPress={save} />
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn quiet icon="create-outline" text={d.mine ? tr('Sửa chữ') : tr('Tự dịch')} onPress={() => setEdit({ ...texts })} />
      <View style={{ flex: 1 }}>{state === 'draft' ? <Btn icon="checkmark" text={tr('Duyệt')} disabled={busy} onPress={() => act('admin_l10n_approve', { p_locale: LOCALE, p_items: [{ id, v: d.mine!.v }] })} /> : <Btn text={tr('Xong')} onPress={() => router.back()} />}</View>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: tr('{0}, tiếng Anh', id) }} />
      <LoadPage from={from} footer={footer}>
        {({ item, mine, row }) => (
          <>
            <ErrorText text={error} />
            <View style={ui.card}>
              <Text style={ui.strong}>{stateLabel(state)}</Text>
              {state === 'stale' && <Text style={ui.text}>{tr('Bản tiếng Việt đã sửa sau khi dịch, nên học viên đang thấy bản tiếng Việt. Hãy soát lại từng câu rồi lưu và duyệt.')}</Text>}
              {state === 'missing' && <Text style={ui.text}>{tr('Học viên chọn tiếng Anh đang thấy bản tiếng Việt của mục này.')}</Text>}
              {!!row.issues && <Text style={ui.text}>{tr('{0} người dùng báo bản dịch chưa đúng.', row.issues)}</Text>}
              {mine && <Text style={ui.muted}>{problems.length ? tr('{0} chỗ cần xem lại, ghi ngay dưới câu.', problems.length) : tr('Kiểm tra tự động: đủ câu, đúng số, không còn tiếng Việt.')}</Text>}
            </View>
            {Object.entries(source).map(([p, s]) => (
              <View key={p} style={[ui.card, { gap: 6 }]}>
                <Text style={ui.muted}>{s}</Text>
                {edit ? (
                  <TextInput value={edit[p] ?? ''} onChangeText={(t) => setEdit({ ...edit, [p]: t })} multiline accessibilityLabel={s} style={{ minHeight: 48 + 23 * Math.ceil((edit[p] ?? s).length / 42), borderWidth: 1, borderColor: '#B9C2BB', borderRadius: 10, backgroundColor: '#fff', padding: 12, fontSize: 16, lineHeight: 23, color: colors.ink, textAlignVertical: 'top' }} />
                ) : (
                  !!texts[p] && <Text style={ui.text}>{texts[p]}</Text>
                )}
                {(mine || edit) && problems.filter((x) => x.path === p).map((x) => (
                  <Text key={x.kind} style={{ color: '#B3261E', fontSize: 14, lineHeight: 19 }}>{WHY[x.kind]}</Text>
                ))}
              </View>
            ))}
            {!edit && mine && state !== 'stale' && (
              <>
                <Text style={ui.head}>{tr('Xem thử')}</Text>
                <Preview item={apply(item, texts)} />
              </>
            )}
            {!edit && row.live !== null && !taking && <Btn small quiet danger text={tr('Gỡ hoặc quay về bản trước')} onPress={() => setTaking(true)} />}
            {taking && (
              <View style={ui.card}>
                <Text style={ui.strong}>{tr('Lý do gỡ')}</Text>
                <TextInput value={reason} onChangeText={setReason} accessibilityLabel={tr('Lý do gỡ')} style={{ minHeight: 48, borderWidth: 1, borderColor: '#B9C2BB', borderRadius: 10, backgroundColor: '#fff', padding: 12, fontSize: 16, color: colors.ink }} />
                {older.map((v) => (
                  <Btn key={v} small quiet text={tr('Quay về bản {0}', v)} disabled={busy || reason.trim().length < 3} onPress={() => act('admin_l10n_withdraw', { p_id: id, p_locale: LOCALE, p_reason: reason, p_to: v })} />
                ))}
                <Btn small quiet danger text={tr('Gỡ bản dịch, hiện tiếng Việt')} disabled={busy || reason.trim().length < 3} onPress={() => act('admin_l10n_withdraw', { p_id: id, p_locale: LOCALE, p_reason: reason })} />
                <Btn small quiet text={tr('Thôi')} onPress={() => setTaking(false)} />
              </View>
            )}
            {!!mine?.log.length && (
              <View style={ui.card}>
                <Text style={ui.head}>{tr('Lịch sử duyệt')}</Text>
                {mine.log.map((l, i) => (
                  <Text key={i} style={ui.text}>{tr('{0}: {1} bản {2}{3}', dateText(l.at), l.action === 'approve' ? tr('duyệt') : tr('gỡ'), l.v ?? '', l.reason ? `. ${l.reason}` : '')}</Text>
                ))}
              </View>
            )}
          </>
        )}
      </LoadPage>
    </>
  );
}
