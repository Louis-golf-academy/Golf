import { router, Stack } from 'expo-router';
import { Gate } from '../components/social/Gate';
import { PostCard } from '../components/social/PostCard';
import { Btn, Empty, LoadPage } from '../components/social/ui';
import { useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Post } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const load = () => rpc<Post[]>('post_feed', { p_mine: true, p_before: null });

export default function MyPosts() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Bài của tôi') }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  useLang();
  const from = useLoad(load);
  return (
    <LoadPage from={from} footer={<Btn icon="create-outline" text={tr('Ghi vòng chơi thật')} onPress={() => router.push('/real-round')} />}>
      {(posts) => (
        <>
          {posts.length === 0 && <Empty icon="share-social-outline" title={tr('Chưa có bài nào')} text={tr('Lưu kết quả bài tập rồi bấm Chia sẻ, hoặc ghi lại một vòng chơi thật trên sân.')} />}
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onChange={(next) => from.set(next ? posts.map((x) => (x.id === p.id ? next : x)) : posts.filter((x) => x.id !== p.id))} />
          ))}
          {posts.length >= 20 && <Btn quiet text={tr('Xem bài cũ hơn')} onPress={async () => from.set([...posts, ...(await rpc<Post[]>('post_feed', { p_mine: true, p_before: posts[posts.length - 1].at }).catch(() => []))])} />}
        </>
      )}
    </LoadPage>
  );
}
