/**
 * 1章のあとのタイトル回収。
 * 12/21 本人「出しかたダサい。LP と同じ感じの文字が、いろんな方向から降ってきて、星座っぽく並べばいい」:
 *   星の夜空に、「名探偵の育てかた」の1文字ずつが、ばらばらの方向から回りながら降ってきて、少しずつ上下にずれて並ぶ。
 *   着いた文字には星が灯り、星と星を金の線が順につないで、星座になる。最後に「犯人が、探偵を育てる。」（LP と同じ字の色と光）
 * そろうまではクリックしても進まない。そろったらクリックで先へ。放っておいても進む。
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

export const GAME_TITLE = '名探偵の育てかた';

/** せまい画面では「名探偵の／育てかた」で折り返す */
export function TitleText() {
  return (
    <>
      <span className="nobr">名探偵の</span>
      <span className="nobr">育てかた</span>
    </>
  );
}

/** 1文字ずつの、降ってくる方向（角度・距離・回り方・大きさ）と、並んだときの上下のずれ（星座のように少しジグザグ） */
const CHARS = [...GAME_TITLE].map((ch, k) => {
  const r = (n: number) => {
    const x = Math.sin((k + 1) * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const ang = r(1) * Math.PI * 2;
  const dist = 55 + r(2) * 35;
  return {
    ch,
    fx: `${Math.cos(ang) * dist}vmax`,
    fy: `${Math.sin(ang) * dist}vmax`,
    fr: `${(r(3) - 0.5) * 220}deg`,
    fs: (r(4) < 0.5 ? 0.3 + r(5) * 0.3 : 2 + r(5) * 1.2).toFixed(2),
    oy: `${[-0.16, 0.1, -0.05, 0.18, -0.14, 0.06, -0.1, 0.14][k % 8]}em`,
  };
});
/** 時刻（ms） */
const T = { first: 500, step: 150, fly: 1000 };
const LANDED = T.first + T.step * (CHARS.length - 1) + T.fly;
const LINE_STEP = 150;
const ALL_DONE = LANDED + LINE_STEP * (CHARS.length - 1) + 500;
const AUTO_NEXT_MS = ALL_DONE + 4500;

function soundOn(): boolean {
  try {
    return localStorage.getItem('smaho.sound') !== 'off';
  } catch {
    return true;
  }
}

export function TitleDrop({ onDone }: { onDone: () => void }) {
  const [ready, setReady] = useState(false);
  const [dots, setDots] = useState<{ x: number; y: number }[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const chars = useRef<(HTMLSpanElement | null)[]>([]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // 星の場所 = 並び終わったときの、各文字の右上あたり（画面の大きさが変わったら測りなおす）
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current?.getBoundingClientRect();
      if (!b) return;
      setDots(
        chars.current.map((el, k) => {
          const r = el?.getBoundingClientRect();
          if (!r) return { x: 0, y: 0 };
          // 文字は飛んでくる途中でも、並んだ場所（offsetLeft/Top）で測る
          const fsz = parseFloat(getComputedStyle(el!).fontSize);
          const oy = parseFloat(CHARS[k].oy) * fsz;
          return { x: el!.offsetLeft + el!.offsetWidth * 0.78, y: el!.offsetTop + oy + fsz * 0.12 };
        }),
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const timers = [
      setTimeout(() => {
        if (!soundOn()) return;
        const a = new Audio('../sfx/impact.mp3');
        a.volume = 0.4;
        a.play().catch(() => {});
      }, LANDED - 80),
      setTimeout(() => setReady(true), ALL_DONE),
      setTimeout(() => doneRef.current(), AUTO_NEXT_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="td" onClick={() => ready && onDone()} role="dialog" aria-label={GAME_TITLE}>
      <div className="td-sky" aria-hidden="true" />
      <div className="td-stage">
        <div className="td-kick" style={{ ['--at' as string]: `${ALL_DONE - 300}ms` } as CSSProperties}>
          犯人が、探偵を育てる。
        </div>
        <div className="td-line" ref={box}>
          <svg className="td-con" aria-hidden="true">
            {dots.slice(1).map((d, k) => (
              <line key={k} x1={dots[k].x} y1={dots[k].y} x2={d.x} y2={d.y} pathLength={1} style={{ ['--at' as string]: `${LANDED + LINE_STEP * k}ms` } as CSSProperties} />
            ))}
          </svg>
          {CHARS.map((c, k) => (
            <span
              key={k}
              ref={(el) => {
                chars.current[k] = el;
              }}
              className="td-ch"
              style={{ ['--fx' as string]: c.fx, ['--fy' as string]: c.fy, ['--fr' as string]: c.fr, ['--fs' as string]: c.fs, ['--oy' as string]: c.oy, ['--at' as string]: `${T.first + T.step * k}ms` } as CSSProperties}
            >
              {c.ch}
            </span>
          ))}
          {dots.map((d, k) => (
            <i key={k} className="td-star" style={{ left: d.x, top: d.y, ['--at' as string]: `${T.first + T.step * k + T.fly - 120}ms` } as CSSProperties} />
          ))}
        </div>
        <div className={`td-hint${ready ? ' on' : ''}`}>クリックで次へ</div>
      </div>
    </div>
  );
}
