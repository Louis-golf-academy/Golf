import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Paywall } from '../components/Paywall';
import { AcademyProvider } from '../lib/academy';
import { useAlertTaps } from '../lib/alerts';
import { useAppUpdate } from '../lib/appUpdate';
import { AuthProvider, authEnabled, useAuth } from '../lib/auth';
import { LiveProvider } from '../lib/live';
import { ProgressProvider, useProgress } from '../lib/progress';
import { useInviteLinks } from '../lib/invite';
import { PrefsProvider } from '../lib/prefs';
import { SocialProvider } from '../lib/social';
import { colors } from '../lib/theme';
import { UsageMeter } from '../lib/usage';
import { SimProvider, useGame } from '../sim/SimProvider';
import { tr } from '../i18n/core.ts';
import { useLang } from '../i18n/useLang';

/** Màn hình bị lỗi thì báo bằng tiếng Việt và cho thử lại, thay vì trang trắng */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useLang();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.sand }}>
      <Text style={{ fontSize: 17, lineHeight: 25, color: colors.ink, textAlign: 'center' }}>{tr('App vừa gặp lỗi. Tiến độ đã lưu của bạn vẫn còn.')}</Text>
      <Pressable onPress={retry} accessibilityRole="button" style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 28, backgroundColor: colors.green, justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{tr('Thử lại')}</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  useLang();
  useAppUpdate();
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        {/* Đọc xong lựa chọn ngôn ngữ mới vẽ app, để không nháy tiếng Việt rồi đổi */}
        <PrefsProvider loading={<Splash />}>
          <App />
        </PrefsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const Splash = () => (
  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green }}>
    <ActivityIndicator color="#fff" size="large" />
  </View>
);

function App() {
  const { status, user } = useAuth();
  if (status === 'loading') return <Splash />;
  return (
    <ProgressProvider key={user?.id ?? 'none'} userId={user?.id ?? null}>
      <UsageMeter userId={user?.id} />
      <LiveProvider>
        <Game>
          <SocialProvider signedIn={!!user}>
            <AcademyProvider key={user?.id ?? 'none'} userId={user?.id ?? null}>
              <Screens signedIn={!!user} />
              <Paywall />
            </AcademyProvider>
          </SocialProvider>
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
  useLang();
  return (
    <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel={tr('Về trang Hôm nay')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="home-outline" size={22} color="#fff" />
    </Pressable>
  );
}

/** Chưa đăng nhập thì về trang này. Bỏ trống thì thư viện tự chọn trang đầu theo bảng chữ cái, tức là trang ngôn ngữ */
const OUT = { name: 'sign-in' };

function Screens({ signedIn }: { signedIn: boolean }) {
  useLang();
  useAlertTaps();
  useInviteLinks(signedIn);
  return (
    <Stack
      screenOptions={({ navigation }) => ({
        // Phải là <HomeButton />: truyền thẳng HomeButton thì thư viện gọi nó như hàm thường, hook bên trong làm app Android văng khi mở trang khác
        headerLeft: navigation.canGoBack() ? undefined : () => <HomeButton />,
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.sand },
        headerBackTitle: tr('Quay lại'),
      })}
    >
      {/* Chưa cấu hình Supabase thì mở tự do, xem HUONG_DAN.md */}
      <Stack.Protected guard={signedIn || !authEnabled} redirectTo={OUT}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="lesson/[id]" options={{ title: '' }} />
        <Stack.Screen name="setup" options={{ title: tr('Hồ sơ golfer') }} />
        <Stack.Screen name="drill/[id]" options={{ title: tr('Tự luyện') }} />
        <Stack.Screen name="credits" options={{ title: tr('Nguồn ảnh') }} />
        <Stack.Screen name="videos" options={{ title: tr('Video học tập') }} />
        <Stack.Screen name="lesson-video/[id]" options={{ title: tr('Video học tập') }} />
        <Stack.Screen name="news" options={{ title: tr('Golf hôm nay') }} />
        <Stack.Screen name="tournaments" options={{ title: tr('Lịch giải golf') }} />
        <Stack.Screen name="scores" options={{ title: tr('Bảng điểm và kết quả') }} />
        <Stack.Screen name="golfer" options={{ title: 'Golfer' }} />
        <Stack.Screen name="simulation" options={{ title: tr('Chiến thuật') }} />
        <Stack.Screen name="golf-bag" options={{ title: tr('Túi gậy và trình độ') }} />
        <Stack.Screen name="round/[id]" options={{ title: tr('Kết quả') }} />
        <Stack.Screen name="alerts" options={{ title: tr('Thông báo') }} />
        <Stack.Screen name="reference" options={{ title: tr('Tra cứu') }} />
        <Stack.Screen name="ref/[key]" options={{ title: tr('Tra cứu') }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn} redirectTo={OUT}>
        <Stack.Screen name="library" options={{ title: tr('Kho bài học') }} />
        <Stack.Screen name="study/[id]" options={{ title: '' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: tr('Bài tập') }} />
        <Stack.Screen name="session/[id]" options={{ title: tr('Phiên tập') }} />
        <Stack.Screen name="admin-content" options={{ title: tr('Duyệt giáo trình') }} />
        <Stack.Screen name="admin-translations" options={{ title: tr('Bản dịch tiếng Anh') }} />
        <Stack.Screen name="translation/[id]" options={{ title: '' }} />
        <Stack.Screen name="review/[id]" options={{ title: tr('Duyệt nội dung') }} />
        <Stack.Screen name="account" options={{ title: tr('Tài khoản') }} />
        <Stack.Screen name="admin" options={{ title: tr('Tài khoản đăng ký') }} />
        <Stack.Screen name="order" options={{ title: tr('Đơn mua Premium') }} />
        <Stack.Screen name="admin-billing" options={{ title: tr('Gói và thanh toán') }} />
        <Stack.Screen name="reports" options={{ title: tr('Báo cáo từ người dùng') }} />
        <Stack.Screen name="friends" options={{ title: tr('Bạn bè') }} />
        <Stack.Screen name="friend-list" options={{ title: tr('Tất cả bạn golf') }} />
        <Stack.Screen name="friend/[code]" options={{ title: tr('Hồ sơ bạn') }} />
        <Stack.Screen name="add-friend" options={{ title: tr('Thêm bạn') }} />
        <Stack.Screen name="invite" options={{ title: tr('Lời mời kết bạn') }} />
        <Stack.Screen name="social-profile" options={{ title: tr('Hồ sơ và riêng tư') }} />
        <Stack.Screen name="blocked" options={{ title: tr('Người đã chặn') }} />
        <Stack.Screen name="notices" options={{ title: tr('Thông báo từ bạn bè') }} />
        <Stack.Screen name="share" options={{ title: tr('Chia sẻ thành tích') }} />
        <Stack.Screen name="my-posts" options={{ title: tr('Bài của tôi') }} />
        <Stack.Screen name="real-round" options={{ title: tr('Ghi vòng chơi thật') }} />
        <Stack.Screen name="challenges" options={{ title: tr('Thử thách') }} />
        <Stack.Screen name="challenge/new" options={{ title: tr('Tạo thử thách') }} />
        <Stack.Screen name="challenge/[id]" options={{ title: tr('Thử thách') }} />
        <Stack.Screen name="duel/[id]" options={{ title: tr('Đấu 2D') }} />
      </Stack.Protected>
      <Stack.Protected guard={authEnabled && !signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, title: tr('Đăng nhập') }} />
      </Stack.Protected>
      {/* Mở được cả khi chưa đăng nhập */}
      <Stack.Screen name="watch/[id]" options={{ title: tr('Golf hôm nay') }} />
      <Stack.Screen name="plans" options={{ title: tr('Gói Premium') }} />
      <Stack.Screen name="policy" options={{ title: tr('Chính sách mua gói') }} />
      <Stack.Screen name="locale" options={{ title: tr('Quốc gia và ngôn ngữ') }} />
    </Stack>
  );
}
