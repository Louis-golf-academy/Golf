import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PageView } from '../../components/PageView';
import { GuideView, GuideVideos } from '../../components/academy/GuideView';
import { Pick } from '../../components/academy/Recorder';
import { Btn, Check, ErrorText, LoadPage, ui } from '../../components/social/ui';
import { useAcademy, type FullItem } from '../../lib/academy';
import { itemLabel, SKILL_LESSON, skillLabel, type CaseOption } from '../../lib/academyRules.ts';
import { setAt, textFields } from '../../lib/contentText.ts';
import { isNewbieItem } from '../../lib/premiumRules.ts';
import { needText, trackLabel, type Protocol } from '../../lib/practiceRules.ts';
import { useAction, useLoad } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { dateText } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

const VERDICTS: { v: CaseOption['v']; label: string }[] = [
  { v: 'good', get label() { return tr('Nên chọn'); } },
  { v: 'ok', get label() { return tr('Cũng hợp lý'); } },
  { v: 'bad', get label() { return tr('Không nên'); } },
];
const MADE: Record<string, string> = { get scene() { return tr('tình huống viết lại cho đủ dữ kiện'); }, get options() { return tr('câu hỏi và các phương án'); }, get rel() { return tr('bài liên quan'); }, get protocol() { return tr('cách ghi và mức đạt của bài tập'); }, get guide() { return tr('hình mô phỏng, lời diễn giải và video chọn thêm'); } };

export default function Review() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(() => rpc<FullItem & { live: number | null; free?: boolean }>('academy_item', { p_id: id, p_review: true }), [id]);
  const from = useLoad(load);
  const { refresh } = useAcademy();
  const { busy, error, run } = useAction();
  const [draft, setDraft] = useState<FullItem | null>(null);
  const [reason, setReason] = useState('');
  const [taking, setTaking] = useState(false);
  const again = async () => {
    await from.reload();
    refresh();
  };
  const save = () =>
    run(async () => {
      await rpc('admin_content_save', { p_id: id, p_version: draft!.v, p_title: draft!.title, p_summary: draft!.summary, p_body: draft!.body });
      setDraft(null);
      await again();
    });
  const approve = (v: number) =>
    run(async () => {
      await rpc('admin_content_approve', { p_items: [{ id, v }] });
      await again();
    });
  const withdraw = () =>
    run(async () => {
      await rpc('admin_content_withdraw', { p_id: id, p_reason: reason });
      setTaking(false);
      setReason('');
      await again();
    });

  const footer = !from.data ? undefined : draft ? (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn quiet text={tr('Bỏ sửa')} onPress={() => setDraft(null)} />
      <View style={{ flex: 1 }}>
        <Btn text={tr('Lưu bản sửa')} disabled={busy} onPress={save} />
      </View>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn quiet icon="create-outline" text={tr('Sửa chữ')} onPress={() => setDraft(from.data)} />
      <View style={{ flex: 1 }}>{from.data.live === from.data.v ? <Btn text={tr('Xong')} onPress={() => router.back()} /> : <Btn icon="checkmark" text={tr('Duyệt')} disabled={busy} onPress={() => approve(from.data!.v)} />}</View>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: id }} />
      <LoadPage from={from} footer={footer}>
        {(d) => (
          <>
            <ErrorText text={error} />
            <View style={ui.card}>
              <Text style={ui.muted}>
                {itemLabel(d)} · {['tip', 'case', 'diagnostic', 'mechanism'].includes(d.type) && d.levels.length ? `${d.levels.map(trackLabel).join(', ')} · ` : ''}{skillLabel(d.skill)}
              </Text>
              <Text style={ui.strong}>{d.live === d.v ? tr('Đang dùng cho học viên') : d.live === null ? tr('Chưa duyệt, học viên chưa thấy') : tr('Bản sửa này chưa duyệt. Học viên vẫn thấy bản cũ')}</Text>
              {!!d.suggested?.length && <Text style={ui.text}>{tr('Phần Claude soạn thêm, không có trong giáo trình gốc: {0}.', d.suggested.map((s) => MADE[s] ?? s).join(', '))}</Text>}
            </View>
            {!draft && d.free !== undefined && !isNewbieItem(d.id) && (
              <View style={ui.card}>
                <Check
                  on={d.free}
                  title={tr('Mở miễn phí cho tài khoản Free')}
                  note={tr('Mặc định mở 3 bài mẫu mỗi cấp độ và 1 bài tập mỗi nhóm kỹ năng. Chỉ có tác dụng khi đang bật giới hạn thành viên.')}
                  onPress={() =>
                    run(async () => {
                      await rpc('admin_item_free', { p_id: id, p_on: !d.free });
                      await again();
                    })
                  }
                />
              </View>
            )}
            {draft ? <Editor item={draft} onChange={setDraft} /> : <Preview item={d} />}
            {!draft && d.live !== null && !taking && <Btn small quiet danger text={tr('Gỡ khỏi app')} onPress={() => setTaking(true)} />}
            {taking && (
              <View style={ui.card}>
                <Text style={ui.strong}>{tr('Lý do gỡ')}</Text>
                <TextInput value={reason} onChangeText={setReason} style={st.input} accessibilityLabel={tr('Lý do gỡ')} placeholder={tr('Ví dụ: hình minh họa sai')} placeholderTextColor={colors.muted} />
                <Btn small quiet danger text={tr('Gỡ khỏi app')} disabled={busy || reason.trim().length < 3} onPress={withdraw} />
                <Btn small quiet text={tr('Thôi')} onPress={() => setTaking(false)} />
              </View>
            )}
            {!!d.log?.length && (
              <View style={ui.card}>
                <Text style={ui.head}>{tr('Lịch sử duyệt')}</Text>
                {d.log.map((l, i) => (
                  <Text key={i} style={ui.text}>{tr('{0}: {1} bản {2}{3}', dateText(l.at), l.action === 'approve' ? tr('duyệt') : tr('gỡ'), l.v, l.reason ? `. ${l.reason}` : '')}</Text>
                ))}
              </View>
            )}
          </>
        )}
      </LoadPage>
    </>
  );
}

export function Preview({ item }: { item: FullItem }) {
  useLang();
  const { case: c, protocol: p, guide, pages = [], quiz = [] } = item.body;
  return (
    <>
      <Text style={ui.big}>{item.title}</Text>
      {!!item.summary && <Text style={ui.text}>{item.summary}</Text>}
      {c && (
        <View style={ui.card}>
          <Text style={ui.head}>{c.q}</Text>
          {c.options.map((o) => (
            <View key={o.text}>
              <Text style={[ui.strong, { color: o.v === 'good' ? colors.greenMid : o.v === 'bad' ? '#B3261E' : '#8A5200' }]}>{VERDICTS.find((v) => v.v === o.v)!.label}</Text>
              <Text style={ui.text}>{o.text}</Text>
              <Text style={ui.muted}>{o.why}</Text>
            </View>
          ))}
        </View>
      )}
      {p && <Rules p={p} />}
      {!!guide && <GuideView guide={guide} />}
      {pages.map((pg, i) => (
        <Fragment key={i}>
          {!!pg.guide && <GuideView guide={pg.guide} />}
          <PageView page={pg} showTitle={pages.length > 1} lesson={SKILL_LESSON[item.skill]} />
          {!!pg.guide && <GuideVideos videos={pg.guide.videos} lesson={SKILL_LESSON[item.skill]} />}
        </Fragment>
      ))}
      {!!guide && <GuideVideos videos={guide.videos} lesson={SKILL_LESSON[item.skill]} />}
      {quiz.map((q, i) => (
        <View key={i} style={ui.card}>
          <Text style={ui.strong}>{i + 1}. {q.q}</Text>
          {q.options.map((o, j) => (
            <Text key={j} style={[ui.text, j === q.answer && { color: colors.greenMid, fontWeight: '700' }]}>{j === q.answer ? '✓ ' : '• '}{o}</Text>
          ))}
          <Text style={ui.muted}>{q.explain}</Text>
        </View>
      ))}
      {item.rel.length > 0 && <Text style={ui.muted}>{tr('Bài liên quan: {0}', item.rel.join(', '))}</Text>}
    </>
  );
}

function Rules({ p }: { p: Protocol }) {
  useLang();
  return (
    <View style={ui.card}>
      <Text style={ui.head}>{needText(p)}</Text>
      <Text style={ui.muted}>{[tr('{0} phút', p.minutes), p.gear, p.place].join(' · ')}</Text>
      {p.sets.map((s) => (
        <Text key={s.label} style={ui.text}>{tr('{0}: {1} lượt', s.label, s.of)}</Text>
      ))}
      {p.how.map((h, i) => (
        <Text key={i} style={ui.text}>
          {i + 1}. {h}
        </Text>
      ))}
      {/* Chỗ hai phần của giáo trình ghi khác nhau, chỉ người duyệt cần thấy */}
      {!!p.note && (
        <View style={{ backgroundColor: colors.warn, borderRadius: 10, padding: 12 }}>
          <Text style={ui.strong}>{tr('Cần bạn chốt')}</Text>
          <Text style={ui.text}>{p.note}</Text>
        </View>
      )}
    </View>
  );
}

function Editor({ item, onChange }: { item: FullItem; onChange: (i: FullItem) => void }) {
  useLang();
  const p = item.body.protocol;
  const put = (path: (string | number)[], v: unknown) => onChange({ ...item, body: setAt(item.body, path, v) });
  return (
    <View style={{ gap: 12 }}>
      <Box label={tr('Tên mục')} value={item.title} onChange={(title) => onChange({ ...item, title })} />
      <Box label={item.type === 'case' ? tr('Tình huống') : tr('Tóm tắt')} value={item.summary} onChange={(summary) => onChange({ ...item, summary })} />
      {p?.need !== undefined && <Box label={tr('Mức đạt, trên {0} lượt', p.sets.reduce((n, s) => n + s.of, 0))} value={String(p.need)} onChange={(t) => put(['protocol', 'need'], Math.min(Number(t.replace(/\D/g, '')) || 0, p.sets.reduce((n, s) => n + s.of, 0)))} />}
      {item.body.case?.options.map((o, i) => (
        <View key={i} style={{ gap: 6 }}>
          <Text style={ui.strong}>{tr('Xếp loại phương án {0}', i + 1)}</Text>
          <Pick options={VERDICTS.map((v) => v.label)} value={VERDICTS.find((v) => v.v === o.v)!.label} onPick={(l) => put(['case', 'options', i, 'v'], VERDICTS.find((v) => v.label === l)!.v)} />
        </View>
      ))}
      {textFields(item.body).map((f) => (
        <Box key={f.path.join('.')} label={f.path[0] === 'protocol' && f.path[1] === 'note' ? tr('Ghi chú cho người duyệt') : f.path[1] === 'options' ? tr('Phương án {0}{1}', Number(f.path[2]) + 1, f.path[3] === 'why' ? tr(', giải thích') : '') : f.label} value={f.value} onChange={(t) => put(f.path, t)} />
      ))}
    </View>
  );
}
export function Box({ label, value, onChange }: { label: string; value: string; onChange: (t: string) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={ui.muted}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline accessibilityLabel={label} style={[st.input, value.length > 60 && { minHeight: 48 + 23 * Math.ceil(value.length / 42) }]} />
    </View>
  );
}
const st = StyleSheet.create({ input: { minHeight: 48, borderWidth: 1, borderColor: '#B9C2BB', borderRadius: 10, backgroundColor: '#fff', padding: 12, fontSize: 16, lineHeight: 23, color: colors.ink, textAlignVertical: 'top' } });
