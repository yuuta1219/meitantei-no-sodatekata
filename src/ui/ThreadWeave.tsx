/**
 * 回想（妹の回想・殺した夜の回想）に入る・出るときの、赤い糸の演出（12/22 本人「ぐるぐる始まって、画面全体を赤い糸で塗り固める感じ。全画面」）。
 * - cover : まん中から、赤い糸がぐるぐる渦をまいて外へ広がり、どんどん重なって、画面ぜんぶを赤い糸で塗りかためる
 * - reveal: 白く光って、糸がほどけて（巻きもどりながら消えて）、うしろの新しい場面が見えてくる
 * 糸の描き方は討論の RedThreads と同じ（1本を2回描く: 太く薄いにじみ → 細く濃い芯。色は rgb(194,48,74)）
 */
import { useEffect, useRef } from 'react';

const RED = '194,48,74';
const N = 240;
const rng = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const eo = (p: number) => 1 - Math.pow(1 - p, 3);

interface Spiral {
  cx: number;
  cy: number;
  a0: number;
  sweep: number;
  r0: number;
  r1: number;
  w: number;
  t: number;
}

export function ThreadWeave({ phase, id, coverMs, revealMs }: { phase: 'cover' | 'reveal'; id: number; coverMs: number; revealMs: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = rng(id * 7919 + 17);
    const diag = Math.hypot(W, H);
    const s = H / 1080;
    // 渦: はじめは、まん中の近くで小さく。あとになるほど、外へ大きく
    const spirals: Spiral[] = Array.from({ length: N }, (_, i) => {
      const k = i / N;
      return {
        cx: W / 2 + (r() - 0.5) * W * (0.08 + k * 0.5),
        cy: H / 2 + (r() - 0.5) * H * (0.08 + k * 0.5),
        a0: r() * Math.PI * 2,
        sweep: (1.2 + r() * 2.2) * Math.PI * (r() < 0.5 ? 1 : -1),
        r0: diag * (0.01 + k * 0.08),
        r1: diag * (0.08 + k * 0.62 + r() * 0.12),
        w: (1.4 + r() * 2.6) * Math.max(0.6, s),
        t: k * 0.78,
      };
    });
    const draw = (sp: Spiral, from: number, to: number, alpha: number) => {
      if (to <= from || alpha <= 0.01) return;
      const seg = 44;
      for (const [lw, al] of [
        [sp.w * 3.2, 0.16],
        [sp.w, 0.92],
      ] as const) {
        x.strokeStyle = `rgba(${RED},${al * alpha})`;
        x.lineWidth = lw;
        x.lineCap = 'round';
        x.beginPath();
        for (let j = 0; j <= seg; j++) {
          const u = from + ((to - from) * j) / seg;
          const a = sp.a0 + sp.sweep * u;
          const rr = sp.r0 + (sp.r1 - sp.r0) * u;
          const px = sp.cx + Math.cos(a) * rr;
          const py = sp.cy + Math.sin(a) * rr * 0.86;
          if (j === 0) x.moveTo(px, py);
          else x.lineTo(px, py);
        }
        x.stroke();
      }
    };
    const t0 = performance.now();
    const dur = phase === 'cover' ? coverMs : revealMs;
    let raf = 0;
    const frame = () => {
      const T = clamp((performance.now() - t0) / dur);
      x.clearRect(0, 0, W, H);
      if (phase === 'cover') {
        // うしろを、だんだん暗い赤で塗りかためる（最後は、すきまなく）
        x.fillStyle = `rgba(40,4,10,${Math.pow(T, 1.6)})`;
        x.fillRect(0, 0, W, H);
        for (const sp of spirals) {
          const p = eo(clamp((T - sp.t) / 0.22));
          if (p > 0) draw(sp, 0, p, 1);
        }
      } else {
        // ほどける: 糸は、外がわから巻きもどりながら消える。うしろの赤も、ぬける
        x.fillStyle = `rgba(40,4,10,${1 - eo(clamp(T / 0.55))})`;
        x.fillRect(0, 0, W, H);
        spirals.forEach((sp, i) => {
          const d = eo(clamp((T - ((N - i) / N) * 0.45) / 0.45));
          draw(sp, 0, 1 - d, 1 - d * 0.6);
        });
      }
      if (T < 1) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [phase, id, coverMs, revealMs]);
  return <canvas ref={ref} className="tx-weave" />;
}
