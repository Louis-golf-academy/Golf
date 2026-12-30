// Nạp giáo trình hoặc bản dịch từ một file. Dùng chung cho hai trang quản trị, nên chọn file nào ở trang nào cũng đúng (test: npm run test:l10n).
import { tr } from '../i18n/core.ts';

type Call = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
type File = { locale: 'vi' | 'en'; items: unknown[] };
const CHUNK = 15;

/** File giáo trình tiếng Việt là một danh sách. File bản dịch là {locale, items}. null khi là file khác */
export function readContentFile(text: string): File | null {
  let file: { locale?: unknown; items?: unknown } | unknown[] | null = null;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {}
  const list = Array.isArray(file) ? file : file?.locale === 'en' && Array.isArray(file.items) ? file.items : [];
  return list.length ? { locale: Array.isArray(file) ? 'vi' : 'en', items: list } : null;
}

/** Nạp từng phần, trả về câu báo kết quả. Mọi thứ nạp vào đều chờ duyệt */
export async function importContent({ locale, items }: File, call: Call, say: (note: string) => void): Promise<string> {
  const got = { added: 0, same: 0, kept: 0, changed: [] as string[], unknown: [] as string[] };
  let fresh = 0;
  for (let n = 0; n < items.length; n += CHUNK) {
    say(tr('Đang nạp {0}/{1}…', n, items.length));
    const part = items.slice(n, n + CHUNK);
    if (locale === 'vi') {
      fresh += await call<number>('admin_content_import', { p_items: part, p_from: n });
      continue;
    }
    const r = await call<typeof got>('admin_l10n_import', { p_locale: locale, p_items: part });
    got.added += r.added;
    got.same += r.same;
    got.kept += r.kept;
    got.changed.push(...r.changed);
    got.unknown.push(...r.unknown);
  }
  if (locale === 'vi') return tr('Đã nạp {0} mục, {1} mục mới hoặc có thay đổi. Tất cả đang chờ duyệt.', items.length, fresh);
  const odd = [...got.changed, ...got.unknown];
  return [
    tr('Đã nạp {0} bản dịch mới, đang chờ duyệt. {1} mục không đổi, {2} mục giữ bản bạn đã sửa tay.', got.added, got.same, got.kept),
    odd.length ? tr('{0} mục không khớp giáo trình trên máy chủ nên chưa nạp: {1}', odd.length, odd.slice(0, 12).join(', ') + (odd.length > 12 ? '…' : '')) : '',
  ].filter(Boolean).join(' ');
}
