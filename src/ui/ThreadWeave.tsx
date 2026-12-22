/**
 * 回想（妹の回想）に入る・出るときの、赤い糸の演出（12/22 本人）。
 * - cover : 画面の外から、赤い糸が次々にたくさん飛んできて（「画面の外がわから集まっていく」「集まってくる糸をもっといっぱい」）、まん中に集まる →
 *           集まったところから、ぐるぐる渦をまいて外へ広がり、画面ぜんぶを赤い糸で塗りかためる（「全画面」）。12/23 本人「糸が集まるのは前のでおk」
 * - reveal: 白く光って、糸が1本ずつ、いくつにも切れて、ばらばらにほどけながら散って、消える。うしろに新しい場面
 *           （12/22 本人「討論シーンみたいにバッラバラに切り刻まれる感じ」、12/23「糸がばらばらにほどけて消えてほしい。前の解け方をもっとバラバラに」）。
 *           ほどけるのは、まん中から外へ順に。切れた糸は、外へ飛びながら、くるっと曲がって、細くなって、落ちて消える
 * 糸の描き方は討論の RedThreads と同じ（1本を2回描く: 太く薄いにじみ → 細く濃い芯。色は rgb(194,48,74)）。テストは tests/thread-transition.test.ts
 */
import { useEffect, useRef } from 'react';

const RED = '194,48,74';
const N_SHOT = 180;
const N_SPIRAL = 170;
type Pt = [number, number];

/** 種つきの乱数（RedThreads・エンディングMV と同じ） */
const rng = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const eo = (p: number) => 1 - Math.pow(1 - p, 3);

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

/** 集まってくる糸と渦（cover と reveal で同じ糸になるように、id で種を決める） */
export function weaveOf(id: number, W: number, H: number) {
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
  return { shots, spirals };
}
type Weave = ReturnType<typeof weaveOf>;

/** 渦の u（0〜1）の点 */
const spiralAt = (sp: Spiral, u: number): Pt => {
  const a = sp.a0 + sp.sweep * u;
  const rr = sp.r0 + (sp.r1 - sp.r0) * u;
  return [sp.cx + Math.cos(a) * rr, sp.cy + Math.sin(a) * rr * 0.86];
};

/**
 * 切れた糸の1こ（ほどけるときに、ばらばらに散るもの）。pts = 塗りかためたときの形、m = まん中、
 * v = はじめの速さ（px/秒）、spin = 回る速さ（ラジアン/秒）、curl = くるっと曲がる量、delay・life = いつほどけはじめて、どれだけで消えるか（reveal の 0〜1）
 */
export interface Bit {
  pts: Pt[];
  mx: number;
  my: number;
  vx: number;
  vy: number;
  spin: number;
  curl: number;
  delay: number;
  life: number;
  w: number;
}

/** ほどけるとき、まん中から外へ順に（いちばん外は、これだけおくれる） */
const SPREAD = 0.16;

/** 糸を、ばらばらの切れはしにする（糸1本を5〜9こ、渦1つを4〜7こに切る） */
export function bitsOf(wv: Weave, id: number, W: number, H: number): Bit[] {
  const r = rng(id * 131 + 3);
  const k = H / 800;
  const maxD = Math.hypot(W / 2, H / 2);
  const bits: Bit[] = [];
  const add = (pts: Pt[], w: number) => {
    const [mx, my] = pts[Math.floor(pts.length / 2)];
    const dx = mx - W / 2;
    const dy = my - H / 2;
    const d = Math.hypot(dx, dy) || 1;
    const sp = (220 + r() * 620) * k;
    const delay = 0.02 + (Math.min(d, maxD) / maxD) * SPREAD + r() * 0.06;
    bits.push({
      pts,
      mx,
      my,
      vx: (dx / d) * sp + (r() - 0.5) * 260 * k,
      vy: (dy / d) * sp * 0.6 - (100 + r() * 300) * k,
      spin: (r() - 0.5) * 14,
      curl: (r() < 0.5 ? -1 : 1) * (2 + r() * 4),
      delay,
      life: Math.min(0.5 + r() * 0.25, 0.97 - delay),
      w,
    });
  };
  /** 0〜1 を n こに切る（切れめは、ばらばらの場所） */
  const cuts = (n: number) => {
    const c = Array.from({ length: n - 1 }, () => 0.04 + r() * 0.92).sort((a, b) => a - b);
    return [0, ...c, 1];
  };
  for (const h of wv.shots) {
    const c = cuts(5 + Math.floor(r() * 5));
    for (let i = 0; i + 1 < c.length; i++) {
      // 縮れたときに、なめらかに曲がるように、点は多め
      const pts: Pt[] = Array.from({ length: 9 }, (_, j) => {
        const u = c[i] + ((c[i + 1] - c[i]) * j) / 8;
        return [h.ax + (h.bx - h.ax) * u, h.ay + (h.by - h.ay) * u];
      });
      add(pts, h.w);
    }
  }
  for (const sp of wv.spirals) {
    const c = cuts(4 + Math.floor(r() * 4));
    for (let i = 0; i + 1 < c.length; i++) {
      const n = 8 + Math.ceil((c[i + 1] - c[i]) * 30);
      add(
        Array.from({ length: n + 1 }, (_, j) => spiralAt(sp, c[i] + ((c[i + 1] - c[i]) * j) / n)),
        sp.w,
      );
    }
  }
  return bits;
}

/** 切れはしの、ほどけぐあい（0 = まだ塗りかためたまま、1 = 消えた） */
export const bitProgress = (b: Bit, T: number): number => clamp((T - b.delay) / b.life);
/** 切れはしの濃さ（飛んでいるあいだは濃いまま、終わりぎわに消える） */
export const bitAlpha = (d: number): number => Math.max(0, 1 - Math.pow(d, 2.2));

/** ふつうの長さでの、ほどける時間（秒）。開発用にゆっくりにしたとき（__txSlow）は、時間だけのばす */
const REVEAL_S = 1.0;

/** 1本を2回描く（太く薄いにじみ → 細く濃い芯）。前のまま、1本ずつ描く（重なったところほど赤く濃くなる） */
function stroke(x: CanvasRenderingContext2D, w: number, alpha: number, path: () => void) {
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
}

/** 集まっていく糸（cover の T 0〜1。T=1 で画面ぜんぶが赤い糸でうまる）。前のまま */
function drawCover(x: CanvasRenderingContext2D, wv: Weave, W: number, H: number, T: number) {
  x.fillStyle = `rgba(40,4,10,${Math.pow(clamp((T - 0.25) / 0.75), 1.4)})`;
  x.fillRect(0, 0, W, H);
  for (const h of wv.shots) {
    const p = eo(clamp((T - h.t) / 0.14));
    if (p > 0)
      stroke(x, h.w, 1, () => {
        x.moveTo(h.ax, h.ay);
        x.lineTo(h.ax + (h.bx - h.ax) * p, h.ay + (h.by - h.ay) * p);
      });
  }
  for (const sp of wv.spirals) {
    const p = eo(clamp((T - sp.t) / 0.2));
    if (p > 0)
      stroke(x, sp.w, 1, () => {
        const seg = 40;
        for (let j = 0; j <= seg; j++) {
          const [px, py] = spiralAt(sp, (p * j) / seg);
          if (j === 0) x.moveTo(px, py);
          else x.lineTo(px, py);
        }
      });
  }
}

/** ほどけていく糸（reveal の T 0〜1）。切れはしは2000こくらい */
function drawReveal(x: CanvasRenderingContext2D, bits: Bit[], W: number, H: number, T: number) {
  const k = H / 800;
  // うしろの暗い赤は、すぐにうすくなる（ほどけた糸のすきまから、新しい場面が見える）
  x.fillStyle = `rgba(40,4,10,${1 - eo(clamp((T - 0.05) / 0.5))})`;
  x.fillRect(0, 0, W, H);
  for (const b of bits) {
    const d = bitProgress(b, T);
    const a = bitAlpha(d);
    if (a <= 0.01) continue;
    if (d <= 0) {
      stroke(x, b.w, 1, () => b.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))));
      continue;
    }
    // 外へ飛んで、落ちる。回りながら、くるっと縮れて（ほどける）、細くなって消える
    const ts = d * b.life * REVEAL_S;
    const ox = b.vx * ts;
    const oy = b.vy * ts + 0.5 * 2600 * k * ts * ts;
    const rot = b.spin * ts;
    // 切れたとたんに縮んで、切れめがすぐ開く
    const e = eo(d);
    const stretch = 1 - 0.45 * e;
    const n = b.pts.length - 1;
    stroke(x, b.w * (1 - 0.45 * d), a, () =>
      b.pts.forEach(([px, py], i) => {
        const s = n ? i / n - 0.5 : 0;
        const ang = rot + b.curl * e * s;
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        const rx = (px - b.mx) * stretch;
        const ry = (py - b.my) * stretch;
        const qx = b.mx + ox + rx * c - ry * sn;
        const qy = b.my + oy + rx * sn + ry * c;
        if (i) x.lineTo(qx, qy);
        else x.moveTo(qx, qy);
      }),
    );
  }
  // ほどける瞬間に、白く光る
  const fl = T < 0.06 ? T / 0.06 : Math.pow(1 - clamp((T - 0.06) / 0.34), 2);
  if (fl > 0.01) {
    x.fillStyle = `rgba(255,246,238,${0.3 * fl})`;
    x.fillRect(0, 0, W, H);
  }
}

export function ThreadWeave({ phase, id, coverMs, revealMs }: { phase: 'cover' | 'reveal'; id: number; coverMs: number; revealMs: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = c.clientWidth || window.innerWidth;
    const H = c.clientHeight || window.innerHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const wv = weaveOf(id, W, H);
    const bits = phase === 'reveal' ? bitsOf(wv, id, W, H) : [];
    const t0 = performance.now();
    const dur = phase === 'cover' ? coverMs : revealMs;
    let raf = 0;
    const frame = () => {
      const T = clamp((performance.now() - t0) / dur);
      x.clearRect(0, 0, W, H);
      if (phase === 'cover') drawCover(x, wv, W, H, T);
      else drawReveal(x, bits, W, H, T);
      if (T < 1) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [phase, id, coverMs, revealMs]);
  return <canvas ref={ref} className="tx-weave" />;
}
