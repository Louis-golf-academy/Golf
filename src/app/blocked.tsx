import { Stack } from 'expo-router';
import { Text } from 'react-native';
import { Gate } from '../components/social/Gate';
import { Btn, ErrorText, LoadPage, PersonRow, ui } from '../components/social/ui';
import { useAction, useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Person } from '../lib/socialRules.ts';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

const load = () => rpc<Person[]>('golfer_blocked');

export default function Blocked() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Người đã chặn') }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  useLang();
  const from = useLoad(load);
  const { busy, error, run } = useAction();
  return (
    <LoadPage from={from}>
      {(people) => (
        <>
          <Text style={ui.muted}>{people.length ? tr('Bỏ chặn không tự kết bạn lại.') : tr('Bạn chưa chặn ai.')}</Text>
          <ErrorText text={error} />
          {people.map((p) => (
            <PersonRow key={p.code} name={p.name}>
              <Btn small quiet disabled={busy} text={tr('Bỏ chặn')} onPress={() => run(async () => { await rpc('golfer_unblock', { p_code: p.code }); from.set(people.filter((x) => x.code !== p.code)); })} />
            </PersonRow>
          ))}
        </>
      )}
    </LoadPage>
  );
}
