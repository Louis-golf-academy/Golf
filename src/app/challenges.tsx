import { Stack } from 'expo-router';
import { ChallengeCard } from '../components/social/ChallengeCard';
import { Gate } from '../components/social/Gate';
import { Btn, Empty, LoadPage, Section } from '../components/social/ui';
import { usePremium } from '../lib/premium';
import { useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Challenge, Home } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const load = async () => {
  const [home, past] = await Promise.all([rpc<Home>('social_home'), rpc<Challenge[]>('challenge_history', { p_before: null })]);
  return { home, past };
};

export default function Challenges() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Thử thách') }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  useLang();
  const { locked, newDuel } = usePremium();
  const from = useLoad(load);
  return (
    <LoadPage from={from} footer={<Btn icon={locked ? 'lock-closed' : 'trophy-outline'} text={tr('Tạo thử thách')} onPress={() => newDuel()} />}>
      {({ home, past }) => (
        <>
          {home.challenges.length + past.length === 0 && <Empty icon="trophy-outline" title={tr('Chưa có thử thách')} text={tr('Rủ bạn đấu 1 hoặc 3 hố trên sân 2D, hoặc cùng tập một bài. Mỗi người chơi lúc nào rảnh.')} />}
          {home.challenges.length > 0 && <Section title={tr('Đang mở')} />}
          {home.challenges.map((c) => <ChallengeCard key={c.id} c={c} />)}
          {past.length > 0 && <Section title={tr('Đã xong')} />}
          {past.map((c) => <ChallengeCard key={c.id} c={c} />)}
          {past.length > 0 && past.length % 20 === 0 && (
            <Btn quiet text={tr('Xem trận cũ hơn')} onPress={async () => from.set({ home, past: [...past, ...(await rpc<Challenge[]>('challenge_history', { p_before: past[past.length - 1].created }).catch(() => []))] })} />
          )}
        </>
      )}
    </LoadPage>
  );
}
