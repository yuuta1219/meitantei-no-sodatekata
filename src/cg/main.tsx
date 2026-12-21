/**
 * 一枚絵の一覧（作る人用）。開発サーバーの /cg/ で開く（本番には出ない。vite.config.ts の入力に入れていない）。
 * 12/21 本人「すごい一枚絵だけ一覧で、動いてるの含めて見れる画面」
 * - 台本（story/ep1.txt・story/explore.txt）で使っている一枚絵を、出てくる順にならべる
 * - レイヤー分けした絵（src/story/layers.json）は、紙芝居と同じ CSS（.ks-layered）で動かして見せる
 * - 押すと大きく出る。「重ねる／奥だけ／手前だけ／もとの絵」を切りかえられる（← → で前後、Esc で閉じる）
 * レイヤーは scripts/layers.sh で作りなおす（layers.json が変わると、このページもすぐ変わる）
 */
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ep1 from '../../story/ep1.txt?raw';
import explore from '../../story/explore.txt?raw';
import layers from '../story/layers.json';
import { parseScript } from '../story/script';
import '../ui/styles.css';
import './cg.css';

const IMG = '../story/';
const LAYERS = layers as Record<string, string>;

interface Use {
  where: string;
  line: string;
}
interface Cg {
  key: string;
  uses: Use[];
}

/** 台本の中で、一枚絵（絵:）が出てくるページを、出てくる順に集める */
function collect(): Cg[] {
  const map = new Map<string, Cg>();
  const add = (key: string | undefined, where: string, line: string) => {
    if (!key || key.startsWith('bg/')) return;
    const c = map.get(key) ?? { key, uses: [] };
    c.uses.push({ where, line });
    map.set(key, c);
  };
  const scan = (name: string, raw: string) => {
    const sc = parseScript(raw);
    sc.prologue.forEach((p, i) => add(p.img, `${name} プロローグ ページ${i + 1}`, p.lines[0]?.text ?? ''));
    for (const c of sc.chapters) [...c.before, ...c.after].forEach((p, i) => add(p.img, `${c.title} ページ${i + 1}`, p.lines[0]?.text ?? ''));
  };
  scan('', ep1);
  scan('探索', explore);
  return [...map.values()];
}

type Mode = 'all' | 'bg' | 'fg' | 'orig';
const MODE_NAME: Record<Mode, string> = { all: '重ねる（動く）', bg: '奥だけ', fg: '手前だけ', orig: 'もとの絵' };

/** 一枚絵。レイヤーがあれば、紙芝居と同じように重ねて動かす */
function Picture({ k, mode = 'all' }: { k: string; mode?: Mode }) {
  const lay = LAYERS[k] !== undefined;
  if (!lay || mode === 'orig') return <img className="ks-img" src={`${IMG}${k}.jpg`} alt="" />;
  return (
    <div className={`ks-img ks-layered${LAYERS[k] ? ` ks-lay-${LAYERS[k]}` : ''} cg-mode-${mode}`}>
      {mode !== 'fg' && <img className="ks-l ks-l-bg" src={`${IMG}${k}.bg.jpg`} alt="" />}
      {mode !== 'bg' && <img className="ks-l ks-l-fg" src={`${IMG}${k}.fg.webp`} alt="" />}
    </div>
  );
}

function App() {
  const all = useMemo(collect, []);
  const [filter, setFilter] = useState<'all' | 'moving' | 'still'>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>('all');
  const list = all.filter((c) => (filter === 'all' ? true : filter === 'moving' ? LAYERS[c.key] !== undefined : LAYERS[c.key] === undefined));
  const moving = all.filter((c) => LAYERS[c.key] !== undefined).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open === null) return;
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % list.length));
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + list.length) % list.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, list.length]);

  const cur = open !== null ? list[open] : null;
  return (
    <div className="cg">
      <header className="cg-top">
        <h1>一枚絵の一覧</h1>
        <span className="cg-count">
          全部で {all.length} 枚 ／ 動く（レイヤーあり） {moving} 枚
        </span>
        <nav>
          {(['all', 'moving', 'still'] as const).map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
              {f === 'all' ? 'すべて' : f === 'moving' ? '動く' : 'まだ動かない'}
            </button>
          ))}
        </nav>
      </header>
      <main className="cg-grid">
        {list.map((c, i) => (
          <button key={c.key} className="cg-card" onClick={() => (setOpen(i), setMode('all'))}>
            <div className="cg-frame">
              <Picture k={c.key} />
            </div>
            <div className="cg-meta">
              <b>{c.key}</b>
              <span className={`cg-badge${LAYERS[c.key] !== undefined ? ' on' : ''}`}>{LAYERS[c.key] !== undefined ? (LAYERS[c.key] === 'rain' ? '動く（雨）' : '動く') : 'まだ1枚'}</span>
              <small>{c.uses[0].where}{c.uses.length > 1 ? ` ほか${c.uses.length - 1}ページ` : ''}</small>
            </div>
          </button>
        ))}
      </main>

      {cur && (
        <div className="cg-view" onClick={() => setOpen(null)}>
          <div className="cg-view-frame" onClick={(e) => e.stopPropagation()}>
            <Picture key={`${cur.key}-${mode}`} k={cur.key} mode={mode} />
          </div>
          <div className="cg-view-bar" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen((open! - 1 + list.length) % list.length)}>← 前</button>
            <b>{cur.key}</b>
            {LAYERS[cur.key] !== undefined ? (
              (['all', 'bg', 'fg', 'orig'] as Mode[]).map((m) => (
                <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                  {MODE_NAME[m]}
                </button>
              ))
            ) : (
              <span className="cg-still">まだレイヤーがない（1枚の絵）</span>
            )}
            <button onClick={() => setOpen((open! + 1) % list.length)}>次 →</button>
          </div>
          <ul className="cg-uses" onClick={(e) => e.stopPropagation()}>
            {cur.uses.map((u, i) => (
              <li key={i}>
                <span>{u.where}</span> {u.line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
