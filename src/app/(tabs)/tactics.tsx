import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { TacticsHome } from '../../components/sim/TacticsHome';
import { Btn, ui } from '../../components/social/ui';
import { confirmDestructive } from '../../lib/confirm';
import { useSocial } from '../../lib/social';
import { useGame } from '../../sim/SimProvider';

export default function Tactics() {
  const { dropNine } = useGame();
  const { off, me } = useSocial();
  return (
    <TacticsHome
      friends={
        off ? null : (
          <View style={ui.card}>
            <Text style={ui.head}>Chơi cùng bạn</Text>
            <Text style={ui.muted}>Đấu 1 hoặc 3 hố đường A với 1 đến 3 người bạn. Cùng túi gậy, cùng gió, mỗi người chơi lúc rảnh.</Text>
            <Btn icon="trophy-outline" text="Tạo thử thách" onPress={() => router.push('/challenge/new')} />
            <Btn quiet text={me?.invites ? `Thử thách của tôi (${me.invites} lời mời)` : 'Thử thách của tôi'} onPress={() => router.push('/challenges')} />
          </View>
        )
      }
      onPlay={() => router.push('/simulation')}
      onBag={() => router.push('/golf-bag')}
      onResult={(id) => router.push({ pathname: '/round/[id]', params: { id } })}
      onDropNine={() => confirmDestructive('Bỏ vòng đang chơi', 'Bỏ vòng 9 hố đang chơi dở? Các hố đã xong trong vòng này sẽ không được lưu.', 'Bỏ vòng', dropNine)}
    />
  );
}
