// Kiểu dữ liệu và câu chữ của phần bạn bè, hàm thuần (test: npm run test:social).
import { drillOf } from '../content/drills.ts';
import type { ContestConfig, ContestHole } from '../sim/contest.ts';
import { holeOf } from '../sim/holes.ts';
import { vsPar } from '../sim/round.ts';
import type { Level } from '../sim/types.ts';
import { dayOf, tr } from '../i18n/core.ts';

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
  get NETWORK() { return tr('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.'); },
  get OFF() { return tr('Tính năng bạn bè đang tạm tắt.'); },
  get SIGN_IN() { return tr('Hãy đăng nhập lại.'); },
  get NO_PROFILE() { return tr('Hãy tạo hồ sơ bạn bè trước.'); },
  get BANNED() { return tr('Tính năng bạn bè của tài khoản này đang bị khóa. Hãy liên hệ học viện.'); },
  get TOO_MANY() { return tr('Bạn thao tác quá nhiều lần. Hãy thử lại sau.'); },
  get NOT_FOUND() { return tr('Không tìm thấy, hoặc bạn không còn quyền xem.'); },
  get SELF() { return tr('Đây là mã của chính bạn.'); },
  get BAD_NAME() { return tr('Tên cần từ 2 đến 30 ký tự và có chữ cái.'); },
  get NAME_CONTACT() { return tr('Tên không được chứa email, link hay số điện thoại.'); },
  get TERMS() { return tr('Hãy đồng ý Điều khoản sử dụng để tiếp tục.'); },
  get REQUEST_GONE() { return tr('Lời mời này không còn hiệu lực.'); },
  get FRIENDS_FULL() { return tr('Danh sách bạn đã đầy (500 người).'); },
  get BAD_INPUT() { return tr('Thông tin chưa hợp lệ. Hãy kiểm tra lại.'); },
  get BAD_SCORE() { return tr('Mỗi hố cần từ 1 đến 20 gậy, và nhập đủ các hố.'); },
  get BAD_TOTAL() { return tr('Tổng gậy không khớp với điểm từng hố.'); },
  get BAD_PLAYERS() { return tr('Chọn từ 1 đến 3 người bạn.'); },
  get NOT_FRIEND() { return tr('Có người không còn trong danh sách bạn.'); },
  get COURSE_UNAVAILABLE() { return tr('Sân này vừa được cập nhật nên trận không chơi tiếp được. Hãy tạo thử thách mới.'); },
  get CHALLENGE_CLOSED() { return tr('Thử thách đã đóng hoặc đã hết hạn.'); },
  get ALREADY_STARTED() { return tr('Đã có người bắt đầu chơi nên không hủy được nữa.'); },
  get NEED_TWO() { return tr('Cần ít nhất hai người nhận lời mới bắt đầu được.'); },
  get MEMBERS() { return tr('Phần này thuộc gói Premium.'); },
  get NOT_SELLING() { return tr('Gói này hiện chưa bán.'); },
  get PRICE_CHANGED() { return tr('Giá vừa được cập nhật. Hãy xem lại giá mới rồi bấm mua.'); },
  get TERMS_CHANGED() { return tr('Điều khoản vừa được cập nhật. Hãy đọc lại rồi bấm mua.'); },
  get ORDER_CLOSED() { return tr('Đơn này đã đóng. Hãy tạo đơn mới.'); },
  get NOT_READY() { return tr('Chưa đủ điều kiện để mở bán. Xem danh sách còn thiếu.'); },
  get PROMO_LOCKED() { return tr('Ưu đãi này đã có người dùng nên không đổi mức giảm được. Hãy tạo ưu đãi mới.'); },
  get TRIAL_OFF() { return tr('Chương trình dùng thử đang tắt.'); },
  get TRIAL_USED() { return tr('Tài khoản này đã dùng thử rồi.'); },
  get TRIAL_MEMBER() { return tr('Bạn đang có Premium nên chưa cần dùng thử.'); },
  get TRIAL_UNVERIFIED() { return tr('Dùng thử dành cho tài khoản đăng nhập bằng Google hoặc Apple.'); },
  get ADMIN() { return tr('Chỉ tài khoản quản trị làm được việc này.'); },
  get CONFLICT() { return tr('Phiên tập này đã được ghi tiếp trên máy khác.'); },
  get STALE() { return tr('Lượt này đã được chơi tiếp trên máy khác.'); },
};
export const errorText = (code: string) => ERRORS[code] ?? ERRORS.NETWORK;

export const isOpen = (c: Challenge) => c.status === 'open' || c.status === 'active';
export const minePlayer = (c: Challenge) => c.players.find((p) => p.me)!;
const shortHole = (id: string) => holeOf(id).name.replace(tr('Long Biên '), '');
export const holesText = (holes: string[]) => (holes.length === 1 ? tr('Hố {0}', shortHole(holes[0])) : tr('Hố {0}–{1}', shortHole(holes[0]), shortHole(holes[holes.length - 1])));
export const parSum = (holes: string[]) => holes.reduce((n, h) => n + holeOf(h).par, 0);

export function challengeTitle(c: Challenge) {
  if (c.kind === 'drill') return drillOf(c.config.drill)?.title ?? tr('Bài tập');
  return c.config.holes.length === 1 ? tr('Đấu 1 hố Long Biên') : tr('Đấu {0} hố Long Biên', c.config.holes.length);
}
export const challengeSub = (c: Challenge) => (c.kind === 'drill' ? tr('Bài tập, {0} lần, tự ghi nhận', c.config.of) : tr('{0}, tee {1}, mô phỏng', holesText(c.config.holes), holeOf(c.config.holes[0]).tees[c.config.tee].label.toLowerCase()));

export function leftText(iso: string, now = Date.now()) {
  const m = Math.ceil((new Date(iso).getTime() - now) / 60_000);
  if (m <= 0) return tr('Đã hết hạn');
  if (m < 60) return tr('Còn {0} phút', m);
  const h = Math.floor(m / 60);
  if (h > 48) return tr('Còn {0} ngày', Math.round(h / 24));
  return h < 10 && m % 60 ? tr('Còn {0} giờ {1} phút', h, m % 60) : tr('Còn {0} giờ', h);
}
export function agoText(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return tr('Vừa xong');
  if (m < 60) return tr('{0} phút trước', m);
  if (m < 60 * 24) return tr('{0} giờ trước', Math.floor(m / 60));
  if (m < 60 * 24 * 7) return tr('{0} ngày trước', Math.floor(m / 60 / 24));
  return dateText(iso);
}
export function dateText(iso: string) {
  // Ngày trơn (2026-12-20) phải giữ nguyên ngày, không đổi theo múi giờ
  const [y, m, d] = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').map(Number) : [new Date(iso).getFullYear(), new Date(iso).getMonth() + 1, new Date(iso).getDate()];
  return dayOf(y, m, d);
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
  if (c.status === 'void') return { title: tr('Kết quả đã hủy'), note: c.note || tr('Học viện hủy trận này vì lỗi dữ liệu. Hãy đấu lại.') };
  if (c.status === 'cancelled') return { title: tr('Thử thách đã hủy'), note: tr('Người tạo đã hủy trước khi có ai chơi.') };
  if (c.status === 'expired') return { title: tr('Chưa đủ người chơi'), note: tr('Cần ít nhất hai người nhận lời, nên trận này không có kết quả.') };
  if (c.status === 'no_contest') return { title: tr('Không có người thắng'), note: me.status === 'finished' ? tr('Kết quả của bạn vẫn được lưu, nhưng người còn lại chưa vào chơi.') : tr('Cần ít nhất hai người chơi xong.') };
  const mine = ranking(c).find((r) => r.player.me)!;
  if (mine.place === null) return { title: me.status === 'dnf' ? tr('Bạn chưa hoàn thành') : tr('Đã có kết quả'), note: tr('Người chưa chơi xong không được xếp hạng.') };
  if (c.players.filter((p) => p.status === 'finished').length === 1) return { title: tr('Bạn thắng'), note: tr('Đối thủ đã bỏ cuộc giữa chừng.') };
  if (mine.place === 1) return mine.tied ? { title: tr('Đồng hạng nhất'), note: tr('Bằng điểm nhau, không tính ai chơi nhanh hơn.') } : { title: tr('Bạn thắng!'), note: c.kind === 'sim' ? tr('Ít gậy nhất trong nhóm.') : tr('Đạt nhiều nhất trong nhóm.') };
  return { title: tr('Bạn xếp hạng {0}', mine.place), note: tr('Rủ bạn đấu lại để gỡ nhé.') };
}

export const scoreText = (c: Challenge, score: number) => (c.kind === 'sim' ? tr('{0} gậy ({1})', score, vsPar(score - parSum(c.config.holes))) : `${score}/${c.config.of}`);

/** Tối đa hai điều nên xem lại, rút từ chính số gậy của người chơi */
export function tips(holes: ContestHole[]): { text: string; lesson: number }[] {
  const out: { text: string; lesson: number; weight: number }[] = [];
  const penalties = holes.reduce((n, h) => n + h.penalties, 0);
  const extra = holes.reduce((n, h) => n + Math.max(0, h.putts - 2), 0);
  const picked = holes.filter((h) => h.pickup).map((h) => shortHole(h.hole));
  if (penalties) out.push({ text: tr('Mất {0} gậy phạt. Ngắm vào vùng rộng hơn khi có nước hoặc OB.', penalties), lesson: 12, weight: penalties * 2 });
  if (extra) out.push({ text: tr('Có {0} putt thừa. Ưu tiên lăn bóng tới gần lỗ ở putt đầu.', extra), lesson: 11, weight: extra });
  if (picked.length) out.push({ text: tr('Chạm giới hạn gậy ở hố {0}. Chọn cú an toàn sớm hơn.', picked.join(', ')), lesson: 12, weight: picked.length * 3 });
  return out.sort((a, b) => b.weight - a.weight).slice(0, 2);
}

/** Nhãn nguồn: để không ai nhầm điểm mô phỏng với golf thật */
export const SOURCE: Record<Post['kind'], string> = { get lesson() { return tr('HOÀN THÀNH'); }, get drill() { return tr('TỰ GHI NHẬN'); }, get sim() { return tr('MÔ PHỎNG'); }, get round() { return tr('TỰ GHI NHẬN'); } };
export function postLines(p: PostBody): { title: string; big: string; sub: string } {
  switch (p.kind) {
    case 'lesson':
      return { title: tr('Bài học'), big: tr('Buổi {0}', p.data.lesson), sub: tr('Đã học xong buổi này') };
    case 'drill':
      return { title: tr('Luyện tập · {0}', drillOf(p.data.drill)?.title ?? tr('Bài tập')), big: `${p.data.hit}/${p.data.of}`, sub: tr('{0}% thành công', Math.round((p.data.hit / p.data.of) * 100)) };
    case 'sim': {
      const holes = p.data.holes.map((h) => h.hole);
      return { title: tr('Sân 2D Long Biên · {0}', holesText(holes)), big: tr('{0} gậy', p.data.strokes), sub: tr('{0} so với par {1}, tee {2}', vsPar(p.data.strokes - parSum(holes)), parSum(holes), holeOf(holes[0]).tees[p.data.tee].label.toLowerCase()) };
    }
    case 'round': {
      const { course, holes, total, par, date, tee } = p.data;
      return { title: tr('Vòng thật · {0}', course), big: tr('{0} gậy', total), sub: [tr('{0} hố', holes), par && tr('{0} so với par {1}', vsPar(total - par), par), tee && `tee ${tee}`, dateText(date)].filter(Boolean).join(', ') };
    }
  }
}

export const REASONS: { key: string; label: string }[] = [
  { key: 'spam', get label() { return tr('Làm phiền, quảng cáo'); } },
  { key: 'name', get label() { return tr('Tên không phù hợp'); } },
  { key: 'content', get label() { return tr('Nội dung không phù hợp'); } },
  { key: 'harass', get label() { return tr('Quấy rối'); } },
  { key: 'other', get label() { return tr('Lý do khác'); } },
];
