import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { Gate } from '../components/social/Gate';
import { ProfileForm } from '../components/social/ProfileForm';
import { Btn } from '../components/social/ui';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

export default function SocialProfile() {
  useLang();
  return (
    <>
      <Stack.Screen options={{ title: tr('Hồ sơ và riêng tư') }} />
      <Gate>
        <View style={{ flex: 1 }}>
          <ProfileForm onSaved={() => router.back()} />
          <View style={{ padding: 16, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
            <Btn quiet icon="ban-outline" text={tr('Người đã chặn')} onPress={() => router.push('/blocked')} />
            <Text />
          </View>
        </View>
      </Gate>
    </>
  );
}
