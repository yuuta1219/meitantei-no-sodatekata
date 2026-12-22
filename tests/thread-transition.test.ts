import { describe, expect, it } from 'vitest';
import { cutScreen, flightAt, flightOf, rng, slashes, SLASHES, type Shard } from '../src/ui/shatter';
import { COVER_MS, REVEAL_MS } from '../src/story/transitions';

/** 多角形の面積（向きつき） */
const area = (s: Shard) => {
  let a = 0;
  s.pts.forEach(([x0, y0], i) => {
    const [x1, y1] = s.pts[(i + 1) % s.pts.length];
    a += x0 * y1 - x1 * y0;
  });
  return a / 2;
};
const SIZES: [number, number][] = [
  [1280, 800],
  [1920, 1080],
  [390, 844],
];

describe('回想に入る・出るときの赤い糸（画面を切り刻む。src/ui/shatter.ts）', () => {
  it('全部で 1〜1.6 秒（切る 0.56 秒 → はじけ飛ぶ 0.9 秒）', () => {
    const total = COVER_MS.thread + REVEAL_MS.thread;
    expect(total).toBeGreaterThanOrEqual(1000);
    expect(total).toBeLessThanOrEqual(1600);
  });

  for (const [W, H] of SIZES)
    it(`糸は画面の外から外へ走る（${W}×${H}）`, () => {
      for (let seed = 1; seed < 40; seed++) {
        const ls = slashes(seed, W, H);
        expect(ls).toHaveLength(SLASHES);
        for (const l of ls) {
          // はしは、どちらも画面の外がわ（ふちの上か外）
          for (const [x, y] of [l.a, l.b]) expect(x <= 0 || x >= W || y <= 0 || y >= H).toBe(true);
          // a → b は、線の上の点 p を通る
          const cross = (l.b[0] - l.a[0]) * (l.p[1] - l.a[1]) - (l.b[1] - l.a[1]) * (l.p[0] - l.a[0]);
          expect(Math.abs(cross) / Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1])).toBeLessThan(1e-6);
          expect(Math.hypot(...l.d)).toBeCloseTo(1, 9);
        }
      }
    });

  for (const [W, H] of SIZES)
    it(`かけらは、すきまも重なりもなく画面をうめる。凸で、どれも糸で切られたふちがある（${W}×${H}）`, () => {
      for (let seed = 1; seed < 40; seed++) {
        const ls = slashes(seed, W, H);
        const sh = cutScreen(W, H, ls);
        // バラバラに見える数（多すぎると重い）
        expect(sh.length).toBeGreaterThanOrEqual(12);
        expect(sh.length).toBeLessThanOrEqual(36);
        const sum = sh.reduce((s, x) => s + Math.abs(area(x)), 0);
        expect(Math.abs(sum - W * H) / (W * H)).toBeLessThan(1e-6);
        for (const s of sh) {
          // 凸（となりあう辺の外積が、全部同じ向き）
          const n = s.pts.length;
          const sign = Math.sign(area(s));
          for (let i = 0; i < n; i++) {
            const [ax, ay] = s.pts[i];
            const [bx, by] = s.pts[(i + 1) % n];
            const [cx, cy] = s.pts[(i + 2) % n];
            expect(((bx - ax) * (cy - by) - (by - ay) * (cx - bx)) * sign).toBeGreaterThan(-1e-6);
          }
          // 切られたふちは、その糸の線の上にある
          expect(s.cut.some((c) => c >= 0)).toBe(true);
          s.cut.forEach((c, i) => {
            if (c < 0) return;
            const l = ls[c];
            for (const [x, y] of [s.pts[i], s.pts[(i + 1) % n]]) expect(Math.abs((x - l.p[0]) * -l.d[1] + (y - l.p[1]) * l.d[0])).toBeLessThan(1e-6);
          });
          // まん中の点は、かけらの中
          expect(s.cx).toBeGreaterThanOrEqual(0);
          expect(s.cx).toBeLessThanOrEqual(W);
          expect(s.cy).toBeGreaterThanOrEqual(0);
          expect(s.cy).toBeLessThanOrEqual(H);
        }
      }
    });

  it('同じ種なら、何度でも同じ形', () => {
    expect(cutScreen(1280, 800, slashes(7, 1280, 800))).toEqual(cutScreen(1280, 800, slashes(7, 1280, 800)));
    expect(cutScreen(1280, 800, slashes(7, 1280, 800))).not.toEqual(cutScreen(1280, 800, slashes(8, 1280, 800)));
  });

  for (const [W, H] of SIZES)
    it(`かけらは、飛び終わりには、もとの場所から画面の高さの3割以上はなれて（そのころには消えている）、下へ落ちている（${W}×${H}）`, () => {
      for (let seed = 1; seed < 20; seed++) {
        const r = rng(seed);
        for (const s of cutScreen(W, H, slashes(seed, W, H))) {
          const f = flightOf(s, W, H, r);
          const end = flightAt(f, (REVEAL_MS.thread * 0.94 - f.delay) / 1000);
          expect(Math.hypot(end.x, end.y)).toBeGreaterThan(H * 0.3);
          expect(end.y).toBeGreaterThan(0);
          const start = flightAt(f, 0);
          expect(Math.abs(start.x) + Math.abs(start.y) + Math.abs(start.rot)).toBe(0);
        }
      }
    });
});
