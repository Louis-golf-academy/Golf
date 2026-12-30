import { setLang, type Lang } from './core.ts';

let pack: Promise<unknown> | null = null;
let want: Lang = 'vi';
/**
 * Đổi ngôn ngữ. Chữ tiếng Anh chỉ tải khi có người chọn, để bản web tiếng Việt không nặng thêm.
 * 'old': người dùng đã chọn ngôn ngữ khác trong lúc đang tải. 'failed': chưa tải được, app giữ ngôn ngữ đang hiện
 */
export async function changeLang(next: Lang): Promise<'done' | 'old' | 'failed'> {
  want = next;
  if (next === 'en') {
    pack ??= import('./en');
    try {
      await pack;
    } catch {
      pack = null;
      return want === next ? 'failed' : 'old';
    }
    if (want !== next) return 'old';
  }
  setLang(next);
  return 'done';
}
