import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Btn, Empty, ErrorText, LoadPage, ui } from '../components/social/ui';
import { confirmDestructive } from '../lib/confirm';
import { useAction, useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { agoText, postLines, REASONS, type Person, type PostBody } from '../lib/socialRules.ts';

type Report = { id: string; reason: string; at: string; target: Person; reporter: Person | null; snapshot: { name: string; kind?: PostBody['kind']; data?: unknown }; post: string | null; total: number };

/** Hàng chờ báo cáo, chỉ quản trị viên gọi được */
export default function Reports() {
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
            {list.length === 0 && <Empty icon="shield-checkmark-outline" title="Không có báo cáo nào" text="Báo cáo mới sẽ hiện ở đây. Nên xử lý trong vòng một ngày." />}
            {list.map((r) => {
              const x = r.snapshot.kind ? postLines({ kind: r.snapshot.kind, data: r.snapshot.data } as PostBody) : null;
              return (
                <View key={r.id} style={ui.card}>
                  <Text style={ui.strong}>{REASONS.find((q) => q.key === r.reason)?.label}</Text>
                  <Text style={ui.text}>
                    Về {r.snapshot.name} ({r.target.code}), {r.total} người đã báo cáo
                  </Text>
                  {x && <Text style={ui.text}>Bài: {x.title}, {x.big}, {x.sub}</Text>}
                  <Text style={ui.muted}>
                    {r.reporter ? `Người gửi: ${r.reporter.name}` : 'Người gửi đã xóa tài khoản'} · {agoText(r.at)}
                  </Text>
                  <View style={[ui.row, { flexWrap: 'wrap' }]}>
                    <Btn small quiet disabled={busy} text="Bỏ qua" onPress={() => handle(r, 'dismiss')} />
                    {r.post && <Btn small quiet disabled={busy} text="Gỡ bài" onPress={() => handle(r, 'remove')} />}
                    <Btn small quiet danger disabled={busy} text="Khóa bạn bè" onPress={() => confirmDestructive('Khóa', `Khóa tính năng bạn bè của ${r.snapshot.name}? Người này vẫn học và chơi một mình được.`, 'Khóa', () => handle(r, 'ban'))} />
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
