import { KIND_LABEL, SIM } from './config.ts';
import { bearing, dir, dist, nextTarget, plan, strikeOf, wrap, type Result, type World } from './engine.ts';
import type { Outlook, Verdict } from './advisor.ts';
import type { Ball, Choice, Club, Surface, Unit, Wind } from './types.ts';
import { decimal, tr } from '../i18n/core.ts';

const M = 0.9144;
export const SURFACE_LABEL: Record<Surface, string> = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', get fringe() { return tr('Rìa green'); }, green: 'Green', bunker: 'Bunker', get trees() { return tr('Trong cây'); }, get water() { return tr('Nước'); }, get ob() { return tr('Ngoài biên (OB)'); } };

export const toUnit = (yd: number, u: Unit) => (u === 'm' ? yd * M : yd);
export const fromUnit = (v: number, u: Unit) => (u === 'm' ? v / M : v);
export const far = (yd: number, u: Unit) => `${Math.round(toUnit(yd, u))} ${u}`;
/** Khoảng cách trên green: feet hoặc mét một số lẻ */
export const near = (yd: number, u: Unit) => (u === 'm' ? `${decimal((yd * M).toFixed(1))} m` : `${Math.max(1, Math.round(yd * 3))} ft`);
const small = (yd: number, u: Unit) => (Math.abs(yd) < 1 ? `${Math.round((Math.abs(yd) * M * 100) / 5) * 5} cm` : near(Math.abs(yd), u));
export const signed = (yd: number, u: Unit) => {
  const v = Math.round(toUnit(yd, u));
  return v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
};
export const windText = (w: Wind, u: Unit) => (u === 'm' ? `${decimal((w.speed * 0.447).toFixed(1))} m/s` : `${w.speed} mph`);

/** Gió so với hướng ngắm */
export function windSide(w: Wind, aim: number): string {
  const a = wrap(w.to - aim);
  const b = Math.abs(a);
  const side = a > 0 ? tr('từ trái sang phải') : tr('từ phải sang trái');
  if (b < 25) return tr('xuôi');
  if (b > 155) return tr('ngược');
  if (b < 65) return tr('xuôi chéo, thổi {0}', side);
  return b > 115 ? tr('ngược chéo, thổi {0}', side) : tr('ngang, thổi {0}', side);
}

/** Mặt green dốc thế nào theo hướng putt */
export function slopeText(hole: World['hole'], aim: number): string {
  const d = dir(aim);
  const s = hole.greenSlope;
  const down = s.x * d.x + s.y * d.y;
  const right = s.x * d.y - s.y * d.x;
  const n = (v: number) => `${decimal((Math.abs(v) * 100).toFixed(1))}%`;
  const a = Math.abs(down) < 0.003 ? tr('Ngang dốc') : down > 0 ? tr('Xuống dốc {0}', n(down)) : tr('Lên dốc {0}', n(down));
  return Math.abs(right) < 0.003 ? a : tr('{0}, trôi {1}', a, right > 0 ? tr('phải') : tr('trái'));
}

/** Hướng ngắm lệch bao nhiêu so với cờ, đo ngang tại cờ */
export function aimText(hole: World['hole'], ball: Ball, aim: number, u: Unit): string {
  const target = nextTarget(hole, ball);
  if (target !== hole.pin && Math.abs(wrap(aim - bearing(ball, target))) < 0.5) return tr('Ngắm giữa fairway');
  const off = wrap(aim - bearing(ball, hole.pin));
  const d = dist(ball, hole.pin);
  if (Math.abs(off) > 75) return tr('Ngắm ra xa cờ');
  const side = Math.tan((off * Math.PI) / 180) * d;
  const onGreen = ball.surface === 'green';
  if (Math.abs(side) < (onGreen ? 0.03 : Math.max(0.5, d * 0.004))) return onGreen ? tr('Ngắm thẳng vào lỗ') : tr('Ngắm thẳng vào cờ');
  return tr('Ngắm lệch {0} {1} {2}', side < 0 ? tr('trái') : tr('phải'), onGreen ? tr('lỗ') : tr('cờ'), onGreen ? small(side, u) : far(Math.abs(side), u));
}

export function choiceText(w: World, ball: Ball, c: Choice, u: Unit): string {
  const aim = aimText(w.hole, ball, c.aim, u).toLowerCase();
  if (c.kind === 'putt') return tr('Putt tầm {0}, {1}', near(c.power * SIM.puttMax, u), aim);
  if (c.kind === 'full') return `${tr(w.bag.find((b) => b.id === c.club)?.name ?? c.club)}, ${aim}`;
  const p = plan(w.bag, c);
  return tr('{0} tầm {1}, {2}', KIND_LABEL[c.kind], far(p.carry + p.roll, u), aim);
}

export type Explanation = {
  title: string;
  /** Từng phần cộng lại thành quãng đường bóng đi */
  parts: { label: string; value: string }[];
  /** Vì sao bóng lệch ngang */
  sideNote: string | null;
  verdict: string;
  reason: string;
  alternative: string | null;
  risks: { label: string; mine: number; best: number }[];
};

const WORDS = (iq: number) => (iq >= 90 ? tr('Quyết định rất tốt') : iq >= 70 ? tr('Quyết định khá tốt') : iq >= 45 ? tr('Còn lựa chọn tốt hơn') : tr('Quyết định rủi ro'));
const pct = (v: number) => Math.round(v * 100);

export function outcomeTitle(w: World, r: Result, u: Unit): string {
  if (r.holed) return tr('Bóng vào lỗ!');
  if (r.end.surface === 'water') return tr('Bóng xuống nước');
  if (r.end.surface === 'ob') return tr('Bóng ra ngoài biên (OB)');
  const left = dist(r.end, w.hole.pin);
  const onGreen = r.end.surface === 'green' || r.end.surface === 'fringe';
  return tr('{0}, còn {1}', r.hitTree ? tr('Bóng chạm cây') : r.end.surface === 'green' ? tr('Trên green') : SURFACE_LABEL[r.end.surface], onGreen ? near(left, u) : far(left, u));
}

export function explain(w: World, ball: Ball, c: Choice, r: Result, v: Verdict, u: Unit, release: number): Explanation {
  const f = r.factors;
  const total = dist(ball, w.hole.pin);
  const { mine } = v;
  const best = v.best.outlook;
  const good = v.loss <= 0.03;
  const putt = c.kind === 'putt';

  const parts: Explanation['parts'] = [];
  if (putt) {
    parts.push({ label: tr('Tầm putt đã chọn'), value: near(f.base, u) });
    if (Math.abs(f.strike) >= 1 / 6) parts.push({ label: f.strike < 0 ? tr('Thả lực sớm') : tr('Thả lực muộn'), value: `${f.strike < 0 ? '−' : '+'}${near(Math.abs(f.strike), u)}` });
    if (Math.abs(f.luck) >= 1 / 6) parts.push({ label: tr('Độ lệch lực'), value: `${f.luck < 0 ? '−' : '+'}${near(Math.abs(f.luck), u)}` });
  } else {
    const club = c.kind === 'full' ? tr(w.bag.find((b) => b.id === c.club)?.name ?? '') : KIND_LABEL[c.kind];
    parts.push({ label: tr('{0}, tầm chuẩn', club), value: far(f.base, u) });
    const add = (label: string, yd: number) => Math.abs(yd) >= 0.5 && parts.push({ label, value: signed(yd, u) });
    add(f.strike < 0 ? tr('Thả lực sớm, đánh nhẹ') : tr('Thả lực muộn, đánh quá tay'), f.strike);
    add(tr('Bóng nằm ở {0}', SURFACE_LABEL[ball.surface].toLowerCase()), f.lie);
    add(tr('Gió'), f.wind);
    add(f.slope < 0 ? tr('Đánh lên dốc') : tr('Đánh xuống dốc'), f.slope);
    add(tr('Độ lệch cú đánh'), f.luck);
    if (!r.hitTree && r.end.surface !== 'water') add(tr('Bóng lăn'), Math.max(0, dist(ball, r.end) - dist(ball, r.land)));
  }

  const side = (yd: number) => tr(yd < 0 ? '{0} sang trái' : '{0} sang phải', far(Math.abs(yd), u));
  const sides: string[] = [];
  if (!putt && Math.abs(f.drift) >= 1) sides.push(tr('gió đẩy {0}', side(f.drift)));
  if (!putt && Math.abs(f.sideLuck) >= 1) sides.push(tr('cú đánh lệch {0}', side(f.sideLuck)));
  const sideNote = r.hitTree ? tr('Bóng bay thấp qua rừng nên chạm cây và rơi xuống.') : sides.length ? tr('Chiều ngang: {0}.', sides.join(', ')) : null;

  const alternative = good ? null : choiceText(w, ball, v.best.choice, u);
  const risks = (
    [
      [tr('Xuống nước'), 'water'],
      [tr('Ra OB'), 'ob'],
      [tr('Vào cây'), 'trees'],
      [tr('Vào bunker'), 'bunker'],
    ] as [string, keyof Outlook][]
  )
    .map(([label, k]) => ({ label, mine: mine[k], best: best[k] }))
    .filter((x) => x.mine >= 0.03 || x.best >= 0.03);

  return { title: outcomeTitle(w, r, u), parts, sideNote, verdict: WORDS(v.iq), reason: reason(), alternative, risks };

  function reason(): string {
    const bad = r.end.surface === 'water' || r.end.surface === 'ob' || r.end.surface === 'trees' || r.end.surface === 'bunker';
    if (good) {
      const { quality } = strikeOf(release);
      if (bad && quality !== 'good') return tr('Chọn gậy và hướng như vậy là đúng. Bóng vào chỗ xấu chủ yếu do thả lực {0}.', quality === 'soft' ? tr('sớm, bóng thiếu tầm') : tr('muộn, bóng quá tầm và dễ lệch'));
      if (bad) return tr('Bóng vào chỗ xấu là do độ lệch của cú đánh, không phải do chọn sai. Đánh lại vẫn nên chọn như vậy.');
      return putt ? tr('Tầm và hướng đều hợp lý. Từ đây, khoảng {0}% số putt sẽ vào.', pct(mine.holed)) : tr('Gậy và hướng đều hợp lý với tình huống này.');
    }
    if (putt) {
      const off = mine.long - best.long;
      const pace = off < -0.3 ? tr('Tầm chọn hơi ngắn, bóng thường dừng trước lỗ. ') : off > 0.3 ? tr('Tầm chọn hơi dài, bóng thường trôi qua lỗ. ') : '';
      const line = Math.abs(mine.side - best.side) > 0.15 ? tr('Đường này chưa bù đủ độ dốc, bóng thường trôi sang {0}. ', mine.side < best.side ? tr('trái') : tr('phải')) : '';
      return tr('{0}{1}Tỷ lệ vào khoảng {2}%, lựa chọn tốt hơn là {3}%.', pace, line, pct(mine.holed), pct(best.holed));
    }
    const worst = risks.filter((x) => x.mine - x.best >= 0.06).sort((a, b) => b.mine - b.best - (a.mine - a.best))[0];
    if (worst) return tr('Cứ 100 cú như vậy thì khoảng {0} cú {1}. Lựa chọn tốt hơn {2}.', pct(worst.mine), worst.label.toLowerCase(), pct(worst.best) ? tr('chỉ còn {0} cú', pct(worst.best)) : tr('gần như tránh được hẳn'));
    const lost = f.lie + f.wind + f.slope;
    const off = mine.long - best.long;
    if (off < -7) {
      const why = lost < -5 ? tr(' Lie, gió và dốc đã lấy mất {0}, cần cộng bù khi chọn gậy.', far(-lost, u)) : '';
      return total > 230 ? tr('Lựa chọn này trung bình để lại cú sau dài hơn {0}.{1}', far(-off, u), why) : tr('Lựa chọn này trung bình dừng ngắn hơn {0} so với lựa chọn tốt.{1}', far(-off, u), why);
    }
    if (off > 7) return tr('Lựa chọn này trung bình đi quá {0} so với chỗ nên dừng.{1}', far(off, u), lost > 5 ? tr(' Gió xuôi hoặc dốc đã cộng thêm {0}.', far(lost, u)) : '');
    const across = mine.side - best.side;
    if (Math.abs(across) > 4) return tr('Hướng này trung bình đưa bóng lệch {0} so với chỗ nên đến.{1}', side(across), Math.abs(f.drift) > 4 ? tr(' Nhớ ngắm bù gió ngang.') : '');
    return tr('Lựa chọn này gần với phương án tốt nhất, chỉ kém một chút.');
  }
}

export const scoreName = (strokes: number, par: number) => {
  const d = strokes - par;
  return strokes === 1 ? 'Hole in one' : d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : d === 3 ? 'Triple bogey' : `+${d}`;
};

/** Caddie ước lượng cú này thực tế bay tới đâu sau khi tính lie, gió và dốc */
export function caddieText(r: Result, w: World, c: Choice, u: Unit): string {
  const f = r.factors;
  const bits: string[] = [];
  if (Math.abs(f.lie) >= 1) bits.push(`lie ${signed(f.lie, u)}`);
  if (Math.abs(f.wind) >= 1) bits.push(tr('gió {0}', signed(f.wind, u)));
  if (Math.abs(f.slope) >= 1) bits.push(tr('dốc {0}', signed(f.slope, u)));
  const drift = Math.abs(f.drift) >= 1 ? tr(', dạt {0} {1}', f.drift < 0 ? tr('trái') : tr('phải'), far(Math.abs(f.drift), u)) : '';
  const p = plan(w.bag, c);
  return tr('Bay thật khoảng {0}{1}{2}', far(p.carry + f.lie + f.wind + f.slope, u), bits.length ? ` (${bits.join(', ')})` : '', drift);
}

export const clubLine = (c: Club, u: Unit) => far(c.carry, u);
