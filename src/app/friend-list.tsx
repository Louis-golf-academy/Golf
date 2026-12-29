import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Field } from '../components/Field';
import { Gate } from '../components/social/Gate';
import { LoadPage, PersonRow, ui } from '../components/social/ui';
import { useLoad } from '../lib/social';
import { rpc } from '../lib/socialApi';
import type { Home } from '../lib/socialRules.ts';
import { fold } from '../lib/fold.ts';
import { LEVELS } from '../sim/config.ts';

const load = () => rpc<Home>('social_home');

export default function FriendList() {
  return (
    <>
      <Stack.Screen options={{ title: 'Tất cả bạn golf' }} />
      <Gate>
        <List />
      </Gate>
    </>
  );
}
function List() {
  const from = useLoad(load);
  const [q, setQ] = useState('');
  return (
    <LoadPage from={from}>
      {({ friends }) => {
        const shown = friends.filter((f) => fold(f.name).includes(fold(q)) || f.code.includes(q.toUpperCase()));
        return (
          <>
            <Field label="Tìm trong danh sách bạn" value={q} onChangeText={setQ} />
            {shown.length === 0 && <Text style={ui.muted}>Không có ai khớp.</Text>}
            <View style={{ gap: 4 }}>
              {shown.map((f) => (
                <PersonRow key={f.code} name={f.name} sub={[f.level && LEVELS[f.level].label, f.code].filter(Boolean).join(' · ')} onPress={() => router.push({ pathname: '/friend/[code]', params: { code: f.code } })} />
              ))}
            </View>
          </>
        );
      }}
    </LoadPage>
  );
}
