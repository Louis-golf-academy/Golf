import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Btn, Empty, ErrorText, LoadPage, ui } from '../components/social/ui';
import { confirmDestructive } from '../lib/confirm';
import { useAction, useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { agoText, postLines, REASONS, type Person, type PostBody } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Report = { id: string; reason: string; at: string; target: Person; reporter: Person | null; snapshot: { name: string; kind?: PostBody['kind']; data?: unknown }; post: string | null; total: number };

/** Hàng chờ báo cáo, chỉ quản trị viên gọi được */
export default function Reports() {
  useLang();
  const from = useLoad(useCallback(() => rpc<Report[]>('admin_reports'), []));
  const { busy, error, run } = useAction();
  return (
    <LoadPage from={from}>
      {(list) => {
        const handle = (r: Report, outcome: string) =>
          run(async () => {
            await rpc('admin_handle_report', { p_id: r.id, p_outcome: outcome });
            from.set(list.filter((x) => x.id !== r.id));
          });
        return (
          <>
            <ErrorText text={error} />
            {list.length === 0 && <Empty icon="shield-checkmark-outline" title={tr('Không có báo cáo nào')} text={tr('Báo cáo mới sẽ hiện ở đây. Nên xử lý trong vòng một ngày.')} />}
            {list.map((r) => {
              const x = r.snapshot.kind ? postLines({ kind: r.snapshot.kind, data: r.snapshot.data } as PostBody) : null;
              return (
                <View key={r.id} style={ui.card}>
                  <Text style={ui.strong}>{REASONS.find((q) => q.key === r.reason)?.label}</Text>
                  <Text style={ui.text}>{tr('Về {0} ({1}), {2} người đã báo cáo', r.snapshot.name, r.target.code, r.total)}</Text>
                  {x && <Text style={ui.text}>{tr('Bài: {0}, {1}, {2}', x.title, x.big, x.sub)}</Text>}
                  <Text style={ui.muted}>
                    {r.reporter ? tr('Người gửi: {0}', r.reporter.name) : tr('Người gửi đã xóa tài khoản')} · {agoText(r.at)}
                  </Text>
                  <View style={[ui.row, { flexWrap: 'wrap' }]}>
                    <Btn small quiet disabled={busy} text={tr('Bỏ qua')} onPress={() => handle(r, 'dismiss')} />
                    {r.post && <Btn small quiet disabled={busy} text={tr('Gỡ bài')} onPress={() => handle(r, 'remove')} />}
                    <Btn small quiet danger disabled={busy} text={tr('Khóa bạn bè')} onPress={() => confirmDestructive(tr('Khóa'), tr('Khóa tính năng bạn bè của {0}? Người này vẫn học và chơi một mình được.', r.snapshot.name), tr('Khóa'), () => handle(r, 'ban'))} />
                  </View>
                </View>
              );
            })}
          </>
        );
      }}
    </LoadPage>
  );
}
