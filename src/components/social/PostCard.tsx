import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { confirmDestructive } from '../../lib/confirm';
import { useAction } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { agoText, postLines, SOURCE, type Post } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { ReportSheet } from './ReportSheet';
import { Avatar, Btn, ErrorText, ui } from './ui';

/** Một bài chia sẻ. `onChange(null)` là bài đã bị xóa */
export function PostCard({ post, onChange }: { post: Post; onChange: (p: Post | null) => void }) {
  const { busy, error, run } = useAction();
  const [reporting, setReporting] = useState(false);
  const x = postLines(post);
  const cheer = () =>
    run(async () => {
      await rpc('post_cheer', { p_id: post.id, p_on: !post.cheered });
      onChange({ ...post, cheered: !post.cheered, cheers: post.cheers + (post.cheered ? -1 : 1) });
    });
  const share = () =>
    run(async () => {
      await rpc('post_share', { p_id: post.id, p_shared: !post.shared });
      onChange({ ...post, shared: !post.shared });
    });
  const remove = () =>
    confirmDestructive('Xóa bài chia sẻ', 'Xóa bài này? Bạn bè sẽ không xem được nữa. Ảnh đã gửi ra ngoài app thì không thu hồi được.', 'Xóa', () =>
      run(async () => {
        await rpc('post_delete', { p_id: post.id });
        onChange(null);
      }),
    );
  return (
    <View style={ui.card}>
      <View style={ui.row}>
        <Avatar name={post.by.name} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={ui.strong}>{post.by.name}</Text>
          <Text style={ui.muted}>{agoText(post.at)}</Text>
        </View>
        {!post.mine && (
          <Pressable onPress={() => setReporting(true)} accessibilityRole="button" accessibilityLabel="Báo cáo bài này" style={st.more}>
            <Ionicons name="flag-outline" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
      <View style={st.body}>
        <Text style={st.source}>{SOURCE[post.kind]}</Text>
        <Text style={ui.strong}>{x.title}</Text>
        <Text style={st.big}>{x.big}</Text>
        <Text style={ui.muted}>{x.sub}</Text>
        {post.kind === 'round' && post.data.strokes && <Text style={ui.muted}>Từng hố: {post.data.strokes.join(' ')}</Text>}
      </View>
      {post.mine ? (
        <>
          <Text style={ui.muted}>
            {post.shared ? 'Bạn bè đang xem được' : 'Riêng tư, chỉ mình bạn thấy'}
            {post.cheers > 0 ? ` · ${post.cheers} cổ vũ` : ''}
          </Text>
          <View style={[ui.row, { flexWrap: 'wrap' }]}>
            <Btn small quiet disabled={busy} icon={post.shared ? 'lock-closed-outline' : 'people-outline'} text={post.shared ? 'Chuyển về riêng tư' : 'Chia sẻ với bạn bè'} onPress={share} />
            <Btn small danger quiet disabled={busy} text="Xóa" onPress={remove} />
          </View>
        </>
      ) : (
        <Pressable onPress={cheer} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: post.cheered }} style={[st.cheer, post.cheered && { backgroundColor: colors.greenSoft, borderColor: colors.greenMid }]}>
          <Ionicons name={post.cheered ? 'heart' : 'heart-outline'} size={20} color={colors.greenMid} />
          <Text style={st.cheerText}>
            {post.cheered ? 'Đã cổ vũ' : 'Cổ vũ'}
            {post.cheers > 0 ? ` · ${post.cheers}` : ''}
          </Text>
        </Pressable>
      )}
      <ErrorText text={error} />
      <ReportSheet open={reporting} onClose={() => setReporting(false)} post={post.id} />
    </View>
  );
}
const st = StyleSheet.create({
  body: { backgroundColor: '#F7F9F6', borderRadius: 12, padding: 14, gap: 2 },
  source: { fontSize: 13, fontWeight: '800', color: '#8A6A1C' },
  big: { fontSize: 30, lineHeight: 38, fontWeight: '800', color: colors.green },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cheer: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  cheerText: { fontSize: 15, fontWeight: '700', color: colors.greenMid },
});
