import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Platform, ScrollView, Text, View } from 'react-native';
import { Gate } from '../components/social/Gate';
import { Btn, Check, ErrorText, Footer, Radio, ui } from '../components/social/ui';
import { drawCard, sendImage } from '../lib/cardImage';
import { shareText } from '../lib/share';
import { useAction, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { dateText, postLines, SOURCE, type PostBody } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Xem trước thẻ rồi chọn ai được xem. `challenge`: kết quả thi đấu, máy chủ tự lấy điểm đã chốt */
export default function ShareScreen() {
  useLang();
  const { kind, data, challenge } = useLocalSearchParams<{ kind: string; data: string; challenge?: string }>();
  let post: PostBody | null = null;
  try {
    post = { kind, data: JSON.parse(data) } as PostBody;
    postLines(post);
  } catch {
    post = null;
  }
  return (
    <>
      <Stack.Screen options={{ title: tr('Chia sẻ thành tích') }} />
      <Gate>{post ? <Preview post={post} challenge={challenge} /> : <Text style={[ui.text, { padding: 24 }]}>{tr('Không đọc được kết quả này.')}</Text>}</Gate>
    </>
  );
}

function Preview({ post, challenge }: { post: PostBody; challenge?: string }) {
  useLang();
  const { profile } = useSocial();
  const { busy, error, run } = useAction();
  const [friends, setFriends] = useState(false);
  const [posted, setPosted] = useState(false);
  const [named, setNamed] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [at] = useState(() => new Date().toISOString());
  const x = postLines(post);

  const save = async () => {
    const args = challenge ? { p_kind: 'sim', p_data: { challenge } } : { p_kind: post.kind, p_data: post.kind === 'drill' ? { ...post.data, date: at } : post.data };
    setPosted(await run(() => rpc('post_create', { ...args, p_shared: friends })));
  };
  const send = async () => {
    const name = named ? profile!.name : null;
    if (Platform.OS === 'web') {
      const url = drawCard(post, name, at);
      setImage(url);
      if (!(await sendImage(url))) setNote(tr('Nhấn giữ vào ảnh để lưu hoặc gửi đi.'));
      return;
    }
    await shareText([`${x.title}: ${x.big}`, x.sub, `${SOURCE[post.kind]} · ${dateText(at)}`, name, 'ALOUIS GOLF'].filter(Boolean).join('\n'));
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={ui.page}>
        <View style={[ui.green, { padding: 22 }]}>
          <Text style={ui.gold}>ALOUIS GOLF</Text>
          <Text style={[ui.onGreen, { fontWeight: '700' }]}>{x.title}</Text>
          <Text style={{ color: '#fff', fontSize: 48, lineHeight: 58, fontWeight: '800' }}>{x.big}</Text>
          <Text style={ui.onGreen}>{x.sub}</Text>
          <Text style={ui.gold}>
            {SOURCE[post.kind]} · {dateText(at)}
          </Text>
        </View>
        {posted ? (
          <Text style={ui.head} accessibilityLiveRegion="polite">
            {friends ? tr('Đã đăng cho bạn bè.') : tr('Đã lưu, chỉ mình bạn thấy.')}
          </Text>
        ) : (
          <>
            <Text style={ui.section}>{tr('Ai được xem')}</Text>
            <View style={{ gap: 8 }} accessibilityRole="radiogroup">
              <Radio on={!friends} title={tr('Riêng tư')} note={tr('Chỉ mình tôi')} onPress={() => setFriends(false)} />
              <Radio on={friends} title={tr('Bạn bè')} note={tr('Chỉ bạn đã kết nối')} onPress={() => setFriends(true)} />
            </View>
          </>
        )}
        <ErrorText text={error} />
        <View style={ui.card}>
          <Text style={ui.head}>{tr('Gửi ra ngoài app')}</Text>
          <Text style={ui.muted}>{tr('Đã gửi ra ngoài thì không thu hồi được. Thẻ không có email, mã golfer hay vị trí của bạn.')}</Text>
          <Check on={named} onPress={() => { setNamed(!named); setImage(null); }} title={tr('Ghi tên tôi trên thẻ: {0}', profile!.name)} />
          <Btn quiet icon="share-outline" text={Platform.OS === 'web' ? tr('Tạo ảnh thẻ') : tr('Gửi kết quả')} onPress={send} />
          {!!note && <Text style={ui.text}>{note}</Text>}
          {image && <Image source={{ uri: image }} style={{ width: '100%', aspectRatio: 1, borderRadius: 12 }} accessibilityLabel={tr('Ảnh thẻ thành tích: {0}, {1}', x.title, x.big)} />}
        </View>
      </ScrollView>
      <Footer>{posted ? <Btn text={tr('Xong')} onPress={() => router.back()} /> : <Btn disabled={busy} text={busy ? tr('Đang lưu…') : friends ? tr('Đăng cho bạn bè') : tr('Lưu riêng tư')} onPress={save} />}</Footer>
    </View>
  );
}
