// Máy tự đánh theo lựa chọn tốt nhất nhiều vòng, để kiểm tra điểm số có hợp lý với từng trình độ không: node scripts/sim/probe.mjs
import { defaultBag } from '../../src/sim/bag.ts';
import { bestChoice, bestRelief } from '../../src/sim/advisor.ts';
import { drawLuck, drawWind, hit, reliefs, seeded } from '../../src/sim/engine.ts';
import { HOLES } from '../../src/sim/holes.ts';

const TEE = { beginner: 3, b100: 2, b90: 1, b80: 0 };
const HOLE = HOLES.find((h) => h.id === process.argv[3]) ?? HOLES[0];
// Người chơi thử thả lực lệch chuẩn khoảng này
const HAND = Number(process.argv[4] ?? 0.05);
const ROUNDS = Number(process.argv[2] ?? 12);
for (const level of ['beginner', 'b100', 'b90', 'b80']) {
  let total = 0, putts = 0, pen = 0, worst = 0, slow = 0;
  const first = {};
  for (let s = 0; s < ROUNDS; s++) {
    const w = { hole: HOLE, bag: defaultBag(level), level, wind: drawWind(s) };
    const rnd = seeded(1000 + s);
    let ball = { ...HOLE.tees[TEE[level]].at, surface: 'tee' };
    let n = 0;
    while (n < 20) {
      const t = performance.now();
      const { choice } = bestChoice(w, ball);
      slow = Math.max(slow, performance.now() - t);
      if (!n) first[`${choice.club}`] = (first[`${choice.club}`] ?? 0) + 1;
      const r = hit(w, ball, choice, drawLuck(rnd), false, Math.min(1, Math.max(0.2, 0.8 + HAND * drawLuck(rnd).side)));
      n++;
      if (choice.kind === 'putt') putts++;
      if (r.holed) break;
      if (r.end.surface === 'water' || r.end.surface === 'ob') { n++; pen++; ball = bestRelief(w, reliefs(HOLE, ball, r)).ball; } else ball = r.end;
    }
    total += n;
    worst = Math.max(worst, n);
  }
  console.log(level, 'TB', (total / ROUNDS).toFixed(2), 'putt', (putts / ROUNDS).toFixed(2), 'phạt', pen, 'cao nhất', worst, 'chậm nhất', Math.round(slow), 'ms', first);
}
