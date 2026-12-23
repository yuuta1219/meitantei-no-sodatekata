/**
 * 紙芝居の絵の出し方の見くらべ（開発サーバーの /layout/。本番には出ない）。
 * 12/23 本人「画像はどの画面サイズでもちゃんと見えるようにしたい。どうするべきか話そう」「それぞれテスト画面を、やにかわの画像で作って欲しい」
 * 案（いま・A〜D）と画面サイズを選ぶと、その大きさの画面（/layout/screen.html?mode=…）を縮めてならべる。「この大きさで開く」で、ふつうのウインドウでも見られる
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './layout.css';

const MODES = [
  { id: 'now', name: 'いま', note: '画面いっぱいに出す（cover）。ゆっくり1.12倍まで寄る。文字の箱は下に重なる' },
  { id: 'a', name: 'A', note: '絵・文字の箱・ボタンをまとめて 3:2 の画面にして、ウインドウに合わせて拡大・縮小。あまりは、ぼかした絵。寄るのは1.03倍まで' },
  { id: 'b', name: 'B', note: '絵だけ全部見せる（contain）。文字の箱とボタンは、いまのまま。あまりは、ぼかした絵' },
  { id: 'c', name: 'C', note: 'いまのまま（cover）で、絵の下のほう（皿）に寄せる' },
  { id: 'd', name: 'D', note: '文字の箱を絵に重ねない。絵は、箱の上のすきまに全部見せる' },
  { id: 'e', name: 'E（黒）', note: '絵の下のはしを、文字の箱のまん中に合わせる（箱がかくすのは上半分だけ）。絵のはしを暗くして、まわりの黒となじませる' },
  { id: 'e2', name: 'E（ぼかし）', note: 'E と同じ。まわりは、黒のかわりに、ぼかした絵' },
] as const;
const SIZES = [
  { w: 1920, h: 1080, name: '1920×1080（16:9 よくあるモニター）' },
  { w: 1366, h: 768, name: '1366×768（16:9 小さめのノート）' },
  { w: 1280, h: 800, name: '1280×800（16:10）' },
  { w: 1440, h: 900, name: '1440×900（MacBook 16:10）' },
  { w: 1024, h: 768, name: '1024×768（4:3）' },
  { w: 2560, h: 1080, name: '2560×1080（21:9 横長）' },
];
/** 1つの画面を、この横はばに縮めて見せる */
const CELL = 620;

function Screen({ mode, w, h }: { mode: string; w: number; h: number }) {
  const s = CELL / Math.max(w, h * 1.6);
  const src = `screen.html?mode=${mode}`;
  return (
    <figure className="lt-cell">
      <div className="lt-box" style={{ width: w * s, height: h * s }}>
        <iframe title={`${mode} ${w}×${h}`} src={src} width={w} height={h} style={{ transform: `scale(${s})` }} />
      </div>
      <figcaption>
        <b>{MODES.find((m) => m.id === mode)?.name}</b> {w}×{h}
        <a href={src} target="_blank" rel="noreferrer">
          別のタブで開く
        </a>
      </figcaption>
    </figure>
  );
}

function App() {
  const [mode, setMode] = useState<string>('all');
  const [size, setSize] = useState<string>('1920x1080');
  const modes = mode === 'all' ? MODES.map((m) => m.id) : [mode];
  const sizes = size === 'all' ? SIZES : SIZES.filter((x) => `${x.w}x${x.h}` === size);
  return (
    <div className="lt">
      <header className="lt-top">
        <h1>絵の出し方の見くらべ（やにかわの夕食）</h1>
        <p className="lt-help">
          絵の下のほう（82〜92%）に、フォークと皿がある。どの画面サイズでも、それが見えるか・文字の箱にかくれないかを見くらべる。「別のタブで開く」なら、ウインドウの大きさを自由に変えて見られる。
        </p>
        <div className="lt-row">
          <span>案</span>
          <button className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>
            ぜんぶ
          </button>
          {MODES.map((m) => (
            <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>
              {m.name}
            </button>
          ))}
        </div>
        <div className="lt-row">
          <span>画面</span>
          <button className={size === 'all' ? 'on' : ''} onClick={() => setSize('all')}>
            ぜんぶ
          </button>
          {SIZES.map((x) => (
            <button key={x.name} className={size === `${x.w}x${x.h}` ? 'on' : ''} onClick={() => setSize(`${x.w}x${x.h}`)}>
              {x.name}
            </button>
          ))}
        </div>
        <ul className="lt-notes">
          {MODES.map((m) => (
            <li key={m.id}>
              <b>{m.name}</b> {m.note}
            </li>
          ))}
        </ul>
      </header>
      <main className="lt-grid">
        {modes.flatMap((m) => sizes.map((x) => <Screen key={`${m}-${x.w}x${x.h}`} mode={m} w={x.w} h={x.h} />))}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
