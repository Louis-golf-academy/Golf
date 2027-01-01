import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { Gate } from '../components/social/Gate';
import { Avatar, Btn, ErrorText, LoadPage, ui } from '../components/social/ui';
import { appUrl, forgetWaiting } from '../lib/invite';
import { usePremium } from '../lib/premium';
import { useAction, useLoad, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Person } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Opened = { state: 'ok' | 'friend' | 'self' | 'invalid' | 'revoked' | 'expired'; by?: Person };
const PROBLEM: Partial<Record<Opened['state'], string[]>> = {
  get self() { return [tr('Đây là link mời của bạn'), tr('Hãy gửi link này cho bạn bè.')]; },
  get invalid() { return [tr('Link mời không đúng'), tr('Kiểm tra lại link, hoặc nhờ bạn của bạn gửi lại.')]; },
  get revoked() { return [tr('Link mời đã thu hồi'), tr('Nhờ bạn của bạn gửi link mới.')]; },
  get expired() { return [tr('Link mời đã hết hạn'), tr('Link chỉ dùng được 7 ngày. Nhờ bạn của bạn gửi link mới.')]; },
};
const isAndroidWeb = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent);

export default function Invite() {
  useLang();
  const { t = '' } = useLocalSearchParams<{ t?: string }>();
  useEffect(() => {
    forgetWaiting();
  }, []);
  return (
    <>
      <Stack.Screen options={{ title: tr('Lời mời kết bạn') }} />
      <Gate>
        <Opening token={t} />
      </Gate>
    </>
  );
}

function Opening({ token }: { token: string }) {
  useLang();
  const { newDuel } = usePremium();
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
            <Text style={[ui.big, { textAlign: 'center' }]}>{state === 'ok' ? tr('{0} mời bạn kết bạn', by!.name) : state === 'friend' ? tr('Bạn và {0} đã là bạn', by!.name) : PROBLEM[state]![0]}</Text>
            <Text style={[ui.muted, { textAlign: 'center' }]}>{state === 'ok' ? tr('Kết bạn rồi, hai người thấy bài chia sẻ của nhau và thách đấu được. Email và tiến độ riêng không bị lộ.') : state === 'friend' ? tr('Thách nhau một trận nhé.') : PROBLEM[state]![1]}</Text>
          </View>
          <ErrorText text={error} />
          {state === 'ok' && <Btn text={busy ? tr('Đang kết bạn…') : tr('Đồng ý kết bạn')} disabled={busy} onPress={accept} />}
          {state === 'friend' && <Btn icon="trophy-outline" text={tr('Thách đấu')} onPress={() => newDuel({ code: by!.code }, true)} />}
          <Btn quiet text={state === 'ok' ? tr('Để sau') : tr('Về trang Bạn bè')} onPress={() => router.replace('/friends')} />
          {isAndroidWeb && state === 'ok' && <Btn quiet icon="phone-portrait-outline" text={tr('Đã cài app? Mở trong app')} onPress={() => Linking.openURL(appUrl(token)).catch(() => {})} />}
        </>
      )}
    </LoadPage>
  );
}
