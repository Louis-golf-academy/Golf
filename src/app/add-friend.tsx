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

type Found = Person & { relation: Relation };
const RELATION: Partial<Record<Relation, string>> = { friend: 'Đã là bạn', sent: 'Đã gửi lời mời', self: 'Đây là bạn' };

export default function AddFriend() {
  return (
    <>
      <Stack.Screen options={{ title: 'Thêm bạn' }} />
      <Gate>
        <Add />
      </Gate>
    </>
  );
}

function Add() {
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
    confirmDestructive('Thu hồi link mời', 'Thu hồi link? Ai chưa bấm vào link hoặc mã QR này sẽ không dùng được nữa.', 'Thu hồi', () =>
      link.run(async () => {
        await rpc('invite_revoke');
        mine.set({ link: await saveMine(code, null) });
      }),
    );

  return (
    <LoadPage from={mine}>
      {({ link: my }) => (
        <>
          <Field label="Nhập mã golfer của bạn bè" value={q} onChangeText={setQ} placeholder="AL-8N4K2T, hoặc tên" autoCapitalize="characters" returnKeyType="search" onSubmitEditing={search} />
          <Btn icon="search" text={find.busy ? 'Đang tìm…' : 'Tìm'} disabled={find.busy || q.trim().length < 3} onPress={search} />
          <ErrorText text={find.error} />
          {found?.length === 0 && <Text style={ui.muted}>Không tìm thấy. Kiểm tra lại mã. Tìm theo tên chỉ ra những người đã bật cho phép.</Text>}
          {found?.map((f) => (
            <View key={f.code} style={[ui.card, { paddingVertical: 10 }]}>
              <PersonRow name={f.name} sub={f.code}>
                {RELATION[f.relation] ? <Text style={ui.muted}>{RELATION[f.relation]}</Text> : <Btn small disabled={find.busy} text={f.relation === 'received' ? 'Đồng ý kết bạn' : 'Kết bạn'} onPress={() => ask(f)} />}
              </PersonRow>
            </View>
          ))}

          <Section title="Mời bạn tới app" />
          <View style={[ui.card, { alignItems: 'center' }]}>
            <Text style={ui.muted}>Mã golfer của bạn</Text>
            <Text style={[ui.big, { fontSize: 30, lineHeight: 38 }]} selectable>
              {code}
            </Text>
            {my ? (
              <>
                <Qr text={inviteUrl(my.token)} />
                <Text style={[ui.muted, { textAlign: 'center' }]}>Bạn của bạn quét mã này bằng camera, hoặc bấm link. Chỉ gửi cho người bạn biết. Hết hạn {dateText(new Date(my.until).toISOString())}.</Text>
              </>
            ) : (
              <Text style={[ui.muted, { textAlign: 'center' }]}>Tạo link mời kèm mã QR. Ai mở link và đồng ý sẽ thành bạn của bạn. Link dùng được 7 ngày và thu hồi được.</Text>
            )}
          </View>
          <ErrorText text={link.error} />
          {!!note && <Text style={[ui.text, { fontWeight: '700' }]} accessibilityLiveRegion="polite">{note}</Text>}
          {my ? (
            <>
              <Btn icon="share-social" text="Gửi link mời" onPress={async () => setNote((await shareLink(`${profile!.name} mời bạn chơi golf trên ALOUIS GOLF`, inviteUrl(my.token))) ? 'Đã chép link mời.' : null)} />
              <Btn quiet danger text="Thu hồi link này" disabled={link.busy} onPress={revoke} />
            </>
          ) : (
            <Btn icon="link" text={link.busy ? 'Đang tạo…' : 'Tạo link mời và mã QR'} disabled={link.busy} onPress={create} />
          )}
          <Btn quiet icon="copy-outline" text="Gửi mã golfer" onPress={async () => setNote((await shareText(code)) ? 'Đã chép mã.' : null)} />
        </>
      )}
    </LoadPage>
  );
}
