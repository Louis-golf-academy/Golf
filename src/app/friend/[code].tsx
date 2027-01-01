import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Gate } from '../../components/social/Gate';
import { PostCard } from '../../components/social/PostCard';
import { ReportSheet } from '../../components/social/ReportSheet';
import { Avatar, Btn, ErrorText, LoadPage, Section, ui } from '../../components/social/ui';
import { confirmDestructive } from '../../lib/confirm';
import { usePremium } from '../../lib/premium';
import { useAction, useLoad, useSocial } from '../../lib/social';
import { rpc } from '../../lib/socialApi';
import { dateText, type Friend, type Post } from '../../lib/socialRules.ts';
import { LEVELS } from '../../sim/config.ts';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

type Profile = Friend & { since: string; played: number; posts: Post[] };

export default function FriendScreen() {
  useLang();
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <>
      <Stack.Screen options={{ title: tr('Hồ sơ bạn') }} />
      <Gate>
        <Info code={code} />
      </Gate>
    </>
  );
}

function Info({ code }: { code: string }) {
  useLang();
  const { locked, newDuel } = usePremium();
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
            {f.level && <Text style={ui.text}>{tr('Trình độ {0} (tự khai)', LEVELS[f.level].label)}</Text>}
            <Text style={ui.muted}>{tr('Bạn bè từ {0}{1}', dateText(f.since), f.played ? tr(' · đã đấu {0} trận', f.played) : '')}</Text>
          </View>
          <Btn icon={locked ? 'lock-closed' : 'trophy-outline'} text={tr('Thách đấu')} onPress={() => newDuel({ code })} />
          <Section title={tr('Bài đã chia sẻ')} />
          {f.posts.length === 0 && <Text style={ui.muted}>{tr('{0} chưa chia sẻ bài nào.', f.name)}</Text>}
          {f.posts.map((p) => (
            <PostCard key={p.id} post={p} onChange={(next) => from.set({ ...f, posts: f.posts.map((x) => (x.id === p.id && next ? next : x)) })} />
          ))}
          <Section title={tr('Quản lý')} />
          <ErrorText text={error} />
          <Btn quiet disabled={busy} text={tr('Hủy kết bạn')} onPress={() => confirmDestructive(tr('Hủy kết bạn'), tr('Hủy kết bạn với {0}? Hai người sẽ không xem được bài của nhau nữa.', f.name), tr('Hủy kết bạn'), () => leave('friend_remove'))} />
          <Btn quiet danger disabled={busy} icon="ban-outline" text={tr('Chặn')} onPress={() => confirmDestructive(tr('Chặn'), tr('Chặn {0}? Hai người không tìm, mời hay xem bài của nhau được nữa. Trận đang chơi vẫn được tính.', f.name), tr('Chặn'), () => leave('golfer_block'))} />
          <Btn quiet danger icon="flag-outline" text={tr('Báo cáo')} onPress={() => setReporting(true)} />
          <ReportSheet open={reporting} onClose={() => setReporting(false)} code={code} />
        </>
      )}
    </LoadPage>
  );
}
