/**
 * 一枚絵の描きなおしの見くらべ（作る人用）。開発サーバーの /remake/ で開く（本番には出ない。vite.config.ts の入力に入れていない）。
 * 12/23 本人「一枚絵とか CG 系を全部作り直して、ブラッシュアップ。確認できる画面で、今の絵と新しい絵を見比べて、新しい絵にするかどうかは自分で見て決める」
 * - 一枚絵を、ゲームに出てくる順（src/story/gallery.ts の ALL_CG）にならべる。いまの絵は public/story/<key>.jpg、新しい絵は art/remake/<dir>-<name>.png
 * - 押すと大きく出る。スライダー（重ねて、線の左がいま・右が新しい）／左右にならべる／いまだけ／新しいだけ。文字の箱の位置も重ねられる
 * - 「新しい絵にする／今のまま／描き直し」とメモは、art/remake/choices.json に残る（vite.config.ts の remake()）。本人が「新しい」を選んだ絵だけ、あとで public/ に差しかえる
 * 新しい絵の頼み方は art/remake/PROMPT.md、描くのは art/remake/gen.sh
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { ALL_CG } from '../story/gallery';
import { cgKind, cgMoves } from '../story/CgPicture';
import { toKanji } from '../story/kanji';
import '../ui/styles.css';
import '../cg/cg.css';
import './remake.css';

type Pick = 'new' | 'keep' | 'redo' | '';
interface Choice {
  pick: Pick;
  memo: string;
  at?: string;
}
type Mode = 'slider' | 'side' | 'now' | 'new';
type Filter = 'all' | 'drawn' | 'todo';

const fileOf = (key: string) => `${key.replace('/', '-')}.png`;
const nowSrc = (key: string) => `/story/${key}.jpg`;
const PICK_NAME: Record<Exclude<Pick, ''>, string> = { new: '新しい絵にする', keep: '今のまま', redo: '描き直し' };
const PICKS = Object.keys(PICK_NAME) as Exclude<Pick, ''>[];
/** 動かしている絵の印（新しくすると、動かすための部品やレイヤーも作りなおしになる） */
const moveNote = (k: string): string =>
  cgKind(k) === 'parts' ? '部品ごとに動く（新しくすると部品も作りなおし）' : cgKind(k) === 'layers' ? '奥と手前で動く（新しくすると2枚に分けなおし）' : cgMoves(k) ? '光などを重ねて動く（位置の合わせなおしが要るかも）' : '';

function App() {
  const [files, setFiles] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>('slider');
  const [box, setBox] = useState(false);
  const [x, setX] = useState(50);

  // 新しい絵の一覧と、選んだ結果。描いているあいだに絵がふえるので、ときどき読みなおす
  const load = useCallback(() => {
    fetch('/__remake')
      .then((r) => r.json())
      .then((d: { files: { name: string; t: number }[]; choices: Record<string, Choice> }) => {
        setFiles(Object.fromEntries(d.files.map((f) => [f.name, f.t])));
        setChoices(d.choices);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 5000);
    return () => window.clearInterval(t);
  }, [load]);

  const save = (key: string, c: Choice) => {
    setChoices((all) => ({ ...all, [key]: c }));
    fetch('/__remake', { method: 'POST', body: JSON.stringify({ key, pick: c.pick, memo: c.memo }) })
      .then((r) => r.json())
      .then(setChoices)
      .catch(() => {});
  };
  const pick = (key: string, p: Exclude<Pick, ''>) => {
    const c = choices[key] ?? { pick: '', memo: '' };
    save(key, { ...c, pick: c.pick === p ? '' : p });
  };

  const has = (key: string) => files[fileOf(key)] !== undefined;
  const newSrc = (key: string) => `/art/remake/${fileOf(key)}?t=${files[fileOf(key)]}`;
  const list = useMemo(
    () =>
      ALL_CG.map((c, i) => ({ ...c, no: i + 1 })).filter((c) =>
        filter === 'drawn' ? files[fileOf(c.key)] !== undefined : filter === 'todo' ? files[fileOf(c.key)] !== undefined && !choices[c.key]?.pick : true,
      ),
    [filter, files, choices],
  );
  const drawn = ALL_CG.filter((c) => has(c.key)).length;
  const count = (p: Pick) => ALL_CG.filter((c) => choices[c.key]?.pick === p).length;
  const cur = view === null ? null : list[view];

  // 大きく見ているとき: ← → で前後、1 2 3 で選ぶ、Esc で閉じる
  useEffect(() => {
    if (view === null) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') setView(null);
      if (e.key === 'ArrowRight') setView((v) => (v === null ? v : Math.min(list.length - 1, v + 1)));
      if (e.key === 'ArrowLeft') setView((v) => (v === null ? v : Math.max(0, v - 1)));
      const n = Number(e.key);
      if (cur && has(cur.key) && n >= 1 && n <= 3) pick(cur.key, PICKS[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="cg rm">
      <header className="cg-top">
        <h1>一枚絵の見くらべ</h1>
        <span className="cg-count">
          全部で {ALL_CG.length} 枚・新しい絵 {drawn} 枚 ／ 新しい絵にする {count('new')}・今のまま {count('keep')}・描き直し {count('redo')}
        </span>
        <nav>
          {(
            [
              ['all', 'ぜんぶ'],
              ['drawn', '新しい絵があるもの'],
              ['todo', 'まだ決めていないもの'],
            ] as [Filter, string][]
          ).map(([f, name]) => (
            <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
              {name}
            </button>
          ))}
        </nav>
        <p className="rm-help">選んだ結果とメモは art/remake/choices.json に残ります。「新しい絵にする」を選んだ絵だけ、あとでゲームの絵に差しかえます。</p>
      </header>

      {list.length === 0 && <p className="rm-empty">ここに出す絵は、まだありません。</p>}
      <div className="rm-list">
        {list.map((c, i) => {
          const ch = choices[c.key];
          const mv = moveNote(c.key);
          return (
            <article key={c.key} className={`rm-card${ch?.pick ? ` picked-${ch.pick}` : ''}`}>
              <header className="rm-head">
                <span className="rm-no">{c.no}</span>
                <b>{c.key}</b>
                <span className="rm-where">{c.where}</span>
                {mv && <span className="cg-badge parts">{mv}</span>}
                {ch?.pick && <span className={`rm-picked ${ch.pick}`}>{PICK_NAME[ch.pick as Exclude<Pick, ''>]}</span>}
              </header>
              <div className="rm-pair">
                <button className="rm-fig" onClick={() => { setMode('side'); setView(i); }}>
                  <img src={nowSrc(c.key)} alt="" loading="lazy" />
                  <span>いま</span>
                </button>
                <button className="rm-fig" disabled={!has(c.key)} onClick={() => { setMode('slider'); setView(i); }}>
                  {has(c.key) ? <img src={newSrc(c.key)} alt="" loading="lazy" /> : <i className="rm-none">まだ描いていない</i>}
                  <span>新しい</span>
                </button>
              </div>
              {c.lines[0] && <p className="rm-line">{toKanji(c.lines[0].who ? `${c.lines[0].who}「${c.lines[0].text}」` : c.lines[0].text)}</p>}
              <div className="rm-picks">
                {PICKS.map((p) => (
                  <button key={p} className={`rm-pick ${p}${ch?.pick === p ? ' on' : ''}`} disabled={!has(c.key)} onClick={() => pick(c.key, p)}>
                    {PICK_NAME[p]}
                  </button>
                ))}
              </div>
              <textarea
                className="rm-memo"
                placeholder="メモ（描き直すところ・気になるところ）"
                defaultValue={ch?.memo ?? ''}
                key={`${c.key}-${ch?.at ?? ''}`}
                onBlur={(e) => {
                  const memo = e.target.value;
                  if (memo !== (ch?.memo ?? '')) save(c.key, { pick: ch?.pick ?? '', memo });
                }}
              />
            </article>
          );
        })}
      </div>

      {cur && (
        <div className="rm-view" onClick={() => setView(null)}>
          <div className="rm-view-bar" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setView(Math.max(0, view! - 1))}>← 前</button>
            <b>
              {cur.no}. {cur.key}
            </b>
            <span className="rm-where">{cur.where}</span>
            <button onClick={() => setView(Math.min(list.length - 1, view! + 1))}>次 →</button>
            <span className="rm-sep" />
            {(
              [
                ['slider', 'スライダー'],
                ['side', '左右にならべる'],
                ['now', 'いまだけ'],
                ['new', '新しいだけ'],
              ] as [Mode, string][]
            ).map(([m, name]) => (
              <button key={m} className={mode === m ? 'on' : ''} disabled={m !== 'now' && !has(cur.key)} onClick={() => setMode(m)}>
                {name}
              </button>
            ))}
            <label className="rm-box-toggle">
              <input type="checkbox" checked={box} onChange={(e) => setBox(e.target.checked)} />
              文字の箱を重ねる
            </label>
          </div>
          <div className={`rm-stage ${has(cur.key) ? mode : 'now'}`} onClick={(e) => e.stopPropagation()}>
            {(!has(cur.key) || mode === 'now' || mode === 'side') && (
              <figure className="rm-frame">
                <img src={nowSrc(cur.key)} alt="" />
                {box && <i className="rm-textbox" />}
                <figcaption>いま</figcaption>
              </figure>
            )}
            {has(cur.key) && (mode === 'new' || mode === 'side') && (
              <figure className="rm-frame">
                <img src={newSrc(cur.key)} alt="" />
                {box && <i className="rm-textbox" />}
                <figcaption>新しい</figcaption>
              </figure>
            )}
            {has(cur.key) && mode === 'slider' && (
              <figure
                className="rm-frame rm-slider"
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setX(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
                }}
              >
                <img src={nowSrc(cur.key)} alt="" />
                <img src={newSrc(cur.key)} alt="" style={{ clipPath: `inset(0 0 0 ${x}%)` } as CSSProperties} />
                <i className="rm-line-v" style={{ left: `${x}%` }} />
                {box && <i className="rm-textbox" />}
                <figcaption>左＝いま ／ 右＝新しい（マウスを横に動かす）</figcaption>
              </figure>
            )}
          </div>
          <div className="rm-view-foot" onClick={(e) => e.stopPropagation()}>
            {cur.lines.length > 0 && <p className="rm-line">{cur.lines.map((l) => toKanji(l.who ? `${l.who}「${l.text}」` : l.text)).join('　')}</p>}
            {moveNote(cur.key) && <span className="cg-badge parts">{moveNote(cur.key)}</span>}
            <div className="rm-picks">
              {PICKS.map((p, n) => (
                <button key={p} className={`rm-pick ${p}${choices[cur.key]?.pick === p ? ' on' : ''}`} disabled={!has(cur.key)} onClick={() => pick(cur.key, p)}>
                  {n + 1}. {PICK_NAME[p]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
