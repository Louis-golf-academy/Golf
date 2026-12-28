import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAlertTaps } from '../lib/alerts';
import { useAppUpdate } from '../lib/appUpdate';
import { AuthProvider, authEnabled, useAuth } from '../lib/auth';
import { LiveProvider } from '../lib/live';
import { ProgressProvider, useProgress } from '../lib/progress';
import { colors } from '../lib/theme';
import { SimProvider } from '../sim/SimProvider';

export default function RootLayout() {
  useAppUpdate();
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <App />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function App() {
  const { status, user } = useAuth();
  if (status === 'loading')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  return (
    <ProgressProvider key={user?.id ?? 'none'} userId={user?.id ?? null}>
      <LiveProvider>
        <Game>
          <Screens signedIn={!!user} />
        </Game>
      </LiveProvider>
    </ProgressProvider>
  );
}

/** Kết quả chơi mô phỏng cất chung với tiến độ học, nên theo tài khoản sang máy khác */
function Game({ children }: { children: ReactNode }) {
  const { rounds, addRound, ready } = useProgress();
  return (
    <SimProvider history={rounds} onFinish={ready ? addRound : null}>
      {children}
    </SimProvider>
  );
}

function Screens({ signedIn }: { signedIn: boolean }) {
  useAlertTaps();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.sand },
        headerBackTitle: 'Quay lại',
      }}
    >
      {/* Chưa cấu hình Supabase thì mở tự do, xem HUONG_DAN.md */}
      <Stack.Protected guard={signedIn || !authEnabled}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="lesson/[id]" options={{ title: '' }} />
        <Stack.Screen name="watch/[id]" options={{ title: 'Golf hôm nay' }} />
        <Stack.Screen name="tournaments" options={{ title: 'Lịch giải golf' }} />
        <Stack.Screen name="scores" options={{ title: 'Bảng điểm và kết quả' }} />
        <Stack.Screen name="golfer" options={{ title: 'Golfer' }} />
        <Stack.Screen name="simulation" options={{ title: 'Chiến thuật' }} />
        <Stack.Screen name="golf-bag" options={{ title: 'Túi gậy và trình độ' }} />
        <Stack.Screen name="round/[id]" options={{ title: 'Kết quả' }} />
        <Stack.Screen name="alerts" options={{ title: 'Thông báo' }} />
        <Stack.Screen name="reference" options={{ title: 'Tra cứu' }} />
        <Stack.Screen name="ref/[key]" options={{ title: 'Tra cứu' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="account" options={{ title: 'Tài khoản' }} />
      </Stack.Protected>
      <Stack.Protected guard={authEnabled && !signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Đăng nhập' }} />
      </Stack.Protected>
    </Stack>
  );
}
