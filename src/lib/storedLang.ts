import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Country, Lang } from '../i18n/core.ts';
import { changeLang } from '../i18n/load';

/** Ngôn ngữ và quốc gia đang hiện. Tách khỏi prefs.tsx để tác vụ thông báo chạy nền đọc được mà không kéo theo giao diện */
export const NOW_KEY = 'golf-louis/prefs/v1:now';
export async function loadStoredLang(): Promise<Country> {
  try {
    const now = JSON.parse((await AsyncStorage.getItem(NOW_KEY)) ?? 'null') as { lang: Lang; country: Country } | null;
    if (now?.lang) await changeLang(now.lang);
    return now?.country ?? 'VN';
  } catch {
    return 'VN';
  }
}
