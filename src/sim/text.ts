import { KIND_LABEL, SIM } from './config.ts';
import { bearing, dir, dist, nextTarget, plan, strikeOf, wrap, type Result, type World } from './engine.ts';
import type { Outlook, Verdict } from './advisor.ts';
import type { Ball, Choice, Club, Surface, Unit, Wind } from './types.ts';

const M = 0.9144;
export const SURFACE_LABEL: Record<Surface, string> = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', fringe: 'Rìa green', green: 'Green', bunker: 'Bunker', trees: 'Trong cây', water: 'Nước', ob: 'Ngoài biên (OB)' };

export const toUnit = (yd: number, u: Unit) => (u === 'm' ? yd * M : yd);
export const fromUnit = (v: number, u: Unit) => (u === 'm' ? v / M : v);
export const far = (yd: number, u: Unit) => `${Math.round(toUnit(yd, u))} ${u}`;
/** Khoảng cách trên green: feet hoặc mét một số lẻ */
export const near = (yd: number, u: Unit) => (u === 'm' ? `${(yd * M).toFixed(1).replace('.', ',')} m` : `${Math.max(1, Math.round(yd * 3))} ft`);
const small = (yd: number, u: Unit) => (Math.abs(yd) < 1 ? `${Math.round((Math.abs(yd) * M * 100) / 5) * 5} cm` : near(Math.abs(yd), u));
export const signed = (yd: number, u: Unit) => {
  const v = Math.round(toUnit(yd, u));
  return v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
};
export const windText = (w: Wind, u: Unit) => (u === 'm' ? `${(w.speed * 0.447).toFixed(1).replace('.', ',')} m/s` : `${w.speed} mph`);

/** Gió so với hướng ngắm */
export function windSide(w: Wind, aim: number): string {
  const a = wrap(w.to - aim);
  const b = Math.abs(a);
  const side = a > 0 ? 'từ trái sang phải' : 'từ phải sang trái';
  if (b < 25) return 'xuôi';
  if (b > 155) return 'ngược';
  if (b < 65) return `xuôi chéo, thổi ${side}`;
  return b > 115 ? `ngược chéo, thổi ${side}` : `ngang, thổi ${side}`;
}

/** Mặt green dốc thế nào theo hướng putt */
export function slopeText(hole: World['hole'], aim: number): string {
  const d = dir(aim);
  const s = hole.greenSlope;
  const down = s.x * d.x + s.y * d.y;
  const right = s.x * d.y - s.y * d.x;
  const n = (v: number) => `${(Math.abs(v) * 100).toFixed(1).replace('.', ',')}%`;
  const a = Math.abs(down) < 0.003 ? 'Ngang dốc' : down > 0 ? `Xuống dốc ${n(down)}` : `Lên dốc ${n(down)}`;
  return Math.abs(right) < 0.003 ? a : `${a}, trôi ${right > 0 ? 'phải' : 'trái'}`;
}

/** Hướng ngắm lệch bao nhiêu so với cờ, đo ngang tại cờ */
export function aimText(hole: World['hole'], ball: Ball, aim: number, u: Unit): string {
  const target = nextTarget(hole, ball);
  if (target !== hole.pin && Math.abs(wrap(aim - bearing(ball, target))) < 0.5) return 'Ngắm giữa fairway';
  const off = wrap(aim - bearing(ball, hole.pin));
  const d = dist(ball, hole.pin);
  if (Math.abs(off) > 75) return 'Ngắm ra xa cờ';
  const side = Math.tan((off * Math.PI) / 180) * d;
  const onGreen = ball.surface === 'green';
  if (Math.abs(side) < (onGreen ? 0.03 : Math.max(0.5, d * 0.004))) return onGreen ? 'Ngắm thẳng vào lỗ' : 'Ngắm thẳng vào cờ';
  return `Ngắm lệch ${side < 0 ? 'trái' : 'phải'} ${onGreen ? 'lỗ' : 'cờ'} ${onGreen ? small(side, u) : far(Math.abs(side), u)}`;
}

export function choiceText(w: World, ball: Ball, c: Choice, u: Unit): string {
  const aim = aimText(w.hole, ball, c.aim, u).toLowerCase();
  if (c.kind === 'putt') return `Putt tầm ${near(c.power * SIM.puttMax, u)}, ${aim}`;
  if (c.kind === 'full') return `${w.bag.find((b) => b.id === c.club)?.name ?? c.club}, ${aim}`;
  const p = plan(w.bag, c);
  return `${KIND_LABEL[c.kind]} tầm ${far(p.carry + p.roll, u)}, ${aim}`;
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

const WORDS = (iq: number) => (iq >= 90 ? 'Quyết định rất tốt' : iq >= 70 ? 'Quyết định khá tốt' : iq >= 45 ? 'Còn lựa chọn tốt hơn' : 'Quyết định rủi ro');
const pct = (v: number) => Math.round(v * 100);

export function outcomeTitle(w: World, r: Result, u: Unit): string {
  if (r.holed) return 'Bóng vào lỗ!';
  if (r.end.surface === 'water') return 'Bóng xuống nước';
  if (r.end.surface === 'ob') return 'Bóng ra ngoài biên (OB)';
  const left = dist(r.end, w.hole.pin);
  const onGreen = r.end.surface === 'green' || r.end.surface === 'fringe';
  return `${r.hitTree ? 'Bóng chạm cây' : r.end.surface === 'green' ? 'Trên green' : SURFACE_LABEL[r.end.surface]}, còn ${onGreen ? near(left, u) : far(left, u)}`;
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
    parts.push({ label: 'Tầm putt đã chọn', value: near(f.base, u) });
    if (Math.abs(f.strike) >= 1 / 6) parts.push({ label: f.strike < 0 ? 'Thả lực sớm' : 'Thả lực muộn', value: `${f.strike < 0 ? '−' : '+'}${near(Math.abs(f.strike), u)}` });
    if (Math.abs(f.luck) >= 1 / 6) parts.push({ label: 'Độ lệch lực', value: `${f.luck < 0 ? '−' : '+'}${near(Math.abs(f.luck), u)}` });
  } else {
    const club = c.kind === 'full' ? w.bag.find((b) => b.id === c.club)?.name : KIND_LABEL[c.kind];
    parts.push({ label: `${club}, tầm chuẩn`, value: far(f.base, u) });
    const add = (label: string, yd: number) => Math.abs(yd) >= 0.5 && parts.push({ label, value: signed(yd, u) });
    add(f.strike < 0 ? 'Thả lực sớm, đánh nhẹ' : 'Thả lực muộn, đánh quá tay', f.strike);
    add(`Bóng nằm ở ${SURFACE_LABEL[ball.surface].toLowerCase()}`, f.lie);
    add('Gió', f.wind);
    add(f.slope < 0 ? 'Đánh lên dốc' : 'Đánh xuống dốc', f.slope);
    add('Độ lệch cú đánh', f.luck);
    if (!r.hitTree && r.end.surface !== 'water') add('Bóng lăn', Math.max(0, dist(ball, r.end) - dist(ball, r.land)));
  }

  const side = (yd: number) => `${far(Math.abs(yd), u)} sang ${yd < 0 ? 'trái' : 'phải'}`;
  const sides: string[] = [];
  if (!putt && Math.abs(f.drift) >= 1) sides.push(`gió đẩy ${side(f.drift)}`);
  if (!putt && Math.abs(f.sideLuck) >= 1) sides.push(`cú đánh lệch ${side(f.sideLuck)}`);
  const sideNote = r.hitTree ? 'Bóng bay thấp qua rừng nên chạm cây và rơi xuống.' : sides.length ? `Chiều ngang: ${sides.join(', ')}.` : null;

  const alternative = good ? null : choiceText(w, ball, v.best.choice, u);
  const risks = (
    [
      ['Xuống nước', 'water'],
      ['Ra OB', 'ob'],
      ['Vào cây', 'trees'],
      ['Vào bunker', 'bunker'],
    ] as [string, keyof Outlook][]
  )
    .map(([label, k]) => ({ label, mine: mine[k], best: best[k] }))
    .filter((x) => x.mine >= 0.03 || x.best >= 0.03);

  return { title: outcomeTitle(w, r, u), parts, sideNote, verdict: WORDS(v.iq), reason: reason(), alternative, risks };

  function reason(): string {
    const bad = r.end.surface === 'water' || r.end.surface === 'ob' || r.end.surface === 'trees' || r.end.surface === 'bunker';
    if (good) {
      const { quality } = strikeOf(release);
      if (bad && quality !== 'good') return `Chọn gậy và hướng như vậy là đúng. Bóng vào chỗ xấu chủ yếu do thả lực ${quality === 'soft' ? 'sớm, bóng thiếu tầm' : 'muộn, bóng quá tầm và dễ lệch'}.`;
      if (bad) return `Bóng vào chỗ xấu là do độ lệch của cú đánh, không phải do chọn sai. Đánh lại vẫn nên chọn như vậy.`;
      return putt ? `Tầm và hướng đều hợp lý. Từ đây, khoảng ${pct(mine.holed)}% số putt sẽ vào.` : 'Gậy và hướng đều hợp lý với tình huống này.';
    }
    if (putt) {
      const off = mine.long - best.long;
      const pace = off < -0.3 ? 'Tầm chọn hơi ngắn, bóng thường dừng trước lỗ. ' : off > 0.3 ? 'Tầm chọn hơi dài, bóng thường trôi qua lỗ. ' : '';
      const line = Math.abs(mine.side - best.side) > 0.15 ? `Đường này chưa bù đủ độ dốc, bóng thường trôi sang ${mine.side < best.side ? 'trái' : 'phải'}. ` : '';
      return `${pace}${line}Tỷ lệ vào khoảng ${pct(mine.holed)}%, lựa chọn tốt hơn là ${pct(best.holed)}%.`;
    }
    const worst = risks.filter((x) => x.mine - x.best >= 0.06).sort((a, b) => b.mine - b.best - (a.mine - a.best))[0];
    if (worst) return `Cứ 100 cú như vậy thì khoảng ${pct(worst.mine)} cú ${worst.label.toLowerCase()}. Lựa chọn tốt hơn ${pct(worst.best) ? `chỉ còn ${pct(worst.best)} cú` : 'gần như tránh được hẳn'}.`;
    const lost = f.lie + f.wind + f.slope;
    const off = mine.long - best.long;
    if (off < -7) {
      const why = lost < -5 ? ` Lie, gió và dốc đã lấy mất ${far(-lost, u)}, cần cộng bù khi chọn gậy.` : '';
      return total > 230 ? `Lựa chọn này trung bình để lại cú sau dài hơn ${far(-off, u)}.${why}` : `Lựa chọn này trung bình dừng ngắn hơn ${far(-off, u)} so với lựa chọn tốt.${why}`;
    }
    if (off > 7) return `Lựa chọn này trung bình đi quá ${far(off, u)} so với chỗ nên dừng.${lost > 5 ? ` Gió xuôi hoặc dốc đã cộng thêm ${far(lost, u)}.` : ''}`;
    const across = mine.side - best.side;
    if (Math.abs(across) > 4) return `Hướng này trung bình đưa bóng lệch ${side(across)} so với chỗ nên đến.${Math.abs(f.drift) > 4 ? ' Nhớ ngắm bù gió ngang.' : ''}`;
    return 'Lựa chọn này gần với phương án tốt nhất, chỉ kém một chút.';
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
  if (Math.abs(f.wind) >= 1) bits.push(`gió ${signed(f.wind, u)}`);
  if (Math.abs(f.slope) >= 1) bits.push(`dốc ${signed(f.slope, u)}`);
  const drift = Math.abs(f.drift) >= 1 ? `, dạt ${f.drift < 0 ? 'trái' : 'phải'} ${far(Math.abs(f.drift), u)}` : '';
  const p = plan(w.bag, c);
  return `Bay thật khoảng ${far(p.carry + f.lie + f.wind + f.slope, u)}${bits.length ? ` (${bits.join(', ')})` : ''}${drift}`;
}

export const clubLine = (c: Club, u: Unit) => far(c.carry, u);
