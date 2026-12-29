import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { Gate } from '../components/social/Gate';
import { Avatar, Btn, ErrorText, LoadPage, ui } from '../components/social/ui';
import { appUrl, forgetWaiting } from '../lib/invite';
import { useAction, useLoad, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Person } from '../lib/socialRules.ts';

type Opened = { state: 'ok' | 'friend' | 'self' | 'invalid' | 'revoked' | 'expired'; by?: Person };
const PROBLEM: Partial<Record<Opened['state'], [string, string]>> = {
  self: ['Đây là link mời của bạn', 'Hãy gửi link này cho bạn bè.'],
  invalid: ['Link mời không đúng', 'Kiểm tra lại link, hoặc nhờ bạn của bạn gửi lại.'],
  revoked: ['Link mời đã thu hồi', 'Nhờ bạn của bạn gửi link mới.'],
  expired: ['Link mời đã hết hạn', 'Link chỉ dùng được 7 ngày. Nhờ bạn của bạn gửi link mới.'],
};
const isAndroidWeb = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent);

export default function Invite() {
  const { t = '' } = useLocalSearchParams<{ t?: string }>();
  useEffect(() => {
    forgetWaiting();
  }, []);
  return (
    <>
      <Stack.Screen options={{ title: 'Lời mời kết bạn' }} />
      <Gate>
        <Opening token={t} />
      </Gate>
    </>
  );
}

function Opening({ token }: { token: string }) {
  const { refresh } = useSocial();
  const from = useLoad(useCallback(() => rpc<Opened>('invite_open', { p_token: token, p_accept: false }), [token]));
  const { busy, error, run } = useAction();
  const accept = () =>
    run(async () => {
      from.set(await rpc<Opened>('invite_open', { p_token: token, p_accept: true }));
      refresh();
    });
  return (
    <LoadPage from={from}>
      {({ state, by }) => (
        <>
          <View style={[ui.card, { alignItems: 'center', paddingVertical: 28 }]}>
            {by && <Avatar name={by.name} size={76} />}
            <Text style={[ui.big, { textAlign: 'center' }]}>{state === 'ok' ? `${by!.name} mời bạn kết bạn` : state === 'friend' ? `Bạn và ${by!.name} đã là bạn` : PROBLEM[state]![0]}</Text>
            <Text style={[ui.muted, { textAlign: 'center' }]}>{state === 'ok' ? 'Kết bạn rồi, hai người thấy bài chia sẻ của nhau và thách đấu được. Email và tiến độ riêng không bị lộ.' : state === 'friend' ? 'Thách nhau một trận nhé.' : PROBLEM[state]![1]}</Text>
          </View>
          <ErrorText text={error} />
          {state === 'ok' && <Btn text={busy ? 'Đang kết bạn…' : 'Đồng ý kết bạn'} disabled={busy} onPress={accept} />}
          {state === 'friend' && <Btn icon="trophy-outline" text="Thách đấu" onPress={() => router.replace({ pathname: '/challenge/new', params: { code: by!.code } })} />}
          <Btn quiet text={state === 'ok' ? 'Để sau' : 'Về trang Bạn bè'} onPress={() => router.replace('/friends')} />
          {isAndroidWeb && state === 'ok' && <Btn quiet icon="phone-portrait-outline" text="Đã cài app? Mở trong app" onPress={() => Linking.openURL(appUrl(token)).catch(() => {})} />}
        </>
      )}
    </LoadPage>
  );
}
