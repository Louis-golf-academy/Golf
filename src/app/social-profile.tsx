import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { Gate } from '../components/social/Gate';
import { ProfileForm } from '../components/social/ProfileForm';
import { Btn } from '../components/social/ui';

export default function SocialProfile() {
  return (
    <>
      <Stack.Screen options={{ title: 'Hồ sơ và riêng tư' }} />
      <Gate>
        <View style={{ flex: 1 }}>
          <ProfileForm onSaved={() => router.back()} />
          <View style={{ padding: 16, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
            <Btn quiet icon="ban-outline" text="Người đã chặn" onPress={() => router.push('/blocked')} />
            <Text />
          </View>
        </View>
      </Gate>
    </>
  );
}
