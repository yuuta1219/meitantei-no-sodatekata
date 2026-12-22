/**
 * 回想に入る・出るときの赤い糸（src/ui/ThreadWeave.tsx）。
 * 糸が集まるのは前のまま、ほどけるときは、糸がばらばらに切れて、散って消える（12/23 本人「前の解け方をもっとバラバラに」）
 */
import { describe, expect, it } from 'vitest';
import { COVER_MS, REVEAL_MS } from '../src/story/transitions';
import { bitAlpha, bitProgress, bitsOf, weaveOf } from '../src/ui/ThreadWeave';

const SIZES: [number, number][] = [
  [1280, 800],
  [1920, 1080],
  [390, 844],
];

describe('回想に入る・出るときの赤い糸（集まって、ばらばらにほどけて消える）', () => {
  it('集まるのは前のまま 1.15 秒、ほどけるのは 1 秒（全部で 2.15 秒）', () => {
    expect(COVER_MS.thread).toBe(1150);
    expect(REVEAL_MS.thread).toBe(1000);
  });

  for (const [W, H] of SIZES)
    it(`糸は1本ずつ、いくつにも切れる。切れはしは、全部ほどけきって消える（${W}×${H}）`, () => {
      for (let id = 1; id < 12; id++) {
        const wv = weaveOf(id, W, H);
        const bits = bitsOf(wv, id, W, H);
        // 糸1本を5〜9こ、渦1つを4〜7こ（ばらばらに見えて、重すぎない数）
        expect(bits.length).toBeGreaterThanOrEqual(wv.shots.length * 5 + wv.spirals.length * 4);
        expect(bits.length).toBeLessThanOrEqual(wv.shots.length * 9 + wv.spirals.length * 7);
        for (const b of bits) {
          // はじめは、塗りかためたまま（まだ動かない）
          expect(bitProgress(b, 0)).toBe(0);
          // 終わる前に、消えきる
          expect(b.delay + b.life).toBeLessThanOrEqual(0.97 + 1e-9);
          expect(bitAlpha(bitProgress(b, 1))).toBe(0);
          expect(b.pts.length).toBeGreaterThanOrEqual(2);
        }
      }
    });

  it('ほどけるのは、まん中から外へ順に', () => {
    const W = 1280;
    const H = 800;
    const bits = bitsOf(weaveOf(3, W, H), 3, W, H);
    const dist = (b: { mx: number; my: number }) => Math.hypot(b.mx - W / 2, b.my - H / 2);
    const sorted = [...bits].sort((a, b) => dist(a) - dist(b));
    const n = Math.floor(sorted.length / 5);
    const avg = (xs: typeof bits) => xs.reduce((s, b) => s + b.delay, 0) / xs.length;
    expect(avg(sorted.slice(0, n))).toBeLessThan(avg(sorted.slice(-n)));
  });

  it('同じ id なら、何度でも同じ形（入るときと出るときで、別の形）', () => {
    expect(bitsOf(weaveOf(7, 1280, 800), 7, 1280, 800)).toEqual(bitsOf(weaveOf(7, 1280, 800), 7, 1280, 800));
    expect(bitsOf(weaveOf(7, 1280, 800), 7, 1280, 800)).not.toEqual(bitsOf(weaveOf(8, 1280, 800), 8, 1280, 800));
  });
});
