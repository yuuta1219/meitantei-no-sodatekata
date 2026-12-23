/**
 * 風になびく髪（Live2D 風）。12/21 本人「後ろ髪が動かないのは違和感。前の赤い糸のセッションの動画では動いていた。細かい髪は嫌だけど、あんな感じで」
 * エンディングMV（kyozai-video/lessons/meitantei-ed の lib.js の wind・bend・GUST）をそのまま移した:
 *   髪を部品に分けた絵（うしろ髪7つ・前髪4つ・耳の前の毛・顔のむこう側の毛・頭をおおう地の毛・顔）を、部品ごとの網の目にして、
 *   根もと（頭のてっぺん）を中心に、先へ行くほど大きく曲げる。曲がり方は、風の強さ（GUST）と、部品ごとのずれ（ph）で決まる。
 *   細い毛を1本ずつ描く部分（wisps）は、本人の「細かい髪は嫌」で入れていない。
 * いまは cgParts.ts の部品の `bend` から呼ぶ（CgPicture.tsx）。box = 部品の絵の範囲、root = 根もと、parts = 部品ごとの d0〜d1（曲がり始めから毛先まで）・amp・ph。
 * 部品の絵は public/story/<絵>.<部品>.webp。座標は一枚絵（1536×1024）のまま。
 * （12/23 の描きなおしまでは、真エンドの髪を11の部品に分けた src/story/hair/true-end.json を使っていた）
 */
import { useEffect, useRef } from 'react';

export interface HairDef {
  box: [number, number, number, number];
  root: [number, number];
  parts: { n: string; d0: number; d1: number; amp: number; ph: number }[];
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** 風の強さ（ゆっくり強くなったり弱くなったりする） */
const GUST = (T: number) => 0.5 + 0.26 * Math.sin(T * 0.83) + 0.16 * Math.sin(T * 1.37 + 1.1) + 0.12 * Math.sin(T * 2.21 + 2.3);
/** 曲がる角度（ラジアン）。w = 根もと0〜毛先1 */
const bend = (T: number, w: number, amp: number, ph: number) =>
  -amp * Math.pow(w, 1.35) * (0.17 * GUST(T - w * 0.35 - ph * 0.06) - 0.035 + 0.055 * Math.sin(T * 2.5 - w * 2.6 + ph) + 0.028 * Math.sin(T * 4.9 - w * 4.6 + ph * 2.3));

/** still = 動かさない（/cg/ の「止める」と、動きを減らす設定のとき） */
export function HairWind({ dir, def, still = false }: { dir: string; def: HairDef; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // def は呼ぶたびに作りなおされることがあるので、中身で見る（同じなら、作りなおさない）
  const key = JSON.stringify(def);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!g) return;
    const sh = (t: number, s: string) => {
      const o = g.createShader(t)!;
      g.shaderSource(o, s);
      g.compileShader(o);
      return o;
    };
    const pr = g.createProgram()!;
    g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 u;varying vec2 v;void main(){v=u;gl_Position=vec4(p.x/768.-1.,1.-p.y/512.,0.,1.);}'));
    g.attachShader(pr, sh(g.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}'));
    g.linkProgram(pr);
    g.useProgram(pr);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const [x0, y0, x1, y1] = def.box;
    const NX = 72;
    const NY = 58;
    const V = new Float32Array((NX + 1) * (NY + 1) * 4);
    const I: number[] = [];
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const a = j * (NX + 1) + i;
        const b = a + NX + 1;
        I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const vb = g.createBuffer();
    const ib = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, vb);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW);
    (['p', 'u'] as const).forEach((n, i) => {
      const l = g.getAttribLocation(pr, n);
      g.enableVertexAttribArray(l);
      g.vertexAttribPointer(l, 2, g.FLOAT, false, 16, i * 8);
    });
    g.viewport(0, 0, c.width, c.height);

    // 部品の絵を読みこむ
    const tex: WebGLTexture[] = [];
    let loaded = 0;
    const imgs = def.parts.map((P, n) => {
      const im = new Image();
      im.onload = () => {
        const t = g.createTexture()!;
        g.bindTexture(g.TEXTURE_2D, t);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im);
        for (const [k, v] of [
          [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
          [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
          [g.TEXTURE_MIN_FILTER, g.LINEAR],
          [g.TEXTURE_MAG_FILTER, g.LINEAR],
        ])
          g.texParameteri(g.TEXTURE_2D, k, v);
        tex[n] = t;
        loaded++;
        if (still) draw(3);
      };
      im.src = `${dir}${P.n}.webp`;
      return im;
    });

    const draw = (T: number) => {
      if (loaded < def.parts.length) return;
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      def.parts.forEach((P, n) => {
        let k = 0;
        for (let j = 0; j <= NY; j++)
          for (let i = 0; i <= NX; i++) {
            const a = i / NX;
            const b = j / NY;
            const X = lerp(x0, x1, a) - def.root[0];
            const Y = lerp(y0, y1, b) - def.root[1];
            const w = clamp((Math.hypot(X, Y) - P.d0) / (P.d1 - P.d0), 0, 1.25);
            const q = P.amp && w ? bend(T, w, P.amp, P.ph) : 0;
            const C = Math.cos(q);
            const S = Math.sin(q);
            V[k++] = def.root[0] + X * C - Y * S;
            V[k++] = def.root[1] + X * S + Y * C;
            V[k++] = a;
            V[k++] = b;
          }
        g.bindTexture(g.TEXTURE_2D, tex[n]);
        g.bufferData(g.ARRAY_BUFFER, V, g.DYNAMIC_DRAW);
        g.drawElements(g.TRIANGLES, I.length, g.UNSIGNED_SHORT, 0);
      });
    };

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const t0 = performance.now();
    const loop = () => {
      draw((performance.now() - t0) / 1000 + 3);
      raf = requestAnimationFrame(loop);
    };
    if (!still && !reduce) raf = requestAnimationFrame(loop);
    else draw(3);
    return () => {
      cancelAnimationFrame(raf);
      imgs.forEach((im) => (im.onload = null));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, key, still]);
  return <canvas ref={ref} className="ks-l ks-hairwind" width={1536} height={1024} />;
}
