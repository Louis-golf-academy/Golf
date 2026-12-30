import { useState } from 'react';
import { Text } from 'react-native';
import { useAction } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { REASONS } from '../../lib/socialRules.ts';
import { Btn, ErrorText, Sheet, ui } from './ui';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export function ReportSheet({ open, onClose, code = null, post = null }: { open: boolean; onClose: () => void; code?: string | null; post?: string | null }) {
  useLang();
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState(false);
  const close = () => {
    setSent(false);
    onClose();
  };
  return (
    <Sheet title={sent ? tr('Đã gửi báo cáo') : post ? tr('Báo cáo bài này vì') : tr('Báo cáo người này vì')} open={open} onClose={close}>
      {sent ? (
        <Text style={ui.text}>{tr('Học viện sẽ xem xét. Người bị báo cáo không biết ai đã gửi.')}</Text>
      ) : (
        REASONS.map((r) => <Btn key={r.key} quiet disabled={busy} text={r.label} onPress={async () => setSent(await run(() => rpc('golfer_report', { p_code: code, p_post: post, p_reason: r.key })))} />)
      )}
      <ErrorText text={error} />
    </Sheet>
  );
}
