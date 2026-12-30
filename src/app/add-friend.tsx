import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Field } from '../components/Field';
import { Gate } from '../components/social/Gate';
import { Qr } from '../components/social/Qr';
import { Btn, ErrorText, LoadPage, PersonRow, Section, ui } from '../components/social/ui';
import { confirmDestructive } from '../lib/confirm';
import { inviteUrl, readMine, saveMine } from '../lib/invite';
import { shareLink, shareText } from '../lib/share';
import { useAction, useLoad, useSocial } from '../lib/social';
import { rpc } from '../lib/socialApi';
import { dateText, type Person, type Relation } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

type Found = Person & { relation: Relation };
const RELATION: Partial<Record<Relation, string>> = { get friend() { return tr('Đã là bạn'); }, get sent() { return tr('Đã gửi lời mời'); }, get self() { return tr('Đây là bạn'); } };

export default function AddFriend() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Thêm bạn') }} />
      <Gate>
        <Add />
      </Gate>
    </>
  );
}

function Add() {
  useLang();
  const { profile, refresh } = useSocial();
  const code = profile!.code;
  const mine = useLoad(useCallback(async () => ({ link: await readMine(code) }), [code]));
  const find = useAction();
  const link = useAction();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const search = () => find.run(async () => setFound(await rpc<Found[]>('golfer_find', { p_query: q })));
  const ask = (f: Found) =>
    find.run(async () => {
      const { state, id } = await rpc<{ state: Relation; id: string }>('friend_ask', { p_code: f.code });
      // Bạn kia đã mời mình trước: đồng ý luôn, vì cả hai cùng muốn
      if (state === 'received') await rpc('friend_answer', { p_id: id, p_accept: true });
      const relation = state === 'received' ? 'friend' : state;
      setFound((list) => list?.map((x) => (x.code === f.code ? { ...x, relation } : x)) ?? null);
      refresh();
    });
  const create = () => link.run(async () => mine.set({ link: await saveMine(code, await rpc<string>('invite_create')) }));
  const revoke = () =>
    confirmDestructive(tr('Thu hồi link mời'), tr('Thu hồi link? Ai chưa bấm vào link hoặc mã QR này sẽ không dùng được nữa.'), tr('Thu hồi'), () =>
      link.run(async () => {
        await rpc('invite_revoke');
        mine.set({ link: await saveMine(code, null) });
      }),
    );

  return (
    <LoadPage from={mine}>
      {({ link: my }) => (
        <>
          <Field label={tr('Nhập mã golfer của bạn bè')} value={q} onChangeText={setQ} placeholder={tr('AL-8N4K2T, hoặc tên')} autoCapitalize="characters" returnKeyType="search" onSubmitEditing={search} />
          <Btn icon="search" text={find.busy ? tr('Đang tìm…') : tr('Tìm')} disabled={find.busy || q.trim().length < 3} onPress={search} />
          <ErrorText text={find.error} />
          {found?.length === 0 && <Text style={ui.muted}>{tr('Không tìm thấy. Kiểm tra lại mã. Tìm theo tên chỉ ra những người đã bật cho phép.')}</Text>}
          {found?.map((f) => (
            <View key={f.code} style={[ui.card, { paddingVertical: 10 }]}>
              <PersonRow name={f.name} sub={f.code}>
                {RELATION[f.relation] ? <Text style={ui.muted}>{RELATION[f.relation]}</Text> : <Btn small disabled={find.busy} text={f.relation === 'received' ? tr('Đồng ý kết bạn') : tr('Kết bạn')} onPress={() => ask(f)} />}
              </PersonRow>
            </View>
          ))}

          <Section title={tr('Mời bạn tới app')} />
          <View style={[ui.card, { alignItems: 'center' }]}>
            <Text style={ui.muted}>{tr('Mã golfer của bạn')}</Text>
            <Text style={[ui.big, { fontSize: 30, lineHeight: 38 }]} selectable>
              {code}
            </Text>
            {my ? (
              <>
                <Qr text={inviteUrl(my.token)} />
                <Text style={[ui.muted, { textAlign: 'center' }]}>{tr('Bạn của bạn quét mã này bằng camera, hoặc bấm link. Chỉ gửi cho người bạn biết. Hết hạn {0}.', dateText(new Date(my.until).toISOString()))}</Text>
              </>
            ) : (
              <Text style={[ui.muted, { textAlign: 'center' }]}>{tr('Tạo link mời kèm mã QR. Ai mở link và đồng ý sẽ thành bạn của bạn. Link dùng được 7 ngày và thu hồi được.')}</Text>
            )}
          </View>
          <ErrorText text={link.error} />
          {!!note && <Text style={[ui.text, { fontWeight: '700' }]} accessibilityLiveRegion="polite">{note}</Text>}
          {my ? (
            <>
              <Btn icon="share-social" text={tr('Gửi link mời')} onPress={async () => setNote((await shareLink(tr('{0} mời bạn chơi golf trên ALOUIS GOLF', profile!.name), inviteUrl(my.token))) ? tr('Đã chép link mời.') : null)} />
              <Btn quiet danger text={tr('Thu hồi link này')} disabled={link.busy} onPress={revoke} />
            </>
          ) : (
            <Btn icon="link" text={link.busy ? tr('Đang tạo…') : tr('Tạo link mời và mã QR')} disabled={link.busy} onPress={create} />
          )}
          <Btn quiet icon="copy-outline" text={tr('Gửi mã golfer')} onPress={async () => setNote((await shareText(code)) ? tr('Đã chép mã.') : null)} />
        </>
      )}
    </LoadPage>
  );
}
