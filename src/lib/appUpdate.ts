import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

const AWAY = 30 * 60 * 1000;

/**
 * Tự nhận bản mới trên điện thoại. Lúc mở app, expo-updates tự tải bản mới và dùng ở lần mở sau.
 * Hook này lo trường hợp app nằm nền nhiều ngày: rời app trên 30 phút rồi quay lại thì tải và chạy bản mới luôn.
 */
export function useAppUpdate() {
  useEffect(() => {
    if (!Updates.isEnabled) return;
    // Ghi vào nhật ký máy để biết điện thoại đang chạy bản nào
    console.log(`[app-update] ${Updates.isEmbeddedLaunch ? 'embedded' : 'downloaded'} ${Updates.updateId}`);
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'background') leftAt = Date.now();
      if (state !== 'active' || leftAt === null) return;
      const away = Date.now() - leftAt;
      leftAt = null;
      if (away < AWAY) return;
      const backAt = Date.now();
      try {
        // Bản tải từ lúc mở app có thể đang chờ sẵn, khi đó fetch báo isNew = false nhưng vẫn cần chạy lại
        const check = await Updates.checkForUpdateAsync();
        if (!check.isAvailable) return;
        await Updates.fetchUpdateAsync();
        // Mạng chậm thì để lần mở sau, tránh ngắt lúc học viên đã bắt đầu đọc
        if (Date.now() - backAt < 10_000 && AppState.currentState === 'active') await Updates.reloadAsync();
      } catch {
        // Mất mạng: lần sau thử lại
      }
    });
    return () => sub.remove();
  }, []);
}
