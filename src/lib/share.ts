import { Platform, Share } from 'react-native';

/** Mở bảng chia sẻ của máy. Trình duyệt không có bảng này thì chép link; trả về true khi đã chép */
export async function shareLink(title: string, url: string): Promise<boolean> {
  try {
    if (Platform.OS !== 'web') {
      await Share.share(Platform.OS === 'ios' ? { message: title, url } : { title, message: `${title}\n${url}` });
      return false;
    }
    if (navigator.share) {
      await navigator.share({ title, url });
      return false;
    }
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    // Người dùng đóng bảng chia sẻ
    return false;
  }
}

/** Gửi một đoạn chữ qua bảng chia sẻ (có sẵn nút chép trên điện thoại); trình duyệt thì chép luôn, trả về true khi đã chép */
export async function shareText(text: string): Promise<boolean> {
  try {
    if (Platform.OS !== 'web') {
      await Share.share({ message: text });
      return false;
    }
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
