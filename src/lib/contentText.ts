// Lấy các đoạn chữ sửa được trong một mục giáo trình, để trang duyệt hiện thành ô nhập (test: npm run test:academy).
import { tr } from '../i18n/core.ts';

const LABELS: Record<string, string> = { get title() { return tr('Tiêu đề'); }, get kicker() { return tr('Nhãn phần'); }, get text() { return tr('Đoạn văn'); }, get label() { return tr('Nhãn'); }, get caption() { return tr('Chú thích hình'); }, get note() { return tr('Ghi chú'); }, get q() { return tr('Câu hỏi'); }, get options() { return tr('Phương án'); }, get explain() { return tr('Giải thích'); }, get why() { return tr('Giải thích'); }, get how() { return tr('Bước làm'); }, get gear() { return tr('Dụng cụ'); }, get place() { return tr('Nơi tập'); }, get safety() { return tr('An toàn'); }, get url() { return tr('Đường dẫn video'); }, get rows() { return tr('Ô bảng'); }, get see() { return tr('Nhìn hình'); }, get plain() { return tr('Nói dễ hiểu'); } };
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
