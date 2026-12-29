import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Gate } from '../../components/social/Gate';
import { PostCard } from '../../components/social/PostCard';
import { ReportSheet } from '../../components/social/ReportSheet';
import { Avatar, Btn, ErrorText, LoadPage, Section, ui } from '../../components/social/ui';
import { confirmDestructive } from '../../lib/confirm';
import { useAction, useLoad, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { dateText, type Friend, type Post } from '../../lib/socialRules.ts';
import { LEVELS } from '../../sim/config.ts';

type Profile = Friend & { since: string; played: number; posts: Post[] };

export default function FriendScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <>
      <Stack.Screen options={{ title: 'Hồ sơ bạn' }} />
      <Gate>
        <Info code={code} />
      </Gate>
    </>
  );
}

function Info({ code }: { code: string }) {
  const { refresh } = useSocial();
  const from = useLoad(useCallback(() => rpc<Profile>('golfer_view', { p_code: code }), [code]));
  const { busy, error, run } = useAction();
  const [reporting, setReporting] = useState(false);
  const leave = async (name: string) => {
    if (await run(() => rpc(name, { p_code: code }))) {
      refresh();
      router.back();
    }
  };
  return (
    <LoadPage from={from}>
      {(f) => (
        <>
          <View style={[ui.card, { alignItems: 'center' }]}>
            <Avatar name={f.name} size={76} />
            <Text style={ui.big}>{f.name}</Text>
            <Text style={ui.muted}>{f.code}</Text>
            {f.level && <Text style={ui.text}>Trình độ {LEVELS[f.level].label} (tự khai)</Text>}
            <Text style={ui.muted}>
              Bạn bè từ {dateText(f.since)}
              {f.played ? ` · đã đấu ${f.played} trận` : ''}
            </Text>
          </View>
          <Btn icon="trophy-outline" text="Thách đấu" onPress={() => router.push({ pathname: '/challenge/new', params: { code } })} />
          <Section title="Bài đã chia sẻ" />
          {f.posts.length === 0 && <Text style={ui.muted}>{f.name} chưa chia sẻ bài nào.</Text>}
          {f.posts.map((p) => (
            <PostCard key={p.id} post={p} onChange={(next) => from.set({ ...f, posts: f.posts.map((x) => (x.id === p.id && next ? next : x)) })} />
          ))}
          <Section title="Quản lý" />
          <ErrorText text={error} />
          <Btn quiet disabled={busy} text="Hủy kết bạn" onPress={() => confirmDestructive('Hủy kết bạn', `Hủy kết bạn với ${f.name}? Hai người sẽ không xem được bài của nhau nữa.`, 'Hủy kết bạn', () => leave('friend_remove'))} />
          <Btn quiet danger disabled={busy} icon="ban-outline" text="Chặn" onPress={() => confirmDestructive('Chặn', `Chặn ${f.name}? Hai người không tìm, mời hay xem bài của nhau được nữa. Trận đang chơi vẫn được tính.`, 'Chặn', () => leave('golfer_block'))} />
          <Btn quiet danger icon="flag-outline" text="Báo cáo" onPress={() => setReporting(true)} />
          <ReportSheet open={reporting} onClose={() => setReporting(false)} code={code} />
        </>
      )}
    </LoadPage>
  );
}
