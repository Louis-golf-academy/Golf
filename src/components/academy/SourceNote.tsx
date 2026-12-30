import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';
import { colors, radius } from '../../lib/theme';
import { track } from '../../lib/track';

/** Mục chưa có bản dịch được duyệt thì báo đang xem bản gốc; đã dịch thì cho báo lỗi. Tiếng Việt là bản gốc nên không hiện gì */
export function SourceNote({ id, version, source }: { id: string; version: number; source?: boolean }) {
  const lang = useLang();
  const [sent, setSent] = useState(false);
  if (lang === 'vi') return null;
  if (source)
    return (
      <View style={st.note}>
        <Text style={st.head}>{tr('Nội dung gốc: Tiếng Việt')}</Text>
        <Text style={st.text}>{tr('Bản dịch của mục này đang được duyệt hoặc cập nhật.')}</Text>
      </View>
    );
  return (
    <Pressable
      disabled={sent}
      onPress={() => {
        track('translation_issue_reported', { entity_id: id, version });
        setSent(true);
      }}
      accessibilityRole="button"
      style={st.report}
    >
      <Text style={[st.text, !sent && st.link]}>{sent ? tr('Đã báo cho học viện. Cảm ơn bạn!') : tr('Báo lỗi bản dịch')}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  note: { backgroundColor: colors.warn, borderRadius: radius, padding: 12, gap: 2 },
  head: { fontSize: 14, lineHeight: 20, fontWeight: '800', color: colors.ink },
  text: { fontSize: 14, lineHeight: 20, color: colors.muted },
  link: { textDecorationLine: 'underline' },
  report: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
