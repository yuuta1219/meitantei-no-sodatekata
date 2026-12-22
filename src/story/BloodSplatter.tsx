/**
 * 「ゴッ」のあとの黒い画面に、赤い血しぶきがパッとつき、そこから下へたれていく（12/22 本人「ゴッのあと画面まっ暗でいいので、
 * 赤い血しぶきがついていて、その血しぶきが下に流れる感じにしたい」）。台本のページに `演出:blood` と書くと出る（Kamishibai.tsx）。
 *
 * 作り方: 丸（しぶきの芯・飛びちった粒）と、たれる筋（四角＋先の丸いしずく）を描いて、SVG のフィルターで
 *   ぼかす → 濃さをくっきり戻す（どろっとつながる）→ ぬれたような光を足す。
 * 形は、種（seed）から決める（ページを開くたびに同じ形）。動きは styles.css の .ks-blood-*
 */
import { useMemo, type CSSProperties } from 'react';

const W = 1600;
const H = 1000;

const rng = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

interface Dot {
  x: number;
  y: number;
  r: number;
}
interface Streak {
  x: number;
  y: number;
  rx: number;
  ry: number;
  a: number;
}
interface Drip {
  x: number;
  y: number;
  w: number;
  len: number;
  dur: number;
  delay: number;
}
interface Splat {
  cx: number;
  cy: number;
  core: Dot[];
  drops: Dot[];
  streaks: Streak[];
}

/** しぶき1つ（芯の大きさ size、飛びちる広さ spread） */
function splat(r: () => number, cx: number, cy: number, size: number, spread: number, nDrops: number): Splat {
  const core: Dot[] = Array.from({ length: 12 }, () => {
    const a = r() * Math.PI * 2;
    const d = r() * size * 0.7;
    return { x: cx + Math.cos(a) * d * 1.2, y: cy + Math.sin(a) * d * 0.8, r: size * (0.35 + r() * 0.5) };
  });
  const drops: Dot[] = Array.from({ length: nDrops }, () => {
    const a = r() * Math.PI * 2;
    const d = size * 1.1 + Math.pow(r(), 1.6) * spread;
    return { x: cx + Math.cos(a) * d * 1.25, y: cy + Math.sin(a) * d * 0.85, r: 1.5 + Math.pow(r(), 2.2) * size * 0.22 };
  });
  // 外へ向かって細長く飛んだ跡
  const streaks: Streak[] = Array.from({ length: Math.round(nDrops / 3) }, () => {
    const a = r() * Math.PI * 2;
    const d = size * 1.2 + r() * spread * 0.6;
    return { x: cx + Math.cos(a) * d * 1.2, y: cy + Math.sin(a) * d * 0.85, rx: 8 + r() * size * 0.45, ry: 2.5 + r() * 4, a: (a * 180) / Math.PI };
  });
  return { cx, cy, core, drops, streaks };
}

function build(seed: number) {
  const r = rng(seed);
  // 文字の箱（画面の下3分の1）にかからないよう、しぶきは上のほうに。いちばん大きいのを、まん中より少し左
  const splats = [splat(r, 720, 330, 78, 360, 70), splat(r, 1030, 240, 42, 220, 36), splat(r, 470, 210, 24, 150, 20)];
  const drips: Drip[] = [];
  const addDrips = (s: Splat, n: number, width: number, maxLen: number) => {
    for (let i = 0; i < n; i++) {
      const x = s.cx + (i / (n - 1 || 1) - 0.5) * width + (r() - 0.5) * 18;
      drips.push({ x, y: s.cy + 10 + r() * 20, w: 7 + r() * 9, len: maxLen * (0.45 + r() * 0.55), dur: 3.2 + r() * 3.6, delay: 0.25 + r() * 1.4 });
    }
  };
  addDrips(splats[0], 6, 150, 560);
  addDrips(splats[1], 3, 70, 380);
  addDrips(splats[2], 2, 30, 260);
  // 大きめの粒からも、少しだけたれる
  for (const d of splats[0].drops.filter((x) => x.r > 9).slice(0, 4)) drips.push({ x: d.x, y: d.y, w: Math.max(4, d.r * 0.9), len: 60 + r() * 140, dur: 3 + r() * 3, delay: 0.6 + r() * 1.5 });
  return { splats, drips };
}

export function BloodSplatter({ seed = 20 }: { seed?: number }) {
  const { splats, drips } = useMemo(() => build(seed), [seed]);
  return (
    <svg className="ks-blood" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <filter id="ks-blood-goo" x="-5%" y="-5%" width="110%" height="120%" colorInterpolationFilters="sRGB">
          {/* ぼかして、濃さをくっきり戻す → 丸と筋が、どろっと1つにつながる */}
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="goo" />
          {/* ぬれたような光 */}
          <feGaussianBlur in="goo" stdDeviation="4" result="soft" />
          <feSpecularLighting in="soft" surfaceScale="5" specularConstant="0.55" specularExponent="22" lightingColor="#ff9a9a" result="spec">
            <fePointLight x="300" y="-400" z="700" />
          </feSpecularLighting>
          <feComposite in="spec" in2="goo" operator="in" result="shine" />
          <feComposite in="goo" in2="shine" operator="arithmetic" k1="0" k2="1" k3="0.7" k4="0" />
        </filter>
      </defs>
      <g filter="url(#ks-blood-goo)" fill="#7c0a14">
        {splats.map((s, i) => (
          <g key={i} className="ks-blood-splat" style={{ transformOrigin: `${s.cx}px ${s.cy}px`, animationDelay: `${i * 40}ms` } as CSSProperties}>
            {s.core.map((d, j) => (
              <circle key={`c${j}`} cx={d.x} cy={d.y} r={d.r} />
            ))}
            {s.drops.map((d, j) => (
              <circle key={`d${j}`} cx={d.x} cy={d.y} r={d.r} />
            ))}
            {s.streaks.map((t, j) => (
              <ellipse key={`s${j}`} cx={t.x} cy={t.y} rx={t.rx} ry={t.ry} transform={`rotate(${t.a} ${t.x} ${t.y})`} />
            ))}
          </g>
        ))}
        {drips.map((d, i) => {
          const st = { '--len': `${d.len}px`, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s` } as CSSProperties;
          return (
            <g key={`r${i}`}>
              <rect className="ks-blood-drip" x={d.x - d.w / 2} y={d.y} width={d.w} height={d.len} rx={d.w / 2} style={st} />
              <circle className="ks-blood-bead" cx={d.x} cy={d.y} r={d.w * 0.78} style={st} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
