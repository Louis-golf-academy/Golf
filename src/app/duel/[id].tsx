import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Duel } from '../../components/sim/Duel';
import { Gate } from '../../components/social/Gate';

export default function DuelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: 'Đấu 2D' }} />
      <Gate>
        <Duel challenge={id} onDone={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/challenge/[id]', params: { id } }))} />
      </Gate>
    </>
  );
}
