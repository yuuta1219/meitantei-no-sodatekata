/**
 * 「ゴッ」のあとの黒い画面に、血しぶきがパッとつき、筋が下へたれていく（12/22 本人。台本のページに `演出:blood`）。
 * 前は図形で描いていたが「安っぽすぎ。Codex で絵にして動かしたほうが」（本人）で、絵を動かす形にした。
 *
 * 絵: public/story/fx/blood.jpg（まっ黒の背景に血しぶき。しぶきのかたまりは上 45% まで、その下はまっすぐたれる筋だけ。
 *     もとは art/opening/blood-splash.png、頼み方は art/opening/PROMPT.md の 4番）
 * 動き: 絵を、筋ごとの縦の帯に分けて（scripts/blood-strips.py → bloodStrips.json。切れ目は筋のない黒いすきま）、
 *     帯ごとに「上から下へ見えていく」マスクを、ちがう速さ・ちがう遅れで動かす。帯ごとに、しぶきのかたまりの下のはし（筋がたれはじめる高さ）までは、
 *     はじめから見えていて、パッと広がる。
 * SVG の viewBox を絵の大きさにして slice にしているので、紙芝居の一枚絵と同じ切りとり方になる（帯と絵がずれない）
 */
import { useMemo, type CSSProperties } from 'react';
import data from './bloodStrips.json';

/** 帯どうしを重ねる幅（絵の px） */
const OVERLAP = 3;

const rng = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function BloodSplash({ src, seed = 11 }: { src: string; seed?: number }) {
  const { w, h } = data;
  const strips = data.strips as [number, number, number][];
  const timing = useMemo(() => {
    const r = rng(seed);
    // 筋ごとに、たれ始め 0.3〜1.6秒・たれきるまで 3.5〜8秒（ゆっくり）
    return strips.map(() => ({ dur: 3.5 + r() * 4.5, delay: 0.3 + r() * 1.3 }));
  }, [seed, strips]);
  return (
    <svg className="ks-blood" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        {/* マスクの帯: 上半分が白（見える）、下半分が黒（見えない）。境目は少しぼかす */}
        <linearGradient id="ks-blood-flow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.47" stopColor="#fff" />
          <stop offset="0.5" stopColor="#000" />
        </linearGradient>
        {strips.map(([x0, x1, start], i) => (
          // 帯どうしを少し重ねる（ぴったりだと、切れ目に細い縦の線が出る。絵は不透明なので、重なっても色は変わらない）
          <mask key={i} id={`ks-blood-m${i}`} maskUnits="userSpaceOnUse" x={x0 - OVERLAP} y={0} width={x1 - x0 + OVERLAP * 2} height={h}>
            <rect
              className="ks-blood-flow"
              x={x0 - OVERLAP}
              y={-h}
              width={x1 - x0 + OVERLAP * 2}
              height={h * 2}
              fill="url(#ks-blood-flow)"
              style={{ '--from': `${start}px`, '--to': `${h + 40}px`, animationDuration: `${timing[i].dur}s`, animationDelay: `${timing[i].delay}s` } as CSSProperties}
            />
          </mask>
        ))}
      </defs>
      <g className="ks-blood-splat">
        {strips.map(([x0], i) => (
          <image key={i} href={src} x={0} y={0} width={w} height={h} mask={`url(#ks-blood-m${i})`} data-x={x0} />
        ))}
      </g>
    </svg>
  );
}
