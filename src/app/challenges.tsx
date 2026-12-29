import { router, Stack } from 'expo-router';
import { ChallengeCard } from '../components/social/ChallengeCard';
import { Gate } from '../components/social/Gate';
import { Btn, Empty, LoadPage, Section } from '../components/social/ui';
import { useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Challenge, Home } from '../lib/socialRules.ts';

const load = async () => {
  const [home, past] = await Promise.all([rpc<Home>('social_home'), rpc<Challenge[]>('challenge_history', { p_before: null })]);
  return { home, past };
};

export default function Challenges() {
  return (
    <>
      <Stack.Screen options={{ title: 'Thử thách' }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  const from = useLoad(load);
  return (
    <LoadPage from={from} footer={<Btn icon="trophy-outline" text="Tạo thử thách" onPress={() => router.push('/challenge/new')} />}>
      {({ home, past }) => (
        <>
          {home.challenges.length + past.length === 0 && <Empty icon="trophy-outline" title="Chưa có thử thách" text="Rủ bạn đấu 1 hoặc 3 hố trên sân 2D, hoặc cùng tập một bài. Mỗi người chơi lúc nào rảnh." />}
          {home.challenges.length > 0 && <Section title="Đang mở" />}
          {home.challenges.map((c) => <ChallengeCard key={c.id} c={c} />)}
          {past.length > 0 && <Section title="Đã xong" />}
          {past.map((c) => <ChallengeCard key={c.id} c={c} />)}
          {past.length > 0 && past.length % 20 === 0 && (
            <Btn quiet text="Xem trận cũ hơn" onPress={async () => from.set({ home, past: [...past, ...(await rpc<Challenge[]>('challenge_history', { p_before: past[past.length - 1].created }).catch(() => []))] })} />
          )}
        </>
      )}
    </LoadPage>
  );
}
