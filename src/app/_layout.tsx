import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAlertTaps } from '../lib/alerts';
import { useAppUpdate } from '../lib/appUpdate';
import { AuthProvider, authEnabled, useAuth } from '../lib/auth';
import { LiveProvider } from '../lib/live';
import { ProgressProvider, useProgress } from '../lib/progress';
import { colors } from '../lib/theme';
import { SimProvider, useGame } from '../sim/SimProvider';

/** Màn hình bị lỗi thì báo bằng tiếng Việt và cho thử lại, thay vì trang trắng */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.sand }}>
      <Text style={{ fontSize: 17, lineHeight: 25, color: colors.ink, textAlign: 'center' }}>App vừa gặp lỗi. Tiến độ đã lưu của bạn vẫn còn.</Text>
      <Pressable onPress={retry} accessibilityRole="button" style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 28, backgroundColor: colors.green, justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Thử lại</Text>
      </Pressable>
    </View>
  );
}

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
      <SameLevel />
      {children}
    </SimProvider>
  );
}

/** Trình độ trong hồ sơ theo tài khoản; phần mô phỏng trên máy này đổi theo */
function SameLevel() {
  const { profile } = useProgress();
  const { ready, level, setLevel } = useGame();
  const want = profile?.level;
  useEffect(() => {
    if (ready && want && want !== level) setLevel(want);
  }, [ready, want, level, setLevel]);
  return null;
}

/** Mở thẳng một link thì chưa có trang trước để quay lại, nên cho nút về trang Hôm nay */
function HomeButton() {
  return (
    <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel="Về trang Hôm nay" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="home-outline" size={22} color="#fff" />
    </Pressable>
  );
}

/** Cài đặt nằm trong Tài khoản, nên quay lại đó thay vì về trang Hôm nay */
function BackToAccount() {
  return (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/account'))} accessibilityRole="button" accessibilityLabel="Quay lại Tài khoản" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="arrow-back" size={22} color="#fff" />
    </Pressable>
  );
}

function Screens({ signedIn }: { signedIn: boolean }) {
  useAlertTaps();
  return (
    <Stack
      screenOptions={({ navigation }) => ({
        headerLeft: navigation.canGoBack() ? undefined : HomeButton,
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.sand },
        headerBackTitle: 'Quay lại',
      })}
    >
      {/* Chưa cấu hình Supabase thì mở tự do, xem HUONG_DAN.md */}
      <Stack.Protected guard={signedIn || !authEnabled}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="lesson/[id]" options={{ title: '' }} />
        <Stack.Screen name="setup" options={{ title: 'Hồ sơ golfer' }} />
        <Stack.Screen name="drill/[id]" options={{ title: 'Tự luyện' }} />
        <Stack.Screen name="credits" options={{ title: 'Nguồn ảnh' }} />
        <Stack.Screen name="videos" options={{ title: 'Video học tập' }} />
        <Stack.Screen name="news" options={{ title: 'Golf hôm nay' }} />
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
        <Stack.Screen name="account-settings" options={{ title: 'Cài đặt tài khoản', headerLeft: BackToAccount }} />
        <Stack.Screen name="admin" options={{ title: 'Tài khoản đăng ký' }} />
      </Stack.Protected>
      <Stack.Protected guard={authEnabled && !signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Đăng nhập' }} />
      </Stack.Protected>
    </Stack>
  );
}
