import type { Hole, Pt, Surface, Tee } from './types.ts';

/** Đường cong khép kín mượt đi qua các điểm (Catmull-Rom) */
export function smooth(p: Pt[], steps = 8): Pt[] {
  const n = p.length;
  const out: Pt[] = [];
  const at = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    for (let s = 0; s < steps; s++) out.push({ x: at(a.x, b.x, c.x, d.x, s / steps), y: at(a.y, b.y, c.y, d.y, s / steps) });
  }
  return out;
}

/** Bệ phát bóng: ô chữ nhật bo góc quanh mỗi tee */
export const teeBox = ({ at }: Tee): Pt[] => [{ x: at.x - 7, y: at.y - 6 }, { x: at.x + 7, y: at.y - 6 }, { x: at.x + 7, y: at.y + 4 }, { x: at.x - 7, y: at.y + 4 }];

const CELL = 0.5;
const NAMES: Surface[] = ['ob', 'rough', 'fairway', 'fringe', 'green', 'bunker', 'water', 'trees', 'tee'];

export type Terrain = { surfaceAt: (x: number, y: number) => Surface; elevationAt: (y: number) => number };

const cache = new Map<string, Terrain>();

/** Tô sẵn mọi vùng lên một lưới nửa yard, để tính hàng chục nghìn cú thử vẫn nhanh */
export function terrainOf(hole: Hole): Terrain {
  const old = cache.get(hole.id);
  if (old) return old;
  const { x0, y0, x1, y1 } = hole.frame;
  const w = Math.ceil((x1 - x0) / CELL);
  const h = Math.ceil((y1 - y0) / CELL);
  const grid = new Uint8Array(w * h);

  const fill = (poly: Pt[], value: number) => {
    for (let r = 0; r < h; r++) {
      const y = y0 + (r + 0.5) * CELL;
      const xs: number[] = [];
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i];
        const b = poly[j];
        if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil((xs[k] - x0) / CELL - 0.5));
        const to = Math.min(w - 1, Math.floor((xs[k + 1] - x0) / CELL - 0.5));
        for (let c = from; c <= to; c++) grid[r * w + c] = value;
      }
    }
  };
  fill(hole.boundary, NAMES.indexOf('rough'));
  const layers: [Pt[][], Surface][] = [[hole.fairway, 'fairway'], [hole.fringe, 'fringe'], [hole.green, 'green'], [hole.bunkers, 'bunker'], [hole.water, 'water'], [hole.trees, 'trees'], [hole.tees.map(teeBox), 'tee']];
  for (const [shapes, name] of layers) for (const s of shapes) fill(smooth(s), NAMES.indexOf(name));

  const e = hole.elevation;
  const terrain: Terrain = {
    surfaceAt(x, y) {
      const c = Math.floor((x - x0) / CELL);
      const r = Math.floor((y - y0) / CELL);
      return c < 0 || r < 0 || c >= w || r >= h ? 'ob' : NAMES[grid[r * w + c]];
    },
    elevationAt(y) {
      if (y <= e[0].y) return e[0].z;
      for (let i = 1; i < e.length; i++) if (y <= e[i].y) return e[i - 1].z + ((y - e[i - 1].y) / (e[i].y - e[i - 1].y)) * (e[i].z - e[i - 1].z);
      return e[e.length - 1].z;
    },
  };
  cache.set(hole.id, terrain);
  return terrain;
}
