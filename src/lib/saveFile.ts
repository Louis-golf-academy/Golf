import { Linking } from 'react-native';
import { supabase } from './supabase';
import { tr } from '../i18n/core.ts';

const BUCKET = 'admin-exports';
const LINK_SECONDS = 300;

/**
 * App đã cài không có phần lưu file, thêm vào thì mọi người phải cài lại app.
 * Nên file được đưa lên kho riêng của quản trị viên, rồi mở link dùng trong 5 phút để trình duyệt tải về máy.
 * Mỗi quản trị viên chỉ có một file, lần sau ghi đè lần trước.
 */
export async function saveXlsx(name: string, data: Uint8Array<ArrayBuffer>) {
  if (!supabase) throw new Error(tr('Chưa cấu hình Supabase'));
  const { data: auth } = await supabase.auth.getSession();
  const path = `${auth.session?.user.id}/su-dung.xlsx`;
  const box = supabase.storage.from(BUCKET);
  const up = await box.upload(path, data.buffer, { upsert: true, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  if (up.error) throw up.error;
  const link = await box.createSignedUrl(path, LINK_SECONDS, { download: name });
  if (link.error) throw link.error;
  await Linking.openURL(link.data.signedUrl);
}
