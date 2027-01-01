import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { ChallengeCard } from '../components/social/ChallengeCard';
import { Gate } from '../components/social/Gate';
import { PostCard } from '../components/social/PostCard';
import { Btn, Empty, ErrorText, LoadPage, PersonRow, Section, ui } from '../components/social/ui';
import { usePremium } from '../lib/premium';
import { useAction, useLoad, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { leftText, minePlayer, type Friend, type Home, type Post } from '../lib/socialRules.ts';
import { LEVELS } from '../sim/config.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const load = async () => {
  const [home, feed] = await Promise.all([rpc<Home>('social_home'), rpc<Post[]>('post_feed', { p_mine: false, p_before: null })]);
  return { home, feed };
};
const openFriend = (f: Friend) => router.push({ pathname: '/friend/[code]', params: { code: f.code } });
const SHOWN = 6;

export default function Friends() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Bạn bè') }} />
      <Gate>
        <Hub />
      </Gate>
    </>
  );
}

function Hub() {
  useLang();
  const { locked, newDuel } = usePremium();
  const from = useLoad(load);
  const { unseen, refresh } = useSocial();
  const { busy, error, run } = useAction();
  const act = async (name: string, args: Record<string, unknown>) => {
    await run(() => rpc(name, args));
    await Promise.all([from.reload(), refresh()]);
  };
  return (
    <LoadPage from={from} footer={<Btn icon="person-add" text={tr('Thêm bạn golf')} onPress={() => router.push('/add-friend')} />}>
      {({ home, feed }) => {
        const { incoming, outgoing, friends, challenges } = home;
        const waiting = challenges.filter((c) => ['invited', 'accepted', 'playing'].includes(minePlayer(c).status));
        return (
          <>
            <View style={[ui.row, { flexWrap: 'wrap' }]}>
              <Btn small quiet icon="notifications-outline" text={unseen ? tr('Thông báo ({0})', unseen) : tr('Thông báo')} onPress={() => router.push('/notices')} />
              <Btn small quiet icon="settings-outline" text={tr('Riêng tư')} onPress={() => router.push('/social-profile')} />
            </View>
            <ErrorText text={error} />
            {waiting[0] && <ChallengeCard c={waiting[0]} dark />}

            {(incoming.length > 0 || outgoing.length > 0) && <Section title={tr('Lời mời kết bạn')} />}
            {incoming.map((r) => (
              <View key={r.id} style={ui.card}>
                <PersonRow name={r.name} sub={tr('Muốn kết bạn với bạn · {0}', leftText(r.expires))} />
                <View style={ui.row}>
                  <Btn small disabled={busy} text={tr('Đồng ý')} onPress={() => act('friend_answer', { p_id: r.id, p_accept: true })} />
                  <Btn small quiet disabled={busy} text={tr('Từ chối')} onPress={() => act('friend_answer', { p_id: r.id, p_accept: false })} />
                </View>
              </View>
            ))}
            {outgoing.map((r) => (
              <View key={r.id} style={[ui.card, { paddingVertical: 8 }]}>
                <PersonRow name={r.name} sub={tr('Đã gửi lời mời · {0}', leftText(r.expires))}>
                  <Btn small quiet disabled={busy} text={tr('Hủy')} onPress={() => act('friend_cancel', { p_id: r.id })} />
                </PersonRow>
              </View>
            ))}

            <Section title={tr('Bạn golf')} note={friends.length > SHOWN ? tr('Xem cả {0} bạn', friends.length) : friends.length ? tr('{0} bạn', friends.length) : undefined} onPress={friends.length > SHOWN ? () => router.push('/friend-list') : undefined} />
            {friends.length === 0 && <Empty icon="people-outline" title={tr('Chưa có bạn golf nào')} text={tr('Gửi link mời cho bạn cùng chơi, hoặc nhập mã golfer của họ.')} />}
            {friends.length > 0 && (
              <View style={[ui.card, { paddingVertical: 6, gap: 0 }]}>
                {friends.slice(0, SHOWN).map((f) => (
                  <PersonRow key={f.code} name={f.name} sub={f.level ? LEVELS[f.level].label : undefined} onPress={() => openFriend(f)}>
                    <Btn small quiet text={tr('Thách đấu')} onPress={() => newDuel({ code: f.code })} />
                  </PersonRow>
                ))}
              </View>
            )}

            <Section title={tr('Thử thách')} note={tr('Lịch sử')} onPress={() => router.push('/challenges')} />
            {challenges.filter((c) => c !== waiting[0]).map((c) => <ChallengeCard key={c.id} c={c} />)}
            {challenges.length === 0 && <Text style={ui.muted}>{tr('Chưa có thử thách nào đang mở.')}</Text>}
            {friends.length > 0 && <Btn quiet icon={locked ? 'lock-closed' : 'trophy-outline'} text={tr('Tạo thử thách')} onPress={() => newDuel()} />}

            <Section title={tr('Hoạt động gần đây')} note={tr('Bài của tôi')} onPress={() => router.push('/my-posts')} />
            {feed.length === 0 && <Text style={ui.muted}>{tr('Chưa có hoạt động. Lưu một buổi tập rồi chia sẻ để mở đầu nhé.')}</Text>}
            {feed.map((p) => (
              <PostCard key={p.id} post={p} onChange={(next) => from.set({ home, feed: feed.map((x) => (x.id === p.id && next ? next : x)) })} />
            ))}
          </>
        );
      }}
    </LoadPage>
  );
}
