import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { TacticsHome } from '../../components/sim/TacticsHome';
import { Btn, ui } from '../../components/social/ui';
import { confirmDestructive } from '../../lib/confirm';
import { usePremium } from '../../lib/premium';
import { useSocial } from '../../lib/social';
import { useGame } from '../../sim/SimProvider';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function Tactics() {
  useLang();
  const { dropNine } = useGame();
  const { locked, newDuel } = usePremium();
  const { off, me } = useSocial();
  return (
    <TacticsHome
      friends={
        off ? null : (
          <View style={ui.card}>
            <Text style={ui.head}>{tr('Chơi cùng bạn')}</Text>
            <Text style={ui.muted}>{tr('Đấu 1 hoặc 3 hố đường A với 1 đến 3 người bạn. Cùng túi gậy, cùng gió, mỗi người chơi lúc rảnh.')}</Text>
            <Btn icon={locked ? 'lock-closed' : 'trophy-outline'} text={tr('Tạo thử thách')} onPress={() => newDuel()} />
            <Btn quiet text={me?.invites ? tr('Thử thách của tôi ({0} lời mời)', me.invites) : tr('Thử thách của tôi')} onPress={() => router.push('/challenges')} />
          </View>
        )
      }
      onPlay={() => router.push('/simulation')}
      onBag={() => router.push('/golf-bag')}
      onResult={(id) => router.push({ pathname: '/round/[id]', params: { id } })}
      onDropNine={() => confirmDestructive(tr('Bỏ vòng đang chơi'), tr('Bỏ vòng 9 hố đang chơi dở? Các hố đã xong trong vòng này sẽ không được lưu.'), tr('Bỏ vòng'), dropNine)}
    />
  );
}
