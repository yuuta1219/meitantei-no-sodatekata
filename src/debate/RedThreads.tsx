/**
 * 赤い糸の演出（12/21 本人: 「正解の言葉を選んだ時に、めちゃくちゃ赤い糸が飛んできて巻き込む」「そのあと解けてカットイン」）。
 * 糸の描き方は、エンディングMV「星座の外側で」の説明書のまま（kyozai-video/lessons/meitantei-ed/RED-THREAD.md）:
 *   赤い糸＝世間が勝手に引いた線（レッテル）。1本を2回描く（太く薄いにじみ → 細く濃い芯）。色は rgb(194,48,74)。0.3秒でシュッと伸ばし、少しずつずらす
 * - bind: 画面の外から糸が次々に飛んできて、押したセリフの赤い言葉（target）に巻きつく。巻きつくあいだ、全体が小さくふるえる
 *   （12/21 本人: 「糸は探偵じゃなくてコメント（セリフ）に。カメラは移動してもいいけど、セリフは出たまま」）
 * - hold: 巻きついたまま（論点1で、氷室が渡すものを選んでいるあいだ）
 * - unbind: 白く光って、糸がまん中で切れてたれ落ち、輪はゆるんで消える
 * すべて「その場面が始まってからの秒」と、種つきの乱数で決まる（何度描いても同じ形）。
 */
import { useEffect, useRef } from 'react';
import { speedNow } from '../ui/settings';

export type ThreadMode = 'off' | 'bind' | 'hold' | 'unbind';

const RED = '194,48,74';
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const PR = (T: number, a: number, b: number) => clamp((T - a) / (b - a));
const eo = (p: number) => 1 - Math.pow(1 - p, 4);
const ei = (p: number) => p * p * p;
const rng = (n: number) => () => {
  n |= 0;
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** 糸: p=どこまで伸びたか, q=どこから（切れたとき）, sag=たるみ, w=太さ, a=濃さ */
function thread(x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, p = 1, o: { sag?: number; w?: number; a?: number; q?: number; rgb?: string } = {}) {
  const { sag = 0, w = 3, a = 1, q = 0, rgb = RED } = o;
  if (p <= q || a <= 0.004) return;
  const n = 36;
  x.lineCap = 'round';
  for (const [lw, al] of [
    [w * 3.4, 0.16],
    [w, 0.95],
  ]) {
    x.strokeStyle = `rgba(${rgb},${al * a})`;
    x.lineWidth = lw;
    x.beginPath();
    for (let i = 0; i <= n; i++) {
      const u = lerp(q, p, i / n);
      const X = lerp(x0, x1, u);
      const Y = lerp(y0, y1, u) + sag * 4 * u * (1 - u);
      if (i) x.lineTo(X, Y);
      else x.moveTo(X, Y);
    }
    x.stroke();
  }
}

/** ゆがんだ輪（巻きつく糸）。手前の半分は明るく、奥の半分は暗く描いて、玉に見せる。p=描けたところまで（0〜1） */
function ring(x: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, rot: number, wob: number, p: number, w: number, a: number) {
  if (p <= 0 || a <= 0.004) return;
  const n = 64;
  const pt = (t: number) => {
    const r = 1 + wob * Math.sin(t * 3 + rot * 5);
    const ex = Math.cos(t) * rx * r;
    const ey = Math.sin(t) * ry * r;
    return [cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot)] as const;
  };
  x.lineCap = 'round';
  for (const front of [false, true]) {
    for (const [lw, al] of [
      [w * 3.4, 0.14],
      [w, front ? 0.95 : 0.45],
    ]) {
      x.strokeStyle = front ? `rgba(${RED},${al * a})` : `rgba(120,20,40,${al * a})`;
      x.lineWidth = lw;
      x.beginPath();
      let on = false;
      for (let i = 0; i <= n * p; i++) {
        const t = (i / n) * Math.PI * 2;
        const isFront = Math.sin(t) >= 0;
        const [X, Y] = pt(t);
        if (isFront !== front) {
          on = false;
          continue;
        }
        if (on) x.lineTo(X, Y);
        else x.moveTo(X, Y);
        on = true;
      }
      x.stroke();
    }
  }
}

interface Shot {
  a: [number, number];
  b: [number, number];
  t: number;
  w: number;
}
interface Loop {
  dx: number;
  dy: number;
  rx: number;
  ry: number;
  rot: number;
  wob: number;
  t: number;
  w: number;
}

export interface Target {
  x: number;
  y: number;
  w: number;
  h: number;
}

function makePlan(seed: number, W: number, H: number, tg: Target) {
  const r = rng(seed);
  const cx = tg.x + tg.w / 2;
  const cy = tg.y + tg.h / 2;
  // 糸がささる範囲・輪の大きさは、赤い言葉の大きさに合わせる（横書きなら横長、縦書きなら縦長）
  const hw = Math.max(tg.w / 2, H * 0.04);
  const hh = Math.max(tg.h / 2, H * 0.04);
  const shots: Shot[] = [...Array(38)].map((_, i) => {
    const side = Math.floor(r() * 4);
    const a: [number, number] =
      side === 0 ? [r() * W, -60] : side === 1 ? [r() * W, H + 60] : side === 2 ? [-60, r() * H] : [W + 60, r() * H];
    const ang = r() * Math.PI * 2;
    const rad = Math.sqrt(r());
    const b: [number, number] = [cx + Math.cos(ang) * rad * hw * 1.05, cy + Math.sin(ang) * rad * hh * 1.05];
    return { a, b, t: i * 0.032, w: 1.6 + r() * 2.4 };
  });
  const tall = hh > hw;
  const loops: Loop[] = [...Array(17)].map((_, i) => ({
    dx: tall ? (r() - 0.5) * hw * 0.5 : (r() - 0.5) * hw * 1.4,
    dy: tall ? (r() - 0.5) * hh * 1.4 : (r() - 0.5) * hh * 0.5,
    rx: tall ? hw * (1.1 + r() * 0.8) : hw * (0.35 + r() * 0.5),
    ry: tall ? hh * (0.35 + r() * 0.5) : hh * (1.1 + r() * 0.8),
    rot: (r() - 0.5) * 0.7,
    wob: 0.04 + r() * 0.08,
    t: 0.35 + i * 0.055,
    w: 1.8 + r() * 2.2,
  }));
  return { shots, loops, cx, cy };
}

export default function RedThreads({ mode, cue, target }: { mode: ThreadMode; cue: number; target: Target | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ mode, t0: performance.now(), cue, target });

  useEffect(() => {
    state.current = { mode, t0: performance.now(), cue, target };
  }, [mode, cue, target]);

  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext('2d')!;
    let raf = 0;
    let plan = makePlan(cue, 1, 1, { x: 0, y: 0, w: 1, h: 1 });
    let planKey = '';
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = Math.min(window.devicePixelRatio, 2);
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      const { mode: m, t0, cue: k, target: tg } = state.current;
      if (m === 'off') return;
      const tgt = tg ?? { x: W * 0.4, y: H * 0.45, w: W * 0.2, h: H * 0.1 };
      const key = `${k}:${W}x${H}:${tgt.x},${tgt.y}`;
      if (key !== planKey) {
        plan = makePlan(k * 7919 + 13, W, H, tgt);
        planKey = key;
      }
      // 速さ（設定の speed。12/23 本人「1.2倍〜4倍速」）をかける。討論の待ち（Debate.tsx の lineMs の bind・unbind）も同じだけ短くなる
      const T = ((performance.now() - t0) / 1000) * speedNow();
      const s = H / 1080;
      const { shots, loops, cx, cy } = plan;
      // 画面を暗くするのは、main.tsx の .dg-dim（残したセリフより下に置くため。ここで暗くすると、セリフまで暗くなる）
      // ふるえ（巻きつくあいだ。巻ききったら、止まる）
      const shake = m === 'bind' ? 5 * s * (1 - PR(T, 1.2, 1.5)) : m === 'hold' ? 0.8 * s : 0;
      x.save();
      x.translate(Math.sin(T * 61) * shake, Math.cos(T * 47) * shake);
      if (m === 'bind' || m === 'hold') {
        const TT = m === 'hold' ? 99 : T;
        for (const h of shots) thread(x, h.a[0], h.a[1], h.b[0], h.b[1], eo(PR(TT, h.t, h.t + 0.3)), { w: h.w * s });
        const breathe = m === 'hold' ? 1 + Math.sin(T * 2.4) * 0.015 : 1 - 0.06 * PR(TT, 1.2, 1.5);
        for (const l of loops) ring(x, cx + l.dx, cy + l.dy, l.rx * breathe, l.ry * breathe, l.rot, l.wob, eo(PR(TT, l.t, l.t + 0.35)), l.w * s, 1);
      } else if (m === 'unbind') {
        // 糸は、まん中で切れる。根もと側は引っこみながらたれ、先側（人についていたほう）は落ちる
        shots.forEach((h, i) => {
          const d = PR(T, 0.05 + (i % 9) * 0.02, 0.85);
          const fade = 1 - d;
          thread(x, h.a[0], h.a[1], h.b[0], h.b[1], lerp(0.5, 0.08, eo(d)), { w: h.w * s, a: fade, sag: d * 80 * s });
          const fall = ei(d) * H * 0.9;
          thread(x, lerp(h.a[0], h.b[0], 0.5), lerp(h.a[1], h.b[1], 0.5) + fall, h.b[0], h.b[1] + fall * 0.6, 1, { w: h.w * s, a: fade, sag: d * 120 * s });
        });
        // 輪は、ゆるんで広がりながら消える
        loops.forEach((l) => {
          const d = PR(T, 0, 0.8);
          ring(x, cx + l.dx * (1 + d * 2), cy + l.dy + ei(d) * H * 0.2, l.rx * (1 + d * 1.2), l.ry * (1 + d * 2.4), l.rot + d * 0.8, l.wob * (1 + d * 3), 1, l.w * s, 1 - d);
        });
        // ほどける瞬間の光
        const f = 1 - PR(T, 0, 0.35);
        if (f > 0) {
          const g = x.createRadialGradient(cx, cy, 0, cx, cy, H * 0.7);
          g.addColorStop(0, `rgba(255,240,220,${0.45 * f})`); // カットインにも白い光があるので、弱め
          g.addColorStop(1, 'rgba(255,240,220,0)');
          x.fillStyle = g;
          x.fillRect(-20, -20, W + 40, H + 40);
        }
      }
      x.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="dg-threads" />;
}
