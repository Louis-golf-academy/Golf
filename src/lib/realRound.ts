import { errorText, type RealRound } from './socialRules.ts';
import { tr } from '../i18n/core.ts';

/** Đọc form ghi vòng thật (test: npm run test:social). Máy chủ kiểm tra lại lần nữa */
export function parseRound(f: { course: string; date: string; tee: string; holes: number; par: string; total: string; strokes: string[] | null }, now = new Date()): { round: RealRound } | { error: string } {
  const course = f.course.trim();
  if (course.length < 2) return { error: tr('Hãy nhập tên sân.') };
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(f.date.trim());
  const day = m && new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (!m || !day || day.getMonth() !== Number(m[2]) - 1 || day.getDate() !== Number(m[1])) return { error: tr('Ngày chơi cần theo dạng ngày/tháng/năm, ví dụ 29/12/2026.') };
  if (day > now) return { error: tr('Ngày chơi không được ở tương lai.') };
  if (!Number.isInteger(f.holes) || f.holes < 1 || f.holes > 18) return { error: tr('Số hố cần từ 1 đến 18.') };
  const date = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  let strokes: number[] | undefined;
  let total: number;
  if (f.strokes) {
    strokes = Array.from({ length: f.holes }, (_, i) => Number(f.strokes![i] || 0));
    if (strokes.some((s) => !Number.isInteger(s) || s < 1 || s > 20)) return { error: errorText('BAD_SCORE') };
    total = strokes.reduce((a, b) => a + b, 0);
  } else {
    total = Number(f.total);
    if (!Number.isInteger(total) || total < f.holes || total > f.holes * 20) return { error: tr('Tổng gậy cần từ {0} đến {1}.', f.holes, f.holes * 20) };
  }
  const par = f.par.trim() ? Number(f.par) : undefined;
  if (par !== undefined && (!Number.isInteger(par) || par < f.holes * 3 || par > f.holes * 6)) return { error: tr('Par chưa hợp với số hố đã chơi.') };
  return { round: { course, date, holes: f.holes, total, ...(strokes && { strokes }), ...(par !== undefined && { par }), ...(f.tee.trim() && { tee: f.tee.trim() }) } };
}
