/**
 * 一枚絵の描きなおしの見くらべ（作る人用）。開発サーバーの /remake/ で開く（本番には出ない。vite.config.ts の入力に入れていない）。
 * 12/23 本人「一枚絵とか CG 系を全部作り直して、ブラッシュアップ。確認できる画面で、今の絵と新しい絵を見比べて、新しい絵にするかどうかは自分で見て決める」
 * - タブで「一枚絵／背景／立ち絵」（12/23 本人「背景・立ち絵ともに」）。一枚絵は、ゲームに出てくる順（src/story/gallery.ts の ALL_CG）。
 *   いまの絵は public/story/<key>.jpg・public/story/bg/<name>.jpg・public/sprite/<name>.webp。key は cg なら <dir>/cg-<name>、背景は bg/<name>、立ち絵は sprite/<name>
 * - 新しい絵は art/remake/<key の / を - に>[.<案>].png（例: op-cg-minato-turn.r3.png ＝3回目、.r3b ＝3回目のB案）。1枚に案がいくつかあれば、全部ならべる
 * - 押すと大きく出る。スライダー（重ねて、線の左がいま・右が新しい）／左右にならべる／いまだけ／新しいだけ。文字の箱の位置も重ねられる。↑↓ で案を切りかえ
 * - 「この案にする／今のまま／描き直し」とメモは、art/remake/choices.json に残る（vite.config.ts の remake()。この案＝file）。本人が選んだ案だけ、あとで public/ に差しかえる
 * 新しい絵の頼み方は art/remake/PROMPT*.md、描くのは art/remake/gen.sh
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
  /** 「この案にする」で選んだ案のファイル名 */
  file?: string;
  memo: string;
  at?: string;
}
type Mode = 'slider' | 'side' | 'now' | 'new';
type Tab = 'cg' | 'bg' | 'sprite';
interface Entry {
  key: string;
  where: string;
  lines: { who?: string; text: string }[];
  no: number;
  /** いまの絵 */
  now: string;
  kind: Tab;
}
const TAB_NAME: Record<Tab, string> = { cg: '一枚絵', bg: '背景', sprite: '立ち絵' };
type Filter = 'all' | 'drawn' | 'todo';
interface Cand {
  file: string;
  t: number;
  label: string;
}

const baseOf = (key: string) => key.replace('/', '-');
const candSrc = (c: Cand) => `/art/remake/${c.file}?t=${c.t}`;
/** 案の名前（r3 → 3回目、r3b → 3回目B、なし → 案） */
const labelOf = (v: string) => (v ? v.replace(/^r(\d+)/, '$1回目').replace(/([a-z])$/, (m) => m.toUpperCase()) : '案');
/** 動かしている絵の印（新しくすると、動かすための部品やレイヤーも作りなおしになる） */
const moveNote = (k: string): string =>
  cgKind(k) === 'parts' ? '部品ごとに動く（新しくすると部品も作りなおし）' : cgKind(k) === 'layers' ? '奥と手前で動く（新しくすると2枚に分けなおし）' : cgMoves(k) ? '光などを重ねて動く（位置の合わせなおしが要るかも）' : '';
const line = (l: { who?: string; text: string }) => toKanji(l.who ? `${l.who}「${l.text}」` : l.text);

function App() {
  const [files, setFiles] = useState<{ name: string; t: number }[]>([]);
  const [bgs, setBgs] = useState<string[]>([]);
  const [sprites, setSprites] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>('cg');
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<number | null>(null);
  const [cand, setCand] = useState(0);
  const [mode, setMode] = useState<Mode>('slider');
  const [box, setBox] = useState(false);
  const [x, setX] = useState(50);

  // 新しい絵の一覧と、選んだ結果。描いているあいだに絵がふえるので、ときどき読みなおす
  const load = useCallback(() => {
    fetch('/__remake')
      .then((r) => r.json())
      .then((d: { files: { name: string; t: number }[]; choices: Record<string, Choice>; bgs: string[]; sprites: string[] }) => {
        setFiles(d.files);
        setChoices(d.choices);
        setBgs(d.bgs);
        setSprites(d.sprites);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 5000);
    return () => window.clearInterval(t);
  }, [load]);

  /** その絵の案（新しいものから） */
  const cands = useCallback(
    (key: string): Cand[] => {
      const b = baseOf(key);
      return files
        .filter((f) => f.name === `${b}.png` || (f.name.startsWith(`${b}.`) && f.name.endsWith('.png')))
        .map((f) => ({ file: f.name, t: f.t, label: labelOf(f.name.slice(b.length + 1, -4).replace(/^png$/, '')) }))
        .sort((a, b2) => b2.file.localeCompare(a.file));
    },
    [files],
  );

  const save = (key: string, c: Choice) => {
    setChoices((all) => ({ ...all, [key]: c }));
    fetch('/__remake', { method: 'POST', body: JSON.stringify({ key, pick: c.pick, memo: c.memo, file: c.file ?? '' }) })
      .then((r) => r.json())
      .then(setChoices)
      .catch(() => {});
  };
  const choose = (key: string, pick: Exclude<Pick, ''>, file = '') => {
    const c = choices[key] ?? { pick: '', memo: '' };
    const same = c.pick === pick && (pick !== 'new' || c.file === file);
    save(key, { ...c, pick: same ? '' : pick, file: same ? '' : file });
  };

  /** いまのタブの絵（出てくる順・名前順） */
  const entries = useMemo((): Entry[] => {
    if (tab === 'bg') return bgs.map((b, i) => ({ key: `bg/${b}`, where: '背景', lines: [], no: i + 1, now: `/story/bg/${b}.jpg`, kind: 'bg' }));
    if (tab === 'sprite') return sprites.map((b, i) => ({ key: `sprite/${b}`, where: '立ち絵', lines: [], no: i + 1, now: `/sprite/${b}.webp`, kind: 'sprite' }));
    return ALL_CG.map((c, i) => ({ key: c.key, where: c.where, lines: c.lines, no: i + 1, now: `/story/${c.key}.jpg`, kind: 'cg' }));
  }, [tab, bgs, sprites]);
  const list = useMemo(
    () => entries.filter((c) => (filter === 'drawn' ? cands(c.key).length > 0 : filter === 'todo' ? cands(c.key).length > 0 && !choices[c.key]?.pick : true)),
    [entries, filter, cands, choices],
  );
  const drawn = entries.filter((c) => cands(c.key).length > 0).length;
  const count = (p: Pick) => entries.filter((c) => choices[c.key]?.pick === p).length;
  const cur = view === null ? null : list[view];
  const curCands = cur ? cands(cur.key) : [];
  const curCand = curCands[Math.min(cand, curCands.length - 1)];
  const open = (i: number, m: Mode, k = 0) => {
    setMode(m);
    setCand(k);
    setView(i);
  };

  // 大きく見ているとき: ← → で前後、↑↓ で案、1 この案にする・2 今のまま・3 描き直し、Esc で閉じる
  useEffect(() => {
    if (view === null) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') setView(null);
      if (e.key === 'ArrowRight') open(Math.min(list.length - 1, view + 1), mode);
      if (e.key === 'ArrowLeft') open(Math.max(0, view - 1), mode);
      if (e.key === 'ArrowDown') setCand((k) => Math.min(curCands.length - 1, k + 1));
      if (e.key === 'ArrowUp') setCand((k) => Math.max(0, k - 1));
      if (!cur || !curCand) return;
      if (e.key === '1') choose(cur.key, 'new', curCand.file);
      if (e.key === '2') choose(cur.key, 'keep');
      if (e.key === '3') choose(cur.key, 'redo');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const picks = (key: string, cs: Cand[], only?: Cand) => {
    const ch = choices[key];
    return (
      <div className="rm-picks">
        {(only ? [only] : cs).map((c) => (
          <button key={c.file} className={`rm-pick new${ch?.pick === 'new' && ch.file === c.file ? ' on' : ''}`} onClick={() => choose(key, 'new', c.file)}>
            {only ? '1. ' : ''}
            {cs.length > 1 || only ? `${c.label}にする` : '新しい絵にする'}
          </button>
        ))}
        <button className={`rm-pick keep${ch?.pick === 'keep' ? ' on' : ''}`} disabled={cs.length === 0} onClick={() => choose(key, 'keep')}>
          {only ? '2. ' : ''}今のまま
        </button>
        <button className={`rm-pick redo${ch?.pick === 'redo' ? ' on' : ''}`} disabled={cs.length === 0} onClick={() => choose(key, 'redo')}>
          {only ? '3. ' : ''}描き直し
        </button>
      </div>
    );
  };

  return (
    <div className="cg rm">
      <header className="cg-top">
        <h1>絵の見くらべ</h1>
        <nav className="rm-tabs">
          {(Object.keys(TAB_NAME) as Tab[]).map((t) => (
            <button
              key={t}
              className={tab === t ? 'on' : ''}
              onClick={() => {
                setTab(t);
                setView(null);
              }}
            >
              {TAB_NAME[t]}
            </button>
          ))}
        </nav>
        <span className="cg-count">
          {TAB_NAME[tab]}は全部で {entries.length} 枚・新しい絵がある {drawn} 枚 ／ 新しい絵にする {count('new')}・今のまま {count('keep')}・描き直し {count('redo')}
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
        <p className="rm-help">選んだ結果とメモは art/remake/choices.json に残ります。選んだ案だけ、あとでゲームの絵に差しかえます。案が2つ以上あるときは、どれにするかを選べます。</p>
      </header>

      {list.length === 0 && <p className="rm-empty">ここに出す絵は、まだありません。</p>}
      <div className="rm-list">
        {list.map((c, i) => {
          const ch = choices[c.key];
          const cs = cands(c.key);
          const mv = c.kind === 'cg' ? moveNote(c.key) : '';
          const picked = ch?.pick === 'new' ? `${cs.find((k) => k.file === ch.file)?.label ?? '新しい絵'}にする` : ch?.pick === 'keep' ? '今のまま' : ch?.pick === 'redo' ? '描き直し' : '';
          return (
            <article key={c.key} className={`rm-card kind-${c.kind}${ch?.pick ? ` picked-${ch.pick}` : ''}${cs.length > 1 ? ' wide' : ''}`}>
              <header className="rm-head">
                <span className="rm-no">{c.no}</span>
                <b>{c.key}</b>
                <span className="rm-where">{c.where}</span>
                {mv && <span className="cg-badge parts">{mv}</span>}
                {picked && <span className={`rm-picked ${ch!.pick}`}>{picked}</span>}
              </header>
              <div className="rm-pair" style={{ gridTemplateColumns: `repeat(${Math.max(2, cs.length + 1)}, 1fr)` } as CSSProperties}>
                <button className="rm-fig" onClick={() => open(i, 'now')}>
                  <img src={c.now} alt="" loading="lazy" />
                  <span>いま</span>
                </button>
                {cs.length === 0 ? (
                  <button className="rm-fig" disabled>
                    <i className="rm-none">まだ描いていない</i>
                    <span>新しい</span>
                  </button>
                ) : (
                  cs.map((k, n) => (
                    <button key={k.file} className={`rm-fig${ch?.pick === 'new' && ch.file === k.file ? ' chosen' : ''}`} onClick={() => open(i, 'slider', n)}>
                      <img src={candSrc(k)} alt="" loading="lazy" />
                      <span>{k.label}</span>
                    </button>
                  ))
                )}
              </div>
              {c.lines[0] && <p className="rm-line">{line(c.lines[0])}</p>}
              {picks(c.key, cs)}
              <textarea
                className="rm-memo"
                placeholder="メモ（描き直すところ・気になるところ）"
                defaultValue={ch?.memo ?? ''}
                key={`${c.key}-${ch?.at ?? ''}`}
                onBlur={(e) => {
                  const memo = e.target.value;
                  if (memo !== (ch?.memo ?? '')) save(c.key, { pick: ch?.pick ?? '', file: ch?.file, memo });
                }}
              />
            </article>
          );
        })}
      </div>

      {cur && (
        <div className={`rm-view kind-${cur.kind}`} onClick={() => setView(null)}>
          <div className="rm-view-bar" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => open(Math.max(0, view! - 1), mode)}>← 前</button>
            <b>
              {cur.no}. {cur.key}
            </b>
            <span className="rm-where">{cur.where}</span>
            <button onClick={() => open(Math.min(list.length - 1, view! + 1), mode)}>次 →</button>
            <span className="rm-sep" />
            {curCands.length > 1 &&
              curCands.map((k, n) => (
                <button key={k.file} className={curCand === k ? 'on' : ''} onClick={() => setCand(n)}>
                  {k.label}
                </button>
              ))}
            {curCands.length > 1 && <span className="rm-sep" />}
            {(
              [
                ['slider', 'スライダー'],
                ['side', '左右にならべる'],
                ['now', 'いまだけ'],
                ['new', '新しいだけ'],
              ] as [Mode, string][]
            ).map(([m, name]) => (
              <button key={m} className={mode === m ? 'on' : ''} disabled={m !== 'now' && !curCand} onClick={() => setMode(m)}>
                {name}
              </button>
            ))}
            <label className="rm-box-toggle">
              <input type="checkbox" checked={box} onChange={(e) => setBox(e.target.checked)} />
              文字の箱を重ねる
            </label>
          </div>
          <div className={`rm-stage ${curCand ? mode : 'now'}`} onClick={(e) => e.stopPropagation()}>
            {(!curCand || mode === 'now' || mode === 'side') && (
              <figure className="rm-frame">
                <img src={cur.now} alt="" />
                {box && <i className="rm-textbox" />}
                <figcaption>いま</figcaption>
              </figure>
            )}
            {curCand && (mode === 'new' || mode === 'side') && (
              <figure className="rm-frame">
                <img src={candSrc(curCand)} alt="" />
                {box && <i className="rm-textbox" />}
                <figcaption>{curCand.label}</figcaption>
              </figure>
            )}
            {curCand && mode === 'slider' && (
              <figure
                className="rm-frame rm-slider"
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setX(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
                }}
              >
                <img src={cur.now} alt="" />
                <img src={candSrc(curCand)} alt="" style={{ clipPath: `inset(0 0 0 ${x}%)` } as CSSProperties} />
                <i className="rm-line-v" style={{ left: `${x}%` }} />
                {box && <i className="rm-textbox" />}
                <figcaption>左＝いま ／ 右＝{curCand.label}（マウスを横に動かす）</figcaption>
              </figure>
            )}
          </div>
          <div className="rm-view-foot" onClick={(e) => e.stopPropagation()}>
            {cur.lines.length > 0 && <p className="rm-line">{cur.lines.map(line).join('　')}</p>}
            {cur.kind === 'cg' && moveNote(cur.key) && <span className="cg-badge parts">{moveNote(cur.key)}</span>}
            {curCand && picks(cur.key, curCands, curCand)}
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
