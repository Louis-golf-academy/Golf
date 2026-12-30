// Trạng thái bản dịch của từng mục cho trang quản trị (test: npm run test:l10n).
/** Một dòng của admin_l10n_list. src, srcLive: bản gốc mới nhất và bản gốc đang dùng. v, live: bản dịch mới nhất và bản đang dùng. sv, liveSv: chúng dịch theo bản gốc nào */
export type Row = { src: number; srcLive: number | null; v: number | null; live: number | null; sv: number | null; liveSv: number | null; edited: boolean | null; issues: number };
export type L10nState = 'missing' | 'stale' | 'draft' | 'live';

/** Học viên chỉ thấy bản dịch khi nó khớp bản gốc đang dùng, nên bản dịch theo bản gốc cũ luôn là 'stale' dù đã duyệt */
export function l10nState(r: Row | undefined): L10nState {
  if (!r || r.v == null) return 'missing';
  if (r.sv !== r.src && r.sv !== r.srcLive) return 'stale';
  return r.live === r.v ? 'live' : 'draft';
}
/** Học viên chọn tiếng Anh đang thấy bản dịch của mục này */
export const shown = (r: Row | undefined) => !!r && r.srcLive != null && r.live != null && r.liveSv === r.srcLive;
/** Phần trăm mục đang dùng đã có bản dịch hiện cho học viên, làm tròn xuống để chỉ báo 100% khi đủ hẳn */
export function coverage(rows: Record<string, Row>): { done: number; all: number; percent: number } {
  const used = Object.values(rows).filter((r) => r.srcLive != null);
  const done = used.filter(shown).length;
  return { done, all: used.length, percent: used.length ? Math.floor((done / used.length) * 100) : 0 };
}
