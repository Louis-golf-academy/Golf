import { router, Stack } from 'expo-router';
import { SimGame } from '../components/sim/SimGame';
import { useGame } from '../sim/SimProvider';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/tactics'));

export default function Simulation() {
  const { round, hole, mode } = useGame();
  return (
    <>
      <Stack.Screen options={{ title: round ? (mode === 'nine' ? `Vòng 9 hố, ${hole.name}` : hole.name) : 'Chiến thuật' }} />
      <SimGame onBag={() => router.push('/golf-bag')} onLeave={leave} onResult={(id) => router.replace({ pathname: '/round/[id]', params: { id } })} />
    </>
  );
}
