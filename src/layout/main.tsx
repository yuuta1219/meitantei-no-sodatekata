/**
 * 紙芝居の絵の出し方の見くらべ（開発サーバーの /layout/。本番には出ない）。
 * 12/23 本人「画像はどの画面サイズでもちゃんと見えるようにしたい。どうするべきか話そう」「それぞれテスト画面を、やにかわの画像で作って欲しい」
 * 案（いま・A〜D）と画面サイズを選ぶと、その大きさの画面（/layout/screen.html?mode=…）を縮めてならべる。「この大きさで開く」で、ふつうのウインドウでも見られる
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './layout.css';

const MODES = [
  { id: 'float', name: '全画面・浮いた文字（12/23 夜の案）', note: '絵は画面の幅に合わせて全画面（まわりのぼかしなし）。会話の箱はなし。画面の下から 35% まで暗くして、文字をその上に浮かせる。フッターは文字ぎりぎりの細さ。名前の出し方は a〜f（下で切りかえ）' },
  { id: 'now', name: 'いまのゲーム', note: 'ゲームの紙芝居のいまの形（12/23 夜に決めた「全画面・浮いた文字」＋ b 深紅のリボン（うっすら模様つき）＋明朝体。一枚絵は画面の幅に合わせる・スマホの横は全部見せる、背景は画面いっぱい）。その前の「E・ぼかし」はやめた' },
  { id: 'old', name: '前の形', note: '画面いっぱいに出す（cover）。ゆっくり1.12倍まで寄る。文字の箱は下に重なる' },
] as const;
const SIZES = [
  { w: 1920, h: 1080, name: '1920×1080（16:9 よくあるモニター）' },
  { w: 1366, h: 768, name: '1366×768（16:9 小さめのノート）' },
  { w: 1280, h: 800, name: '1280×800（16:10）' },
  { w: 1440, h: 900, name: '1440×900（MacBook 16:10）' },
  { w: 1024, h: 768, name: '1024×768（4:3）' },
  { w: 2560, h: 1080, name: '2560×1080（21:9 横長）' },
  { w: 844, h: 390, name: '844×390（スマホの横）' },
  { w: 390, h: 844, name: '390×844（スマホの縦）' },
];
/** 名前の出し方（float のとき。layout.css の html[data-name]） */
const NAMES = [
  { id: 'a', name: 'a 金の細線' },
  { id: 'b', name: 'b 深紅のリボン' },
  { id: 'c', name: 'c 事件ファイルのラベル' },
  { id: 'd', name: 'd 墨のにじみ' },
  { id: 'e', name: 'e 人ごとの色' },
  { id: 'f', name: 'f 縦書きの名前' },
  { id: 'g', name: 'g Claude の案「赤い糸」' },
  { id: 'h', name: 'h 金細工のプレート（Codex の絵）' },
  { id: 'i', name: 'i バラと茨（Codex の絵）' },
  { id: 'j', name: 'j 鍵穴の紋章（Codex の絵）' },
];
/** 1つの画面を、この横はばに縮めて見せる */
const CELL = 620;

function Screen({ mode, w, h, nm, page }: { mode: string; w: number; h: number; nm: string; page: string }) {
  const s = CELL / Math.max(w, h * 1.6);
  const src = `screen.html?mode=${mode}${mode === 'float' ? `&name=${nm}` : ''}${page}`;
  return (
    <figure className="lt-cell">
      <div className="lt-box" style={{ width: w * s, height: h * s }}>
        <iframe title={`${mode} ${w}×${h}`} src={src} width={w} height={h} style={{ transform: `scale(${s})` }} />
      </div>
      <figcaption>
        <b>{MODES.find((m) => m.id === mode)?.name}</b> {mode === 'float' && `${NAMES.find((x) => x.id === nm)?.name} `}{w}×{h}
        <a href={src} target="_blank" rel="noreferrer">
          別のタブで開く
        </a>
      </figcaption>
    </figure>
  );
}

function App() {
  const [mode, setMode] = useState<string>('float');
  const [size, setSize] = useState<string>('1920x1080');
  const [nm, setNm] = useState<string>('all');
  // 一枚絵（やにかわの夕食）か、立ち絵のページ（桟橋のやにかわ。1章の4ページ目）か
  const [page, setPage] = useState<string>('');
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
        <div className="lt-row">
          <span>名前</span>
          <button className={nm === 'all' ? 'on' : ''} onClick={() => setNm('all')}>
            ぜんぶ
          </button>
          {NAMES.map((n) => (
            <button key={n.id} className={nm === n.id ? 'on' : ''} onClick={() => setNm(n.id)}>
              {n.name}
            </button>
          ))}
        </div>
        <div className="lt-row">
          <span>場面</span>
          <button className={page === '' ? 'on' : ''} onClick={() => setPage('')}>
            一枚絵（やにかわの夕食）
          </button>
          <button className={page === '&p=4&l=2' ? 'on' : ''} onClick={() => setPage('&p=4&l=2')}>
            立ち絵（桟橋のやにかわ）
          </button>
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
        {modes.flatMap((m) =>
          (m === 'float' && nm === 'all' ? NAMES.map((n) => n.id) : [nm === 'all' ? 'a' : nm]).flatMap((n) =>
            sizes.map((x) => <Screen key={`${m}-${n}-${x.w}x${x.h}-${page}`} mode={m} nm={n} page={page} w={x.w} h={x.h} />),
          ),
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
