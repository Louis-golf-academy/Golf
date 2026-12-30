// Lấy các đoạn chữ sửa được trong một mục giáo trình, để trang duyệt hiện thành ô nhập (test: npm run test:academy).
const LABELS: Record<string, string> = { title: 'Tiêu đề', kicker: 'Nhãn phần', text: 'Đoạn văn', label: 'Nhãn', caption: 'Chú thích hình', note: 'Ghi chú', q: 'Câu hỏi', why: 'Giải thích', how: 'Bước làm', gear: 'Dụng cụ', place: 'Nơi tập', safety: 'An toàn', url: 'Đường dẫn video', rows: 'Ô bảng', see: 'Nhìn hình', plain: 'Nói dễ hiểu' };
export type TextField = { path: (string | number)[]; label: string; value: string };

/** Đi hết nội dung, bỏ qua hình và các mã máy dùng */
export function textFields(v: unknown, path: (string | number)[] = []): TextField[] {
  if (typeof v === 'string') {
    const key = [...path].reverse().find((k) => typeof k === 'string') as string;
    return LABELS[key] && !path.includes('links') ? [{ path, label: LABELS[key], value: v }] : [];
  }
  if (Array.isArray(v)) return v.flatMap((x, i) => textFields(x, [...path, i]));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => k === 'sim' ? [] : textFields(x, [...path, k]));
  return [];
}
export function setAt<T>(v: T, path: (string | number)[], value: unknown): T {
  if (!path.length) return value as T;
  const [k, ...rest] = path;
  const copy = (Array.isArray(v) ? [...v] : { ...v }) as any;
  copy[k] = setAt(copy[k], rest, value);
  return copy;
}
