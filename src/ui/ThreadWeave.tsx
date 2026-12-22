/**
 * 回想（妹の回想・殺した夜の回想）に入る・出るときの、赤い糸の演出（12/22 本人）。
 * - cover : 画面の外から、赤い糸が次々にたくさん飛んできて（「画面の外がわから集まっていく」「集まってくる糸をもっといっぱい」）、まん中に集まる →
 *           集まったところから、ぐるぐる渦をまいて外へ広がり、画面ぜんぶを赤い糸で塗りかためる（「全画面」）
 * - reveal: 討論で赤い糸がほどけるときと同じ（「集まったあと、討論パートと同じ演出で、解けて崩れていく」）:
 *           白く光って、飛んできた糸はまん中で切れて、根もと側は引っこみながらたれ、先側はたれ落ちる。渦はゆるんで広がりながら、落ちて消える。うしろに新しい場面
 * 糸の描き方は討論の RedThreads と同じ（1本を2回描く: 太く薄いにじみ → 細く濃い芯。色は rgb(194,48,74)）
 */
import { useEffect, useRef } from 'react';

const RED = '194,48,74';
const N_SHOT = 180;
const N_SPIRAL = 170;
const rng = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const eo = (p: number) => 1 - Math.pow(1 - p, 3);
const ei = (p: number) => p * p * p;

interface Shot {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  w: number;
  t: number;
}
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
    // cover と reveal で同じ糸になるように、id で種を決める
    const r = rng(id * 7919 + 17);
    const diag = Math.hypot(W, H);
    const s = Math.max(0.6, H / 1080);
    const shots: Shot[] = Array.from({ length: N_SHOT }, (_, i) => {
      const side = Math.floor(r() * 4);
      const [ax, ay] = side === 0 ? [r() * W, -40] : side === 1 ? [r() * W, H + 40] : side === 2 ? [-40, r() * H] : [W + 40, r() * H];
      const ang = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * Math.min(W, H) * 0.14;
      return { ax, ay, bx: W / 2 + Math.cos(ang) * rad, by: H / 2 + Math.sin(ang) * rad, w: (1.3 + r() * 2.2) * s, t: (i / N_SHOT) * 0.4 };
    });
    const spirals: Spiral[] = Array.from({ length: N_SPIRAL }, (_, i) => {
      const k = i / N_SPIRAL;
      return {
        cx: W / 2 + (r() - 0.5) * W * (0.08 + k * 0.5),
        cy: H / 2 + (r() - 0.5) * H * (0.08 + k * 0.5),
        a0: r() * Math.PI * 2,
        sweep: (1.2 + r() * 2.2) * Math.PI * (r() < 0.5 ? 1 : -1),
        r0: diag * (0.01 + k * 0.08),
        r1: diag * (0.08 + k * 0.62 + r() * 0.12),
        w: (1.4 + r() * 2.6) * s,
        t: 0.28 + k * 0.5,
      };
    });
    const stroke = (w: number, alpha: number, path: () => void) => {
      if (alpha <= 0.01) return;
      for (const [lw, al] of [
        [w * 3.2, 0.16],
        [w, 0.92],
      ] as const) {
        x.strokeStyle = `rgba(${RED},${al * alpha})`;
        x.lineWidth = lw;
        x.lineCap = 'round';
        x.beginPath();
        path();
        x.stroke();
      }
    };
    /** 線（a → b のうち from〜to。sag = まん中のたるみ） */
    const line = (ax: number, ay: number, bx: number, by: number, w: number, alpha: number, from = 0, to = 1, sag = 0) =>
      stroke(w, alpha, () => {
        const seg = 12;
        for (let j = 0; j <= seg; j++) {
          const u = from + ((to - from) * j) / seg;
          const px = ax + (bx - ax) * u;
          const py = ay + (by - ay) * u + Math.sin(Math.PI * u) * sag;
          if (j === 0) x.moveTo(px, py);
          else x.lineTo(px, py);
        }
      });
    /** 渦（to まで。loose = ゆるんで広がる量、dy = 落ちる量） */
    const spiral = (sp: Spiral, to: number, alpha: number, loose = 0, dy = 0) =>
      stroke(sp.w, alpha, () => {
        const seg = 40;
        for (let j = 0; j <= seg; j++) {
          const u = (to * j) / seg;
          const a = sp.a0 + sp.sweep * u;
          const rr = (sp.r0 + (sp.r1 - sp.r0) * u) * (1 + loose);
          const px = sp.cx + Math.cos(a) * rr;
          const py = sp.cy + Math.sin(a) * rr * 0.86 + dy;
          if (j === 0) x.moveTo(px, py);
          else x.lineTo(px, py);
        }
      });
    const t0 = performance.now();
    const dur = phase === 'cover' ? coverMs : revealMs;
    let raf = 0;
    const frame = () => {
      const T = clamp((performance.now() - t0) / dur);
      x.clearRect(0, 0, W, H);
      if (phase === 'cover') {
        x.fillStyle = `rgba(40,4,10,${Math.pow(clamp((T - 0.25) / 0.75), 1.4)})`;
        x.fillRect(0, 0, W, H);
        for (const h of shots) {
          const p = eo(clamp((T - h.t) / 0.14));
          if (p > 0) line(h.ax, h.ay, h.bx, h.by, h.w, 1, 0, p);
        }
        for (const sp of spirals) {
          const p = eo(clamp((T - sp.t) / 0.2));
          if (p > 0) spiral(sp, p, 1);
        }
      } else {
        // 討論の「ほどける」と同じ: 糸はまん中で切れる。根もと側は引っこみながらたれ、先側は落ちる。渦はゆるんで、落ちて消える
        x.fillStyle = `rgba(40,4,10,${1 - eo(clamp(T / 0.4))})`;
        x.fillRect(0, 0, W, H);
        shots.forEach((h, i) => {
          const d = clamp((T - 0.03 - (i % 9) * 0.02) / 0.8);
          const fade = 1 - d;
          line(h.ax, h.ay, h.bx, h.by, h.w, fade, 0, 0.5 - 0.42 * eo(d), d * 80 * s);
          const fall = ei(d) * H * 0.9;
          const mx = (h.ax + h.bx) / 2;
          const my = (h.ay + h.by) / 2;
          line(mx, my + fall, h.bx, h.by + fall * 0.6, h.w, fade, 0, 1, d * 120 * s);
        });
        spirals.forEach((sp, i) => {
          const d = clamp((T - (i % 7) * 0.025) / 0.85);
          spiral(sp, 1, 1 - eo(d), eo(d) * 0.35, ei(d) * H * 0.5);
        });
      }
      if (T < 1) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [phase, id, coverMs, revealMs]);
  return <canvas ref={ref} className="tx-weave" />;
}
