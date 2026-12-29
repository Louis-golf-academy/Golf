import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { openChallenge } from '../components/social/ChallengeCard';
import { Gate } from '../components/social/Gate';
import { Empty, LoadPage, ui, type IconName } from '../components/social/ui';
import { useLoad, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { agoText, type Notice } from '../lib/socialRules.ts';
import { colors } from '../lib/theme';

const load = () => rpc<Notice[]>('notice_list');
function describe(n: Notice): { icon: IconName; text: string; open: () => void } {
  const who = n.by?.name ?? 'Một golfer';
  const friends = () => router.push('/friends');
  const game = () => n.entity && openChallenge(n.entity);
  switch (n.kind) {
    case 'friend_ask': return { icon: 'person-add', text: `${who} muốn kết bạn với bạn`, open: friends };
    case 'friend_accept': return { icon: 'people', text: `${who} đã là bạn của bạn`, open: friends };
    case 'challenge_ask': return { icon: 'trophy', text: `${who} thách đấu bạn`, open: game };
    case 'challenge_accept': return { icon: 'trophy', text: `${who} đã nhận lời thách đấu`, open: game };
    case 'challenge_cancelled': return { icon: 'close-circle', text: `${who} đã hủy thử thách`, open: game };
    case 'challenge_completed': return { icon: 'ribbon', text: 'Thử thách đã có kết quả', open: game };
    case 'deadline_12': return { icon: 'time', text: 'Còn dưới 12 giờ để chơi xong thử thách', open: game };
    case 'deadline_1': return { icon: 'time', text: 'Còn dưới 1 giờ để chơi xong thử thách', open: game };
    case 'cheer': return { icon: 'heart', text: (n.cheers ?? 0) > 1 ? `${who} và ${n.cheers! - 1} người khác cổ vũ bài của bạn` : `${who} cổ vũ bài của bạn`, open: () => router.push('/my-posts') };
    default: return { icon: 'information-circle', text: 'Một thử thách đã đóng mà không có người thắng', open: game };
  }
}

export default function Notices() {
  return (
    <>
      <Stack.Screen options={{ title: 'Thông báo từ bạn bè' }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  const { me, setMe } = useSocial();
  const from = useLoad(load);
  // Mở danh sách là đã xem
  if (from.data && me?.unseen) setTimeout(() => setMe({ ...me, unseen: 0 }));
  return (
    <LoadPage from={from}>
      {(list) =>
        list.length === 0 ? (
          <Empty icon="notifications-outline" title="Chưa có thông báo" text="Lời mời, kết quả thử thách và cổ vũ sẽ hiện ở đây." />
        ) : (
          list.map((n) => {
            const d = describe(n);
            return (
              <Pressable key={n.id} onPress={d.open} accessibilityRole="button" style={({ pressed }) => [ui.card, ui.row, { paddingVertical: 12 }, !n.seen && { borderColor: colors.greenMid }, pressed && { opacity: 0.8 }]}>
                <Ionicons name={d.icon} size={22} color={colors.greenMid} />
                <View style={{ flex: 1 }}>
                  <Text style={n.seen ? ui.text : ui.strong}>{d.text}</Text>
                  <Text style={ui.muted}>{agoText(n.at)}</Text>
                </View>
              </Pressable>
            );
          })
        )
      }
    </LoadPage>
  );
}
