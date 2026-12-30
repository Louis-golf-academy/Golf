import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Duel } from '../../components/sim/Duel';
import { Gate } from '../../components/social/Gate';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

export default function DuelScreen() {
  useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: tr('Đấu 2D') }} />
      <Gate>
        <Duel challenge={id} onDone={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/challenge/[id]', params: { id } }))} />
      </Gate>
    </>
  );
}
