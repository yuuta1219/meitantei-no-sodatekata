/**
 * 回想（妹の回想）に入る・出るときの「集まった赤い糸を、切り刻む」演出の形（12/22 本人「討論シーンみたいにバッラバラに切り刻まれる感じ」、12/23「糸がばらばらに切られるって話」）。
 * - 赤い糸が、画面の外から外へ、まっすぐ何本も走る（slashes）
 * - 画面（集まった赤い糸でうまった画面）を、その糸の通った線で切って、かけら（凸の多角形）に分ける（cutScreen）
 * - かけらは、まん中から外へはじけて、回りながら下へ落ちる（flightOf / flightAt）
 * どれも種つきの乱数で決まる（同じ種なら、何度でも同じ形）。絵は src/ui/ThreadWeave.tsx、テストは tests/thread-transition.test.ts
 */
export type Pt = [number, number];

/** 種つきの乱数（RedThreads・エンディングMV と同じ） */
export const rng = (n: number) => () => {
  n |= 0;
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** 1本の糸。a から b へ走る（どちらも画面の少し外）。p = 線の上の1点、d = 向き（長さ1）。t = 走りはじめ（隠すあいだの 0〜1）、w = 太さ */
export interface Slash {
  a: Pt;
  b: Pt;
  p: Pt;
  d: Pt;
  t: number;
  w: number;
}

/** かけら。cut[i] = 辺 pts[i] → pts[i+1] を切った糸の番号（画面のふちのままの辺は -1） */
export interface Shard {
  pts: Pt[];
  cut: number[];
  cx: number;
  cy: number;
  area: number;
}

/** 糸の数。7本で、かけらは20こ前後になる */
export const SLASHES = 7;

/** 糸を走らせる線（画面のまん中あたりを通って、向きはばらばら） */
export function slashes(seed: number, W: number, H: number, n = SLASHES): Slash[] {
  const r = rng(seed);
  const base = r() * Math.PI;
  const m = 40;
  return Array.from({ length: n }, (_, i) => {
    // 向きは、半周を n 等分して少しずらす（同じ向きの線ばかりにならないように）。まん中の点は、画面の内がわ 6 割
    const ang = base + (i * Math.PI) / n + (r() - 0.5) * 0.3;
    const d: Pt = [Math.cos(ang), Math.sin(ang)];
    const p: Pt = [W * (0.2 + r() * 0.6), H * (0.2 + r() * 0.6)];
    // 画面の少し外までのばした、線のはし
    let lo = -Infinity;
    let hi = Infinity;
    for (const [pc, dc, max] of [
      [p[0], d[0], W],
      [p[1], d[1], H],
    ] as const) {
      if (Math.abs(dc) < 1e-9) continue;
      const t1 = (-m - pc) / dc;
      const t2 = (max + m - pc) / dc;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
    }
    let a: Pt = [p[0] + d[0] * lo, p[1] + d[1] * lo];
    let b: Pt = [p[0] + d[0] * hi, p[1] + d[1] * hi];
    if (r() < 0.5) [a, b] = [b, a];
    return { a, b, p, d, t: i / n, w: 1.8 + r() * 1.8 };
  });
}

const areaOf = (pts: Pt[]) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
};

function shard(pts: Pt[], cut: number[]): Shard {
  const A = areaOf(pts);
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const k = x0 * y1 - x1 * y0;
    cx += (x0 + x1) * k;
    cy += (y0 + y1) * k;
  }
  return { pts, cut, cx: cx / (6 * A), cy: cy / (6 * A), area: Math.abs(A) };
}

/** 凸の多角形を、線（点 p を通り、法線 nrm）の + がわだけにする。切ったところの辺には、糸の番号 tag をつける */
function half(s: Shard, p: Pt, nrm: Pt, tag: number): Shard | null {
  const n = s.pts.length;
  const dist = s.pts.map((v) => (v[0] - p[0]) * nrm[0] + (v[1] - p[1]) * nrm[1]);
  const pts: Pt[] = [];
  const cut: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const inI = dist[i] >= 0;
    const inJ = dist[j] >= 0;
    if (inI) {
      pts.push(s.pts[i]);
      cut.push(s.cut[i]);
    }
    if (inI !== inJ) {
      const u = dist[i] / (dist[i] - dist[j]);
      pts.push([s.pts[i][0] + (s.pts[j][0] - s.pts[i][0]) * u, s.pts[i][1] + (s.pts[j][1] - s.pts[i][1]) * u]);
      // 出ていくところ: ここから、次に入ってくるところまでは、切った線。入ってくるところ: ここから先は、もとの辺
      cut.push(inI ? tag : s.cut[i]);
    }
  }
  // 同じ点が2つ続いたら、1つにする
  for (let i = pts.length - 1; i >= 0 && pts.length > 0; i--) {
    const j = (i + 1) % pts.length;
    if (i !== j && Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 1e-6) {
      cut[i] = cut[j];
      pts.splice(j, 1);
      cut.splice(j, 1);
    }
  }
  if (pts.length < 3 || Math.abs(areaOf(pts)) < 1e-3) return null;
  return shard(pts, cut);
}

/** 画面（W×H）を、糸の線で切って、かけらに分ける */
export function cutScreen(W: number, H: number, lines: Slash[]): Shard[] {
  let shards: Shard[] = [
    shard(
      [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ],
      [-1, -1, -1, -1],
    ),
  ];
  lines.forEach((l, k) => {
    const nrm: Pt = [-l.d[1], l.d[0]];
    const neg: Pt = [-nrm[0], -nrm[1]];
    shards = shards.flatMap((s) => [half(s, l.p, nrm, k), half(s, l.p, neg, k)].filter((x): x is Shard => !!x));
  });
  return shards;
}

/** 点が、糸の線のどちらがわか（+1 / -1） */
export const sideOf = (l: Slash, x: number, y: number): number => ((x - l.p[0]) * -l.d[1] + (y - l.p[1]) * l.d[0] >= 0 ? 1 : -1);

/** かけらの飛び方。v = はじめの速さ（px/秒）、g = 重さ、spin = 回る速さ（度/秒）、tx・ty = 手前・奥へのかたむき（度。終わりまでに）、z = 奥へ（px）、delay = 飛びはじめのずれ（ミリ秒） */
export interface Flight {
  vx: number;
  vy: number;
  g: number;
  spin: number;
  tx: number;
  ty: number;
  z: number;
  delay: number;
}

export function flightOf(s: Shard, W: number, H: number, r: () => number): Flight {
  const k = H / 800;
  let dx = s.cx - W / 2;
  let dy = s.cy - H * 0.48;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    const a = r() * Math.PI * 2;
    dx = Math.cos(a);
    dy = Math.sin(a);
  } else {
    dx /= len;
    dy /= len;
  }
  // 大きいかけらは、ゆっくり・あまり回らない。小さいかけらは、速く・よく回る
  const big = Math.sqrt(s.area / (W * H));
  const sp = (300 + r() * 380) * k * (1.25 - big * 0.7);
  return {
    vx: dx * sp + (r() - 0.5) * 140 * k,
    // 上へはねる量は少しだけ（上がって落ちてきて、もとの場所で消えるように見えないように）
    vy: dy * sp * (dy < 0 ? 0.4 : 0.75) - (120 + r() * 200) * k,
    g: 2600 * k,
    spin: (r() < 0.5 ? -1 : 1) * (50 + r() * 190) * (1.25 - big),
    tx: (r() - 0.5) * 80,
    ty: (r() - 0.5) * 80,
    z: -(80 + r() * 260),
    delay: r() * 45,
  };
}

/** t 秒あとの位置（x, y px）と回り方（度） */
export function flightAt(f: Flight, t: number) {
  return { x: f.vx * t, y: f.vy * t + 0.5 * f.g * t * t, rot: f.spin * t };
}
