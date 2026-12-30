import { router, Stack } from 'expo-router';
import { SimGame } from '../components/sim/SimGame';
import { useGame } from '../sim/SimProvider';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/tactics'));

export default function Simulation() {
  useLang();
  const { round, hole, mode } = useGame();
  return (
    <>
      <Stack.Screen options={{ title: round ? (mode === 'nine' ? tr('Vòng 9 hố, {0}', hole.name) : hole.name) : tr('Chiến thuật') }} />
      <SimGame onBag={() => router.push('/golf-bag')} onLeave={leave} onResult={(id) => router.replace({ pathname: '/round/[id]', params: { id } })} />
    </>
  );
}
