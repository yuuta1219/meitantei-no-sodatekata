/**
 * 回想（妹の回想）に入る・出るときの、赤い糸の演出。
 * - cover : 前のまま（12/23 本人「糸が集まるのは前のでおk」）。画面の外から、赤い糸が次々にたくさん飛んできて、まん中に集まる →
 *           集まったところから、ぐるぐる渦をまいて外へ広がり、画面ぜんぶを赤い糸で塗りかためる
 * - reveal: 塗りかためた赤い糸を、赤い糸が何本もシュッと走って切り刻み、切られたかけらが、回りながらはじけ飛んで落ちる。うしろに新しい場面
 *           （12/22 本人「討論シーンみたいにバッラバラに切り刻まれる感じ」、12/23「糸がばらばらに切られるって話であって」）
 * 糸の描き方は討論の RedThreads と同じ（1本を2回描く: 太く薄いにじみ → 細く濃い芯。色は rgb(194,48,74)）。
 * 切る線・かけらの形・かけらの飛び方は shatter.ts（テストは tests/thread-transition.test.ts）
 */
import { useEffect, useRef } from 'react';
import { cutScreen, flightAt, flightOf, rng, sideOf, slashes, type Flight, type Shard, type Slash } from './shatter';

const RED = '194,48,74';
const HOT = '255,238,226';
const N_SHOT = 180;
const N_SPIRAL = 170;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const PR = (T: number, a: number, b: number) => clamp((T - a) / (b - a));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const eo = (p: number) => 1 - Math.pow(1 - p, 3);

/** reveal の 0〜1 のうち、ここまでで切り終わる（ここから、かけらが飛ぶ） */
export const CUT_END = 0.26;
/** 1本の糸が走りはじめるとき・走りきるまで（reveal の 0〜1） */
const slashAt = (l: Slash) => 0.01 + l.t * 0.17;
const SLASH_LEN = 0.08;
/** 切られたところが、線にそって、ずれる量（px。高さ 800 のとき） */
const SLIDE = 6;
/** かけらが飛ぶ時間（秒）。shatter.ts の flightOf は、この長さで、もとの場所から画面の3割以上はなれるように決めてある */
export const FLY_S = 0.85;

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
interface Scrap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  spin: number;
  len: number;
  w: number;
  bend: number;
}

/** 集まってくる糸と渦（cover と reveal で同じ糸になるように、id で種を決める） */
function weaveOf(id: number, W: number, H: number) {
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

/** 集まっていく糸（cover の T 0〜1。T=1 で画面ぜんぶが赤い糸でうまる） */
function drawWeave(x: CanvasRenderingContext2D, wv: ReturnType<typeof weaveOf>, W: number, H: number, T: number) {
  x.fillStyle = `rgba(40,4,10,${Math.pow(clamp((T - 0.25) / 0.75), 1.4)})`;
  x.fillRect(0, 0, W, H);
  for (const h of wv.shots) {
    const p = eo(clamp((T - h.t) / 0.14));
    if (p > 0)
      stroke(x, h.w, 1, () => {
        x.moveTo(h.ax, h.ay);
        x.lineTo(lerp(h.ax, h.bx, p), lerp(h.ay, h.by, p));
      });
  }
  for (const sp of wv.spirals) {
    const p = eo(clamp((T - sp.t) / 0.2));
    if (p > 0)
      stroke(x, sp.w, 1, () => {
        const seg = 40;
        for (let j = 0; j <= seg; j++) {
          const u = (p * j) / seg;
          const a = sp.a0 + sp.sweep * u;
          const rr = sp.r0 + (sp.r1 - sp.r0) * u;
          const px = sp.cx + Math.cos(a) * rr;
          const py = sp.cy + Math.sin(a) * rr * 0.86;
          if (j === 0) x.moveTo(px, py);
          else x.lineTo(px, py);
        }
      });
  }
}

/** 切る糸（RedThreads と同じ描き方）。p = どこまで伸びたか、sag = 線と直角に、まん中をしならせる量 */
function thread(x: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, p: number, w: number, a: number, rgb = RED, sag = 0) {
  if (p <= 0 || a <= 0.004) return;
  x.lineCap = 'round';
  for (const [lw, al] of [
    [w * 3.4, 0.16],
    [w, 0.95],
  ]) {
    x.strokeStyle = `rgba(${rgb},${al * a})`;
    x.lineWidth = lw;
    x.beginPath();
    x.moveTo(ax, ay);
    const ex = lerp(ax, bx, p);
    const ey = lerp(ay, by, p);
    if (sag) {
      const len = Math.hypot(ex - ax, ey - ay) || 1;
      x.quadraticCurveTo((ax + ex) / 2 - ((ey - ay) / len) * sag, (ay + ey) / 2 + ((ex - ax) / len) * sag, ex, ey);
    } else x.lineTo(ex, ey);
    x.stroke();
  }
}

/** 光の点（糸の先） */
function glow(x: CanvasRenderingContext2D, px: number, py: number, r: number, a: number) {
  if (a <= 0.004) return;
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgba(${HOT},${a})`);
  g.addColorStop(0.25, `rgba(255,170,180,${0.5 * a})`);
  g.addColorStop(1, `rgba(${RED},0)`);
  x.fillStyle = g;
  x.fillRect(px - r, py - r, r * 2, r * 2);
}

/** かけらの、飛んでいる時間 fly 秒での濃さ（飛び終わる前に消える） */
export const shardAlpha = (fly: number): number => {
  const fp = fly / FLY_S;
  return fp < 0.4 ? 1 : Math.max(0, 1 - Math.pow((fp - 0.4) / 0.52, 1.4));
};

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
    const k = H / 800;
    const t0 = performance.now();
    const dur = phase === 'cover' ? coverMs : revealMs;
    let raf = 0;

    // reveal: 塗りかためた画面（cover の終わりと同じ絵）を1枚に描いておいて、切る線で、かけらに分ける
    let woven: HTMLCanvasElement | null = null;
    let lines: Slash[] = [];
    let pieces: { s: Shard; f: Flight }[] = [];
    let scraps: Scrap[] = [];
    if (phase === 'reveal') {
      woven = document.createElement('canvas');
      woven.width = c.width;
      woven.height = c.height;
      const wx = woven.getContext('2d')!;
      wx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWeave(wx, wv, W, H, 1);
      lines = slashes(id * 7919 + 101, W, H);
      const r = rng(id * 104729 + 7);
      pieces = cutScreen(W, H, lines).map((s) => ({ s, f: flightOf(s, W, H, r) }));
      // 糸の切れはし（切ったところから飛びちる）
      const r2 = rng(id * 31 + 5);
      scraps = Array.from({ length: 70 }, (_, i) => {
        const l = lines[i % lines.length];
        const u = 0.06 + r2() * 0.88;
        const side = r2() < 0.5 ? -1 : 1;
        const sp = (160 + r2() * 460) * k;
        return {
          x: lerp(l.a[0], l.b[0], u),
          y: lerp(l.a[1], l.b[1], u),
          vx: -l.d[1] * side * sp + (r2() - 0.5) * 140 * k,
          vy: l.d[0] * side * sp - (120 + r2() * 260) * k,
          ang: r2() * Math.PI * 2,
          spin: (r2() - 0.5) * 18,
          len: (10 + r2() * 34) * k,
          w: (1.3 + r2() * 1.8) * k,
          bend: (r2() - 0.5) * 16 * k,
        };
      });
    }

    const frame = () => {
      const T = clamp((performance.now() - t0) / dur);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      if (phase === 'cover') drawWeave(x, wv, W, H, T);
      else {
        // 糸が走りきった瞬間に、画面がゆれる（線と直角の向き）
        let shx = 0;
        let shy = 0;
        for (const l of lines) {
          const s0 = slashAt(l);
          const q = PR(T, s0 + SLASH_LEN * 0.8, s0 + SLASH_LEN * 0.8 + 0.1);
          if (q > 0 && q < 1) {
            const amp = 7 * k * Math.pow(1 - q, 2) * Math.cos(q * Math.PI * 3);
            shx += -l.d[1] * amp;
            shy += l.d[0] * amp;
          }
        }
        x.translate(shx, shy);
        // 切り終わるまでは、うしろを暗くしておく（かけらのすきまから、新しい場面が見えないように）
        const back = 1 - PR(T, CUT_END, CUT_END + 0.05);
        if (back > 0) {
          x.fillStyle = `rgba(5,3,7,${back})`;
          x.fillRect(-20, -20, W + 40, H + 40);
        }
        // かけら（塗りかためた赤い糸を、切った形で切りぬいたもの）
        const fly = Math.max(0, (T - CUT_END) / (1 - CUT_END)) * FLY_S;
        for (const { s, f } of pieces) {
          let ox = 0;
          let oy = 0;
          for (const l of lines) {
            const q = eo(PR(T, slashAt(l) + SLASH_LEN * 0.7, slashAt(l) + SLASH_LEN + 0.06));
            if (q <= 0) continue;
            const side = sideOf(l, s.cx, s.cy);
            ox += l.d[0] * side * SLIDE * k * q;
            oy += l.d[1] * side * SLIDE * k * q;
          }
          const ft = Math.max(0, fly - f.delay / 1000);
          const a = shardAlpha(ft);
          if (a <= 0.004) continue;
          const at = flightAt(f, ft);
          const fp = ft / FLY_S;
          // 奥へ遠ざかって、手前・奥にかたむく（2D なので、大きさで見せる）
          const z = 1400 / (1400 - f.z * fp);
          const sx = z * Math.cos(((f.ty * fp) / 180) * Math.PI);
          const sy = z * Math.cos(((f.tx * fp) / 180) * Math.PI);
          x.save();
          x.globalAlpha = a;
          x.translate(s.cx + ox + at.x, s.cy + oy + at.y);
          x.rotate((at.rot / 180) * Math.PI);
          x.scale(sx, sy);
          x.translate(-s.cx, -s.cy);
          x.beginPath();
          s.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
          x.closePath();
          x.clip();
          x.drawImage(woven!, 0, 0, W, H);
          // 切られたふち（赤く熱い。飛んでいるうちに冷める）
          const ea = 1 - PR(T, CUT_END + 0.05, CUT_END + 0.45);
          s.pts.forEach((p, i) => {
            const li = s.cut[i];
            if (li < 0 || ea <= 0) return;
            const l = lines[li];
            const on = PR(T, slashAt(l) + SLASH_LEN * 0.6, slashAt(l) + SLASH_LEN);
            if (on <= 0) return;
            const q = s.pts[(i + 1) % s.pts.length];
            const w = l.w * k;
            for (const [sw, col] of [
              [w * 6, `rgba(${RED},${0.3 * ea * on})`],
              [w * 2.4, `rgba(${RED},${0.95 * ea * on})`],
              [w * 0.8, `rgba(${HOT},${0.9 * ea * on})`],
            ] as const) {
              x.strokeStyle = col;
              x.lineWidth = sw;
              x.beginPath();
              x.moveTo(p[0], p[1]);
              x.lineTo(q[0], q[1]);
              x.stroke();
            }
          });
          x.restore();
        }
        // 切る糸（シュッと走る。走っているあいだは、むちのように少ししなる）
        for (const l of lines) {
          const s0 = slashAt(l);
          const p = eo(PR(T, s0, s0 + SLASH_LEN));
          const gone = 1 - PR(T, CUT_END, CUT_END + 0.08);
          if (p <= 0 || gone <= 0) continue;
          const w = l.w * k;
          const bend = (1 - p) * 70 * k * (Math.round(l.t * lines.length) % 2 ? -1 : 1);
          thread(x, l.a[0], l.a[1], l.b[0], l.b[1], p, w * 1.3, gone, RED, bend);
          thread(x, l.a[0], l.a[1], l.b[0], l.b[1], p, w * 0.5, gone, HOT, bend);
          if (p < 1) glow(x, lerp(l.a[0], l.b[0], p), lerp(l.a[1], l.b[1], p), 30 * k, 1);
        }
        // はじける瞬間の光
        const fl = Math.pow(1 - PR(T, CUT_END - 0.02, CUT_END + 0.2), 2) * PR(T, CUT_END - 0.04, CUT_END - 0.02);
        if (fl > 0) {
          const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.6);
          g.addColorStop(0, `rgba(255,240,226,${0.4 * fl})`);
          g.addColorStop(1, 'rgba(255,240,226,0)');
          x.fillStyle = g;
          x.fillRect(0, 0, W, H);
        }
        // 糸の切れはし
        if (fly > 0) {
          const fade = 1 - PR(fly, FLY_S * 0.35, FLY_S * 0.9);
          for (const s of scraps) {
            const px = s.x + s.vx * fly;
            const py = s.y + s.vy * fly + 0.5 * 2400 * k * fly * fly;
            const a = s.ang + s.spin * fly;
            const dx = (Math.cos(a) * s.len) / 2;
            const dy = (Math.sin(a) * s.len) / 2;
            thread(x, px - dx, py - dy, px + dx, py + dy, 1, s.w, fade, RED, s.bend);
          }
        }
      }
      if (T < 1) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [phase, id, coverMs, revealMs]);
  return <canvas ref={ref} className="tx-weave" />;
}

/** はじける前に、全部の糸が走りきっているか（テスト用） */
export const allCutBy = (lines: Slash[]): number => Math.max(...lines.map((l) => slashAt(l) + SLASH_LEN));
