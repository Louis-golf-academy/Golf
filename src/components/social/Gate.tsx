import type { ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useSocial } from '../../lib/social';
import { errorText } from '../../lib/socialRules.ts';
import { colors } from '../../lib/theme';
import { ProfileForm } from './ProfileForm';
import { ui } from './ui';

/** Màn hình bạn bè nào cũng cần hồ sơ; chưa có thì tạo ngay tại chỗ rồi đi tiếp, không mất trang đang mở */
export function Gate({ children }: { children: ReactNode }) {
  const { me, off, profile } = useSocial();
  if (off || profile?.banned) return <Text style={[ui.text, { padding: 24, textAlign: 'center' }]}>{errorText(profile?.banned ? 'BANNED' : 'OFF')}</Text>;
  if (!me)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  return profile ? children : <ProfileForm />;
}
