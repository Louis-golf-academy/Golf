import { router } from 'expo-router';
import { TacticsHome } from '../../components/sim/TacticsHome';
import { confirmDestructive } from '../../lib/confirm';
import { useGame } from '../../sim/SimProvider';

export default function Tactics() {
  const { dropNine } = useGame();
  return (
    <TacticsHome
      onPlay={() => router.push('/simulation')}
      onBag={() => router.push('/golf-bag')}
      onResult={(id) => router.push({ pathname: '/round/[id]', params: { id } })}
      onDropNine={() => confirmDestructive('Bỏ vòng đang chơi', 'Bỏ vòng 9 hố đang chơi dở? Các hố đã xong trong vòng này sẽ không được lưu.', 'Bỏ vòng', dropNine)}
    />
  );
}
