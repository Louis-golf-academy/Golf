// Máy tự đánh theo lựa chọn tốt nhất nhiều vòng, để kiểm tra điểm số có hợp lý với từng trình độ không: node scripts/sim/probe.mjs
import { defaultBag } from '../../src/sim/bag.ts';
import { bestChoice, bestRelief } from '../../src/sim/advisor.ts';
import { drawLuck, drawWind, hit, reliefs, seeded } from '../../src/sim/engine.ts';
import { HOLE_1 } from '../../src/sim/hole.ts';

const TEE = { beginner: 'red', b100: 'white', b90: 'blue', b80: 'black' };
const ROUNDS = Number(process.argv[2] ?? 12);
for (const level of ['beginner', 'b100', 'b90', 'b80']) {
  let total = 0, putts = 0, pen = 0, worst = 0, slow = 0;
  const first = {};
  for (let s = 0; s < ROUNDS; s++) {
    const w = { hole: HOLE_1, bag: defaultBag(level), level, wind: drawWind(s) };
    const rnd = seeded(1000 + s);
    let ball = { ...HOLE_1.tees.find((t) => t.id === TEE[level]).at, surface: 'tee' };
    let n = 0;
    while (n < 20) {
      const t = performance.now();
      const { choice } = bestChoice(w, ball);
      slow = Math.max(slow, performance.now() - t);
      if (!n) first[`${choice.club} ${Math.round(choice.power * 100)}%`] = (first[`${choice.club} ${Math.round(choice.power * 100)}%`] ?? 0) + 1;
      const r = hit(w, ball, choice, drawLuck(rnd));
      n++;
      if (choice.kind === 'putt') putts++;
      if (r.holed) break;
      if (r.end.surface === 'water' || r.end.surface === 'ob') { n++; pen++; ball = bestRelief(w, reliefs(HOLE_1, ball, r)).ball; } else ball = r.end;
    }
    total += n;
    worst = Math.max(worst, n);
  }
  console.log(level, 'TB', (total / ROUNDS).toFixed(2), 'putt', (putts / ROUNDS).toFixed(2), 'phạt', pen, 'cao nhất', worst, 'chậm nhất', Math.round(slow), 'ms', first);
}
