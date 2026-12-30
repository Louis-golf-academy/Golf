import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/theme';
import { tr } from '../../i18n/core.ts';
import { useLang } from '../../i18n/useLang';

type IconName = ComponentProps<typeof Ionicons>['name'];
const icon =
  (name: IconName) => {
    function TabIcon({ color, size }: { color: unknown; size: number }) {
      return <Ionicons name={name} color={color as string} size={size} />;
    }
    return TabIcon;
  };

export default function TabsLayout() {
  useLang();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        // Biểu tượng trên, chữ dưới ở mọi cỡ màn hình; máy hẹp hơn 350 thì chữ nhỏ lại để "Chiến thuật" không bị cắt
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: width < 350 ? 11 : 12, fontWeight: '600', marginHorizontal: -6, maxWidth: '130%' },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarAllowFontScaling: false,
        tabBarStyle: { height: 62 + insets.bottom },
        sceneStyle: { backgroundColor: colors.sand },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr('Hôm nay'), headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="learn" options={{ title: tr('Học'), headerShown: false, tabBarIcon: icon('book') }} />
      <Tabs.Screen name="practice" options={{ title: tr('Tập'), headerTitle: tr('Luyện tập'), tabBarIcon: icon('barbell') }} />
      <Tabs.Screen name="tactics" options={{ title: tr('Chiến thuật'), headerTitle: tr('Chiến thuật trên sân'), tabBarIcon: icon('flag') }} />
      <Tabs.Screen name="progress" options={{ title: tr('Tiến độ'), tabBarIcon: icon('stats-chart') }} />
    </Tabs>
  );
}
