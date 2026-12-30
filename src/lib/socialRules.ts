// Kiểu dữ liệu và câu chữ của phần bạn bè, hàm thuần (test: npm run test:social).
import { drillOf } from '../content/drills.ts';
import type { ContestConfig, ContestHole } from '../sim/contest.ts';
import { holeOf } from '../sim/holes.ts';
import { vsPar } from '../sim/round.ts';
import type { Level } from '../sim/types.ts';

export type Person = { code: string; name: string };
export type Golfer = Person & { level: Level | null; byName: boolean; banned: boolean };
export type SocialMe = { off?: boolean; profile?: Golfer | null; requests?: number; invites?: number; unseen?: number };
export type Ask = Person & { id: string; expires: string };
export type Friend = Person & { level: Level | null };
export type Relation = 'friend' | 'sent' | 'received' | 'self' | 'none';

export type RealRound = { course: string; date: string; tee?: string; holes: number; strokes?: number[]; total: number; par?: number };
export type PostBody =
  | { kind: 'lesson'; data: { lesson: number } }
  | { kind: 'drill'; data: { drill: string; hit: number; of: number } }
  | { kind: 'sim'; data: { holes: ContestHole[]; strokes: number; tee: number } }
  | { kind: 'round'; data: RealRound };
export type Post = PostBody & { id: string; by: Person; mine: boolean; shared: boolean; at: string; cheers: number; cheered: boolean };

export type DrillConfig = { drill: string; target: number; of: number };
export type PlayerStatus = 'invited' | 'accepted' | 'declined' | 'expired' | 'withdrawn' | 'playing' | 'finished' | 'dnf';
export type Player = { me: boolean; host: boolean; name: string; code: string | null; status: PlayerStatus; holes: number; score: number | null; result: { holes: ContestHole[] } | null };
export type Challenge = {
  id: string;
  status: 'open' | 'active' | 'completed' | 'no_contest' | 'expired' | 'cancelled' | 'void';
  deadline: string;
  created: string;
  closed: string | null;
  inviteClosed: boolean;
  host: boolean;
  note: string | null;
  started: boolean;
  joined: number;
  players: Player[];
} & ({ kind: 'sim'; config: ContestConfig } | { kind: 'drill'; config: DrillConfig });
export type Home = { incoming: Ask[]; outgoing: Ask[]; friends: Friend[]; challenges: Challenge[] };
export type Notice = { id: number; kind: string; by: Person | null; entity: string | null; at: string; seen: boolean; cheers: number | null };

const ERRORS: Record<string, string> = {
  NETWORK: 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.',
  OFF: 'Tính năng bạn bè đang tạm tắt.',
  SIGN_IN: 'Hãy đăng nhập lại.',
  NO_PROFILE: 'Hãy tạo hồ sơ bạn bè trước.',
  BANNED: 'Tính năng bạn bè của tài khoản này đang bị khóa. Hãy liên hệ học viện.',
  TOO_MANY: 'Bạn thao tác quá nhiều lần. Hãy thử lại sau.',
  NOT_FOUND: 'Không tìm thấy, hoặc bạn không còn quyền xem.',
  SELF: 'Đây là mã của chính bạn.',
  BAD_NAME: 'Tên cần từ 2 đến 30 ký tự và có chữ cái.',
  NAME_CONTACT: 'Tên không được chứa email, link hay số điện thoại.',
  TERMS: 'Hãy đồng ý Điều khoản sử dụng để tiếp tục.',
  REQUEST_GONE: 'Lời mời này không còn hiệu lực.',
  FRIENDS_FULL: 'Danh sách bạn đã đầy (500 người).',
  BAD_INPUT: 'Thông tin chưa hợp lệ. Hãy kiểm tra lại.',
  BAD_SCORE: 'Mỗi hố cần từ 1 đến 20 gậy, và nhập đủ các hố.',
  BAD_TOTAL: 'Tổng gậy không khớp với điểm từng hố.',
  BAD_PLAYERS: 'Chọn từ 1 đến 3 người bạn.',
  NOT_FRIEND: 'Có người không còn trong danh sách bạn.',
  COURSE_UNAVAILABLE: 'Sân này vừa được cập nhật nên trận không chơi tiếp được. Hãy tạo thử thách mới.',
  CHALLENGE_CLOSED: 'Thử thách đã đóng hoặc đã hết hạn.',
  ALREADY_STARTED: 'Đã có người bắt đầu chơi nên không hủy được nữa.',
  NEED_TWO: 'Cần ít nhất hai người nhận lời mới bắt đầu được.',
  MEMBERS: 'Bài này dành cho thành viên. Hãy liên hệ học viện để mở.',
  ADMIN: 'Chỉ tài khoản quản trị làm được việc này.',
  CONFLICT: 'Phiên tập này đã được ghi tiếp trên máy khác.',
  STALE: 'Lượt này đã được chơi tiếp trên máy khác.',
};
export const errorText = (code: string) => ERRORS[code] ?? ERRORS.NETWORK;

export const isOpen = (c: Challenge) => c.status === 'open' || c.status === 'active';
export const minePlayer = (c: Challenge) => c.players.find((p) => p.me)!;
const shortHole = (id: string) => holeOf(id).name.replace('Long Biên ', '');
export const holesText = (holes: string[]) => (holes.length === 1 ? `Hố ${shortHole(holes[0])}` : `Hố ${shortHole(holes[0])}–${shortHole(holes[holes.length - 1])}`);
export const parSum = (holes: string[]) => holes.reduce((n, h) => n + holeOf(h).par, 0);

export function challengeTitle(c: Challenge) {
  if (c.kind === 'drill') return drillOf(c.config.drill)?.title ?? 'Bài tập';
  return c.config.holes.length === 1 ? `Đấu 1 hố Long Biên` : `Đấu ${c.config.holes.length} hố Long Biên`;
}
export const challengeSub = (c: Challenge) => (c.kind === 'drill' ? `Bài tập, ${c.config.of} lần, tự ghi nhận` : `${holesText(c.config.holes)}, tee ${holeOf(c.config.holes[0]).tees[c.config.tee].label.toLowerCase()}, mô phỏng`);

export function leftText(iso: string, now = Date.now()) {
  const m = Math.ceil((new Date(iso).getTime() - now) / 60_000);
  if (m <= 0) return 'Đã hết hạn';
  if (m < 60) return `Còn ${m} phút`;
  const h = Math.floor(m / 60);
  if (h > 48) return `Còn ${Math.round(h / 24)} ngày`;
  return h < 10 && m % 60 ? `Còn ${h} giờ ${m % 60} phút` : `Còn ${h} giờ`;
}
export function agoText(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  if (m < 60 * 24) return `${Math.floor(m / 60)} giờ trước`;
  if (m < 60 * 24 * 7) return `${Math.floor(m / 60 / 24)} ngày trước`;
  return dateText(iso);
}
export function dateText(iso: string) {
  // Ngày trơn (2026-12-20) phải giữ nguyên ngày, không đổi theo múi giờ
  const [y, m, d] = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').map(Number) : [new Date(iso).getFullYear(), new Date(iso).getMonth() + 1, new Date(iso).getDate()];
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export type Rank = { player: Player; place: number | null; tied: boolean };
/** Xếp hạng: ít gậy hơn (hoặc nhiều lần đạt hơn) đứng trên, bằng nhau thì đồng hạng. Người chưa xong không có hạng */
export function ranking(c: Challenge): Rank[] {
  const better = (a: number, b: number) => (c.kind === 'sim' ? a < b : a > b);
  const done = c.players.filter((p) => p.status === 'finished' && p.score !== null).sort((a, b) => (better(a.score!, b.score!) ? -1 : better(b.score!, a.score!) ? 1 : 0));
  const ranked = done.map((player) => ({ player, place: 1 + done.filter((x) => better(x.score!, player.score!)).length, tied: done.filter((x) => x.score === player.score).length > 1 }));
  return [...ranked, ...c.players.filter((p) => !done.includes(p)).map((player) => ({ player, place: null, tied: false }))];
}

export function headline(c: Challenge): { title: string; note: string } {
  const me = minePlayer(c);
  if (c.status === 'void') return { title: 'Kết quả đã hủy', note: c.note || 'Học viện hủy trận này vì lỗi dữ liệu. Hãy đấu lại.' };
  if (c.status === 'cancelled') return { title: 'Thử thách đã hủy', note: 'Người tạo đã hủy trước khi có ai chơi.' };
  if (c.status === 'expired') return { title: 'Chưa đủ người chơi', note: 'Cần ít nhất hai người nhận lời, nên trận này không có kết quả.' };
  if (c.status === 'no_contest') return { title: 'Không có người thắng', note: me.status === 'finished' ? 'Kết quả của bạn vẫn được lưu, nhưng người còn lại chưa vào chơi.' : 'Cần ít nhất hai người chơi xong.' };
  const mine = ranking(c).find((r) => r.player.me)!;
  if (mine.place === null) return { title: me.status === 'dnf' ? 'Bạn chưa hoàn thành' : 'Đã có kết quả', note: 'Người chưa chơi xong không được xếp hạng.' };
  if (c.players.filter((p) => p.status === 'finished').length === 1) return { title: 'Bạn thắng', note: 'Đối thủ đã bỏ cuộc giữa chừng.' };
  if (mine.place === 1) return mine.tied ? { title: 'Đồng hạng nhất', note: 'Bằng điểm nhau, không tính ai chơi nhanh hơn.' } : { title: 'Bạn thắng!', note: c.kind === 'sim' ? 'Ít gậy nhất trong nhóm.' : 'Đạt nhiều nhất trong nhóm.' };
  return { title: `Bạn xếp hạng ${mine.place}`, note: 'Rủ bạn đấu lại để gỡ nhé.' };
}

export const scoreText = (c: Challenge, score: number) => (c.kind === 'sim' ? `${score} gậy (${vsPar(score - parSum(c.config.holes))})` : `${score}/${c.config.of}`);

/** Tối đa hai điều nên xem lại, rút từ chính số gậy của người chơi */
export function tips(holes: ContestHole[]): { text: string; lesson: number }[] {
  const out: { text: string; lesson: number; weight: number }[] = [];
  const penalties = holes.reduce((n, h) => n + h.penalties, 0);
  const extra = holes.reduce((n, h) => n + Math.max(0, h.putts - 2), 0);
  const picked = holes.filter((h) => h.pickup).map((h) => shortHole(h.hole));
  if (penalties) out.push({ text: `Mất ${penalties} gậy phạt. Ngắm vào vùng rộng hơn khi có nước hoặc OB.`, lesson: 12, weight: penalties * 2 });
  if (extra) out.push({ text: `Có ${extra} putt thừa. Ưu tiên lăn bóng tới gần lỗ ở putt đầu.`, lesson: 11, weight: extra });
  if (picked.length) out.push({ text: `Chạm giới hạn gậy ở hố ${picked.join(', ')}. Chọn cú an toàn sớm hơn.`, lesson: 12, weight: picked.length * 3 });
  return out.sort((a, b) => b.weight - a.weight).slice(0, 2);
}

/** Nhãn nguồn: để không ai nhầm điểm mô phỏng với golf thật */
export const SOURCE: Record<Post['kind'], string> = { lesson: 'HOÀN THÀNH', drill: 'TỰ GHI NHẬN', sim: 'MÔ PHỎNG', round: 'TỰ GHI NHẬN' };
export function postLines(p: PostBody): { title: string; big: string; sub: string } {
  switch (p.kind) {
    case 'lesson':
      return { title: 'Bài học', big: `Buổi ${p.data.lesson}`, sub: 'Đã học xong buổi này' };
    case 'drill':
      return { title: `Luyện tập · ${drillOf(p.data.drill)?.title ?? 'Bài tập'}`, big: `${p.data.hit}/${p.data.of}`, sub: `${Math.round((p.data.hit / p.data.of) * 100)}% thành công` };
    case 'sim': {
      const holes = p.data.holes.map((h) => h.hole);
      return { title: `Sân 2D Long Biên · ${holesText(holes)}`, big: `${p.data.strokes} gậy`, sub: `${vsPar(p.data.strokes - parSum(holes))} so với par ${parSum(holes)}, tee ${holeOf(holes[0]).tees[p.data.tee].label.toLowerCase()}` };
    }
    case 'round': {
      const { course, holes, total, par, date, tee } = p.data;
      return { title: `Vòng thật · ${course}`, big: `${total} gậy`, sub: [`${holes} hố`, par && `${vsPar(total - par)} so với par ${par}`, tee && `tee ${tee}`, dateText(date)].filter(Boolean).join(', ') };
    }
  }
}

export const REASONS: { key: string; label: string }[] = [
  { key: 'spam', label: 'Làm phiền, quảng cáo' },
  { key: 'name', label: 'Tên không phù hợp' },
  { key: 'content', label: 'Nội dung không phù hợp' },
  { key: 'harass', label: 'Quấy rối' },
  { key: 'other', label: 'Lý do khác' },
];
