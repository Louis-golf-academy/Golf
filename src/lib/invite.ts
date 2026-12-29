import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Đổi khi app có tên miền riêng */
export const SITE = process.env.EXPO_PUBLIC_SITE_URL ?? 'https://louis-golf-academy.github.io/Golf';
const WAITING = 'golf-louis/invite-waiting/v1';
const MINE = 'golf-louis/invite-mine/v1';

export const inviteUrl = (token: string) => `${SITE}/invite?t=${token}`;
export const appUrl = (token: string) => `golflouis://invite?t=${token}`;
export const tokenIn = (url: string | null | undefined) => /[/]invite[/]?\?(?:.*&)?t=([0-9a-f]{32,128})(?:&|#|$)/.exec(url ?? '')?.[1] ?? null;

/** Link mời của mình chỉ có bản gốc trên máy này; máy chủ chỉ giữ mã băm */
export type MyInvite = { token: string; until: number };
export async function readMine(code: string): Promise<MyInvite | null> {
  const saved = JSON.parse((await AsyncStorage.getItem(`${MINE}/${code}`)) ?? 'null') as MyInvite | null;
  return saved && saved.until > Date.now() + 3600_000 ? saved : null;
}
export async function saveMine(code: string, token: string | null) {
  if (!token) {
    await AsyncStorage.removeItem(`${MINE}/${code}`);
    return null;
  }
  const mine = { token, until: Date.now() + 7 * 86400_000 };
  await AsyncStorage.setItem(`${MINE}/${code}`, JSON.stringify(mine));
  return mine;
}
export const forgetWaiting = () => AsyncStorage.removeItem(WAITING).catch(() => {});

// Lưu ngay khi trang vừa mở: lúc chưa đăng nhập, app sẽ chuyển sang màn hình đăng nhập và mất địa chỉ này
const opened = Platform.OS === 'web' && typeof location !== 'undefined' ? tokenIn(location.href) : null;
if (opened) AsyncStorage.setItem(WAITING, opened).catch(() => {});

/** Mở app bằng link mời khi chưa đăng nhập: đăng nhập xong thì trở lại đúng lời mời */
export function useInviteLinks(signedIn: boolean) {
  useEffect(() => {
    let live = true;
    const keep = (url: string | null) => {
      const token = tokenIn(url);
      return token ? AsyncStorage.setItem(WAITING, token) : Promise.resolve();
    };
    const go = async () => {
      const token = signedIn ? await AsyncStorage.getItem(WAITING) : null;
      if (!live || !token) return;
      await forgetWaiting();
      router.push({ pathname: '/invite', params: { t: token } });
    };
    if (Platform.OS === 'web') {
      // Đang đứng ở trang lời mời thì không mở thêm một trang nữa
      if (!/\/invite\/?$/.test(location.pathname)) go().catch(() => {});
      return () => {
        live = false;
      };
    }
    // Đã đăng nhập thì expo-router tự mở link; chưa thì giữ lại, đăng nhập xong mới mở
    (signedIn ? go() : Linking.getInitialURL().then(keep)).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (!signedIn) keep(url).catch(() => {});
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [signedIn]);
}
