/**
 * 回想（妹の回想）に入る・出るときの、赤い糸の演出（12/22 本人「赤い糸の回想シーンの演出ね。画面切り替えのあれ、討論シーンみたいにバッラバラに切り刻まれる感じでお願いしたいわ」）。
 * - cover : 赤い糸が、画面の外から外へ、シュッ、シュッと何本も走って、画面を切る。切られたところは、少しずれる（画面が小さくゆれる）
 * - reveal: 白く光って、切られた画面がかけらになって、回りながら外へはじけて落ちる（討論で、セリフが1文字ずつ砕け散るのと同じ）。うしろに新しい場面
 * かけらは、切る前の画面（.tx より前にある、絵・台座・会話の箱）をそのまま写したもの（DOM を写して、clip-path で切りぬく）。
 * 写すのは cover のはじめ。写したものの動き（ゆっくり寄る・耳ぴこぴこ など）は、もとと同じ時刻にそろえる。
 * 糸の描き方は討論の RedThreads と同じ（1本を2回描く: 太く薄いにじみ → 細く濃い芯。色は rgb(194,48,74)）。
 * 形（どこを切るか・かけらの飛び方）は shatter.ts
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { cutScreen, flightAt, flightOf, rng, sideOf, slashes, type Flight, type Shard, type Slash } from './shatter';
import { REVEAL_MS } from '../story/transitions';

const RED = '194,48,74';
const HOT = '255,238,226';
const NS = 'http://www.w3.org/2000/svg';
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const PR = (T: number, a: number, b: number) => clamp((T - a) / (b - a));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const eo = (p: number) => 1 - Math.pow(1 - p, 4);

/** 糸を走らせる時間（隠すあいだの 0〜1）。1本目は 0.04 から、最後の1本は 0.87 で走りきる */
const slashAt = (l: Slash) => 0.04 + l.t * 0.72;
const SLASH_LEN = 0.17;
/** 切られたところが、線にそって、ずれる量（px。高さ 800 のとき） */
const SLIDE = 5;

interface Piece {
  el: HTMLDivElement;
  edge: SVGSVGElement;
  s: Shard;
  f: Flight;
  ox: number;
  oy: number;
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
interface Built {
  id: number;
  W: number;
  H: number;
  lines: Slash[];
  pieces: Piece[];
  box: HTMLDivElement;
}

/** 糸（RedThreads と同じ描き方）。p = どこまで伸びたか、sag = 線と直角に、まん中をしならせる量 */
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

/** 光の点（糸の先・切れたところ） */
function glow(x: CanvasRenderingContext2D, px: number, py: number, r: number, a: number) {
  if (a <= 0.004) return;
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgba(${HOT},${a})`);
  g.addColorStop(0.25, `rgba(255,170,180,${0.5 * a})`);
  g.addColorStop(1, `rgba(${RED},0)`);
  x.fillStyle = g;
  x.fillRect(px - r, py - r, r * 2, r * 2);
}

/** 写す前の画面の、要素ごとの動き（CSS のアニメーション）。かけらごとに何度も調べないように、先に1回だけ */
function animsOf(src: Element[]) {
  return src.map((e) => [e, ...e.querySelectorAll('*')].map((o) => ({ o, anims: o instanceof HTMLCanvasElement ? [] : (o.getAnimations?.() ?? []) })));
}

/** 写した画面の動きを、もとと同じ時刻にそろえる（はじめから動きなおすと、ゆっくり寄る絵の大きさや、ふわっと出る絵の濃さがずれる）。canvas は中身を写す */
function syncCopy(orig: ReturnType<typeof animsOf>[number], copy: Element) {
  const b = [copy, ...copy.querySelectorAll('*')];
  if (orig.length !== b.length) return;
  orig.forEach(({ o, anims }, i) => {
    const c = b[i];
    if (o instanceof HTMLCanvasElement && c instanceof HTMLCanvasElement) {
      try {
        c.width = o.width;
        c.height = o.height;
        c.getContext('2d')?.drawImage(o, 0, 0);
      } catch {
        // 写せない canvas は、空のまま
      }
      return;
    }
    for (const ca of c.getAnimations?.() ?? []) {
      const name = (ca as CSSAnimation).animationName;
      const m = anims.find((x) => (x as CSSAnimation).animationName === name);
      if (m && m.currentTime !== null) ca.currentTime = m.currentTime;
      else if (!m) {
        // もとでは、もう終わっている動き（ふわっと出る など）は、写したほうも終わらせる
        try {
          ca.finish();
        } catch {
          // くり返しつづける動きは終わらせられない（もとにもあるはずなので、ここには来ない）
        }
      }
    }
  });
}

/** 切る前の画面を写して、かけらを作る */
function build(box: HTMLDivElement, id: number): Built | null {
  const tx = box.closest('.tx') as HTMLElement | null;
  const root = tx?.parentElement;
  if (!tx || !root) return null;
  const W = tx.clientWidth;
  const H = tx.clientHeight;
  if (W < 10 || H < 10) return null;
  const lines = slashes(id * 7919 + 101, W, H);
  const shards = cutScreen(W, H, lines);
  const r = rng(id * 104729 + 7);
  const kids = [...root.children];
  const src = kids.slice(0, kids.indexOf(tx)).filter((e) => !e.classList.contains('tx'));
  const blur = root.querySelector('.gf-blur');
  const k = H / 800;
  box.replaceChildren();
  box.className = 'tx-shards';
  box.inert = true;
  const back = document.createElement('div');
  back.className = 'tx-shards-back';
  box.append(back);
  const pieces: Piece[] = shards.map((s) => {
    const el = document.createElement('div');
    el.className = 'tx-shard';
    el.style.clipPath = `polygon(${s.pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    el.style.transformOrigin = `${s.cx.toFixed(1)}px ${s.cy.toFixed(1)}px`;
    const copy = root.cloneNode(false) as HTMLElement;
    copy.removeAttribute('role');
    copy.removeAttribute('aria-label');
    copy.classList.add('tx-shard-root');
    for (const e of src) copy.append(e.cloneNode(true));
    // 切られたふち（赤い糸のあと）
    const edge = document.createElementNS(NS, 'svg');
    edge.setAttribute('class', 'tx-shard-edge');
    edge.setAttribute('viewBox', `0 0 ${W} ${H}`);
    edge.setAttribute('preserveAspectRatio', 'none');
    s.pts.forEach((p, i) => {
      const li = s.cut[i];
      if (li < 0) return;
      const q = s.pts[(i + 1) % s.pts.length];
      const w = lines[li].w * k;
      for (const [sw, col] of [
        [w * 6, `rgba(${RED},0.28)`],
        [w * 2.2, `rgba(${RED},0.95)`],
        [w * 0.7, `rgba(${HOT},0.9)`],
      ] as const) {
        const ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', `${p[0]}`);
        ln.setAttribute('y1', `${p[1]}`);
        ln.setAttribute('x2', `${q[0]}`);
        ln.setAttribute('y2', `${q[1]}`);
        ln.setAttribute('stroke', col);
        ln.setAttribute('stroke-width', `${sw}`);
        ln.setAttribute('stroke-linecap', 'round');
        edge.append(ln);
      }
    });
    el.append(copy, edge);
    box.append(el);
    return { el, edge, s, f: flightOf(s, W, H, r), ox: 0, oy: 0 };
  });
  if (blur) {
    const b = blur.cloneNode(false) as HTMLElement;
    b.classList.add('tx-shards-blur');
    box.append(b);
  }
  // 動きの時刻をそろえる（かけらを DOM に入れてから。形がもとと同じうちに）
  const orig = animsOf(src);
  for (const p of pieces) {
    const copies = [...p.el.firstElementChild!.children];
    orig.forEach((o, i) => copies[i] && syncCopy(o, copies[i]));
    // 画面のはしのぼかしは、かけらごとではなく、上に1枚だけ（重いので）
    p.el.querySelectorAll('.gf-blur, video, audio').forEach((e) => e.remove());
  }
  // 写した絵が出せるようになってから見せる（出せるまでは、うしろの本物がそのまま見えている）
  const imgs = [...box.querySelectorAll('img')];
  const show = () => box.classList.add('on');
  Promise.all(imgs.map((i) => i.decode().catch(() => undefined))).then(show);
  window.setTimeout(show, 220);
  return { id, W, H, lines, pieces, box };
}

export function ThreadShatter({ phase, id, coverMs, revealMs }: { phase: 'cover' | 'reveal'; id: number; coverMs: number; revealMs: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const built = useRef<Built | null>(null);

  // 隠しはじめ: 切る前の画面を写す（ページが切りかわる前に）
  useLayoutEffect(() => {
    if (phase !== 'cover' || built.current?.id === id) return;
    built.current = build(boxRef.current!, id);
  }, [phase, id]);

  useEffect(() => {
    const c = cvs.current!;
    const x = c.getContext('2d')!;
    const W = c.clientWidth || window.innerWidth;
    const H = c.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = H / 800;
    const b = built.current?.id === id ? built.current : null;
    const lines = b?.lines ?? slashes(id * 7919 + 101, W, H);
    const t0 = performance.now();
    const dur = phase === 'cover' ? coverMs : revealMs;
    let raf = 0;

    // 糸の切れはし（ほどけるときに、切ったところから飛びちる）
    const r = rng(id * 31 + 5);
    const scraps: Scrap[] =
      phase === 'reveal'
        ? Array.from({ length: 54 }, (_, i) => {
            const l = lines[i % lines.length];
            const u = 0.08 + r() * 0.84;
            const side = r() < 0.5 ? -1 : 1;
            const sp = (140 + r() * 420) * k;
            return {
              x: lerp(l.a[0], l.b[0], u),
              y: lerp(l.a[1], l.b[1], u),
              vx: -l.d[1] * side * sp + (r() - 0.5) * 120 * k,
              vy: l.d[0] * side * sp - (120 + r() * 260) * k,
              ang: r() * Math.PI * 2,
              spin: (r() - 0.5) * 18,
              len: (8 + r() * 26) * k,
              w: (1.2 + r() * 1.6) * k,
              bend: (r() - 0.5) * 14 * k,
            };
          })
        : [];

    // 飛ぶ速さ・重さは、ふつうの長さ（REVEAL_MS）で決める。開発用に演出をゆっくりにしたとき（__txSlow）は、時間だけのばす
    const ratio = revealMs / REVEAL_MS.thread;
    if (phase === 'reveal' && b) {
      // かけらが、はじけて落ちる（WAAPI。重さは flightAt。ずれていたところから飛ぶ）
      b.box.classList.add('on', 'open');
      for (const p of b.pieces) {
        const D = Math.max(200, REVEAL_MS.thread * 0.94 - p.f.delay);
        const frames: Keyframe[] = [];
        const N = 12;
        for (let i = 0; i <= N; i++) {
          const f = i / N;
          const at = flightAt(p.f, (f * D) / 1000);
          frames.push({
            offset: f,
            transform: `translate3d(${(p.ox + at.x).toFixed(1)}px,${(p.oy + at.y).toFixed(1)}px,${(p.f.z * f).toFixed(1)}px) rotateX(${(p.f.tx * f).toFixed(1)}deg) rotateY(${(p.f.ty * f).toFixed(1)}deg) rotate(${at.rot.toFixed(1)}deg)`,
            opacity: f < 0.45 ? 1 : Math.max(0, 1 - Math.pow((f - 0.45) / 0.55, 1.4)),
          });
        }
        p.el.animate(frames, { duration: D * ratio, delay: p.f.delay * ratio, easing: 'linear', fill: 'both' });
        p.edge.animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: revealMs * 0.7, easing: 'ease-in', fill: 'both' });
      }
    }

    const frame = () => {
      const now = performance.now();
      const T = clamp((now - t0) / dur);
      x.clearRect(0, 0, W, H);
      if (phase === 'cover') {
        // うしろを少し暗く（明るい絵の上でも、赤い糸が見えるように）
        x.fillStyle = `rgba(14,3,8,${0.28 * eo(T)})`;
        x.fillRect(0, 0, W, H);
        let sx = 0;
        let sy = 0;
        for (const l of lines) {
          const s0 = slashAt(l);
          const p = eo(PR(T, s0, s0 + SLASH_LEN));
          if (p <= 0) continue;
          const w = l.w * k;
          // 飛んでいるあいだは、むちのように少ししなって、走りきるとピンと張る
          const bend = (1 - p) * 70 * k * (Math.round(l.t * lines.length) % 2 ? -1 : 1);
          thread(x, l.a[0], l.a[1], l.b[0], l.b[1], p, w, 1, RED, bend);
          // 走ったあとは、少しのあいだ白く熱い
          const hot = 1 - PR(T, s0 + SLASH_LEN * 0.6, s0 + SLASH_LEN + 0.22);
          if (hot > 0) thread(x, l.a[0], l.a[1], l.b[0], l.b[1], p, w * 0.45, hot, HOT, bend);
          if (p < 1) glow(x, lerp(l.a[0], l.b[0], p), lerp(l.a[1], l.b[1], p), 26 * k, 1);
          // 走りきった瞬間に、画面がゆれる（線と直角の向き）
          const q = PR(T, s0 + SLASH_LEN * 0.8, s0 + SLASH_LEN * 0.8 + 0.16);
          if (q > 0 && q < 1) {
            const amp = 7 * k * Math.pow(1 - q, 2) * Math.cos(q * Math.PI * 3);
            sx += -l.d[1] * amp;
            sy += l.d[0] * amp;
          }
        }
        if (wrap.current) wrap.current.style.transform = sx || sy ? `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)` : '';
        // 切られたところが、線にそって、ずれる
        if (b) {
          for (const pc of b.pieces) {
            let ox = 0;
            let oy = 0;
            for (const l of lines) {
              const q = eo(PR(T, slashAt(l) + SLASH_LEN * 0.7, slashAt(l) + SLASH_LEN + 0.12));
              if (q <= 0) continue;
              const side = sideOf(l, pc.s.cx, pc.s.cy);
              ox += l.d[0] * side * SLIDE * k * q;
              oy += l.d[1] * side * SLIDE * k * q;
            }
            pc.ox = ox;
            pc.oy = oy;
            pc.el.style.transform = `translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px)`;
          }
        }
      } else {
        if (wrap.current) wrap.current.style.transform = '';
        x.fillStyle = `rgba(14,3,8,${0.28 * (1 - eo(PR(T, 0, 0.35)))})`;
        x.fillRect(0, 0, W, H);
        // ほどける瞬間の光（糸のあとが白く光って、ぱっと広がる）
        const f = 1 - PR(T, 0, 0.16);
        for (const l of lines) {
          if (f > 0) {
            thread(x, l.a[0], l.a[1], l.b[0], l.b[1], 1, l.w * k * (1 + 2.5 * (1 - f)), f, HOT);
            thread(x, l.a[0], l.a[1], l.b[0], l.b[1], 1, l.w * k * 3, f * 0.6);
          }
        }
        const fl = Math.pow(1 - PR(T, 0, 0.24), 2);
        if (fl > 0) {
          const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.6);
          g.addColorStop(0, `rgba(255,240,226,${0.34 * fl})`);
          g.addColorStop(1, `rgba(255,240,226,0)`);
          x.fillStyle = g;
          x.fillRect(0, 0, W, H);
        }
        // 糸の切れはし
        const ts = (T * REVEAL_MS.thread) / 1000;
        const fade = 1 - PR(T, 0.35, 0.9);
        for (const s of scraps) {
          const px = s.x + s.vx * ts;
          const py = s.y + s.vy * ts + 0.5 * 2400 * k * ts * ts;
          const a = s.ang + s.spin * ts;
          const dx = (Math.cos(a) * s.len) / 2;
          const dy = (Math.sin(a) * s.len) / 2;
          thread(x, px - dx, py - dy, px + dx, py + dy, 1, s.w, fade, RED, s.bend);
        }
      }
      if (T < 1) raf = requestAnimationFrame(frame);
    };
    frame();
    // かけらの動きは、終わりの形で止めたまま（この層ごと消える）
    return () => cancelAnimationFrame(raf);
  }, [phase, id, coverMs, revealMs]);

  return (
    <div ref={wrap} className="tx-slash-wrap">
      <div ref={boxRef} className="tx-shards" />
      <canvas ref={cvs} className="tx-slash" />
    </div>
  );
}
