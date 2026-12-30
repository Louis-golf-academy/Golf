// Lấy chữ cần dịch ra khỏi một mục nội dung và đặt bản dịch vào đúng chỗ (test: npm run test:l10n).
// Bản dịch chỉ là các câu chữ theo đường dẫn, nên mã bài, mức đạt, link, hình và cấu trúc luôn lấy từ bản gốc.
export type Texts = Record<string, string>;

const VI = /[\u00C0-\u1EF9]/;
/** Mã máy dùng, không bao giờ dịch */
const CODE = new Set(['url', 'src', 'k', 't', 'type', 'skill', 'levels', 'clubs', 'club', 'mode', 'tone', 'id', 'parent', 'rel', 'suggested', 'v', 'slope']);

/** Mọi câu có chữ Việt, theo đường dẫn như "pages.0.blocks.3.text" */
export function textsOf(v: unknown, path = '', key = '', out: Texts = {}): Texts {
  if (typeof v === 'string') {
    if (VI.test(v) && !CODE.has(key) && !v.startsWith('data:')) out[path] = v;
  } else if (Array.isArray(v)) v.forEach((x, i) => textsOf(x, path ? `${path}.${i}` : String(i), key, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) textsOf(x, path ? `${path}.${k}` : k, k, out);
  return out;
}

/** Bản đã đặt chữ dịch. Nhãn gốc của hộp và của trang được giữ ở `raw`, vì biểu tượng và loại trang nhận theo nhãn gốc */
export function withTexts<T>(v: T, texts: Texts, path = ''): T {
  if (typeof v === 'string') return (texts[path] ?? v) as T;
  if (Array.isArray(v)) return v.map((x, i) => withTexts(x, texts, path ? `${path}.${i}` : String(i))) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = withTexts(x, texts, path ? `${path}.${k}` : k);
    const raw = (v as Record<string, unknown>).kicker ?? ((v as Record<string, unknown>).t === 'callout' ? (v as Record<string, unknown>).label : undefined);
    if (raw !== undefined) out.raw = raw;
    // Bộ lọc nơi tập nhận theo chữ gốc
    if ('place' in v) out.placeRaw = (v as Record<string, unknown>).place;
    return out as T;
  }
  return v;
}

const WORD_NUMBERS: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
/** Các số trong câu, để so bản dịch với bản gốc. 12,5 và 12.5 là một; 1.000 và 1,000 là một */
export const numbersOf = (s: string) =>
  (s.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) => WORD_NUMBERS[w]).match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => (/^\d{1,3}([.,]\d{3})+$/.test(n) ? n.replace(/[.,]/g, '') : n.replace(/,/g, '.'))).sort();

export type Problem = { path: string; kind: 'missing' | 'extra' | 'vietnamese' | 'number' | 'token' | 'long' };
/** Kiểm tra tự động trước khi duyệt. 'missing', 'extra' và 'token' thì không cho nhập */
export function checkTexts(source: Texts, texts: Texts): Problem[] {
  const out: Problem[] = [];
  for (const [path, s] of Object.entries(source)) {
    const x = texts[path];
    if (!x?.trim()) { out.push({ path, kind: 'missing' }); continue; }
    if (/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(x)) out.push({ path, kind: 'vietnamese' });
    const have = numbersOf(x);
    if ((s.match(/\d+(?:[.,]\d+)*/g) ?? []).length && numbersOf(s).some((n) => { const i = have.indexOf(n); if (i < 0) return true; have.splice(i, 1); return false; })) out.push({ path, kind: 'number' });
    if ((s.match(/\{\w+\}/g) ?? []).sort().join() !== (x.match(/\{\w+\}/g) ?? []).sort().join()) out.push({ path, kind: 'token' });
    if (x.length > s.length * 2.2 + 30) out.push({ path, kind: 'long' });
  }
  // Biểu đồ gửi kèm trong bài có chữ nằm trong hình, nên bản dịch được đổi cả hình
  for (const [path, x] of Object.entries(texts)) if (!(path in source) && !(path.endsWith('.src') && x.startsWith('data:image/'))) out.push({ path, kind: 'extra' });
  return out;
}
