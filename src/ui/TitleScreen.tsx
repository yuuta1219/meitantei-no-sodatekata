/**
 * タイトル画面（/play/ のはじめの画面。LP の / ではない）。12/22 本人「ゲーム画面みたいに、テラスの一枚絵と、設定とかセーブから進めるとか、まじでゲームの UI っぽく」。
 * - うしろは、テラスの一枚絵（ep1/cg-terrace-two。氷室とやにかわ。煙と雲が動く）
 * - はじめて開いたときは「クリックしてはじめる」（ここで押してもらうと、BGM が鳴らせる。ブラウザは、押す前の音を止めるため）
 * - メニュー: つづきから・はじめから・ロード・探索1から（1回クリアしたら）・記録・設定・紹介ページ。↑↓ と Enter でも選べる
 * - 右下に X にポストするボタン（Share.tsx。エンディングのあとは「〇〇エンディングを見ました！」のカードつき）
 * パネル（ロード・設定）は SystemHost.tsx。記録（エンディング一覧・見つけた CG）は Records.tsx
 */
import { useEffect, useRef, useState } from 'react';
import { CgPicture } from '../story/CgPicture';
import { EdgeBlur, GameFrame } from './Frame';
import { TitleText } from './TitleDrop';
import { openPanel, getPanel } from './settings';
import { useSlots } from '../game/saves';
import { Records, type EndingRecord } from './Records';
import { ALL_CG, backfillCg, useFoundCg } from '../story/gallery';
import { uiSound, type UiKind } from './uiSound';
import { ShareBox, type ShareEnding } from './Share';

const IMG_BASE = '../story/';
/** このタブで、もう「クリックしてはじめる」を押したか（ゲームからタイトルにもどったときは、もう出さない） */
let opened = false;

interface Item {
  id: string;
  label: string;
  sub?: string;
  disabled?: boolean;
  /** 押したときの音（src/ui/uiSound.ts。ふつうは決定の音） */
  sfx?: UiKind;
  run: () => void;
}

export function TitleScreen({
  resumeLabel,
  loops,
  endings,
  onPlayEnding,
  touch,
  onContinue,
  onNew,
  onFromX1,
  ended = null,
}: {
  /** いま見おわったエンディング（そのあとタイトルにもどったとき。右下の X のボタンが「〇〇エンディングを見ました！」になる） */
  ended?: ShareEnding | null;
  /** 「つづきから」で始まる章（無ければ出さない） */
  resumeLabel: string | null;
  loops: number;
  /** エンディング6つ（見たか・説明） */
  endings: EndingRecord[];
  /** 記録から、そのエンディングをもう一度見る */
  onPlayEnding: (key: string) => void;
  touch: boolean;
  onContinue: () => void;
  onNew: () => void;
  onFromX1: () => void;
}) {
  const [open, setOpen] = useState(opened);
  const [records, setRecords] = useState(false);
  const slots = useSlots();
  const found = useFoundCg();
  // この仕組みを入れる前に遊んだ人: 見たエンディングから、通った場面の CG を見つけたことにする（1回だけ）
  useEffect(() => {
    backfillCg(endings.filter((e) => e.got).map((e) => e.key));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSave = slots.some(Boolean);
  const items: Item[] = [
    ...(resumeLabel ? [{ id: 'continue', label: 'つづきから', sub: `${resumeLabel}の頭から`, run: onContinue }] : []),
    { id: 'new', label: 'はじめから', sub: 'プロローグから', run: onNew },
    { id: 'load', label: 'ロード', sub: hasSave ? 'セーブしたところから' : 'セーブはまだありません', disabled: !hasSave, run: () => openPanel('load') },
    ...(loops > 0 ? [{ id: 'x1', label: '探索1から', sub: 'プロローグ〜3章の頭を飛ばす', run: onFromX1 }] : []),
    { id: 'records', label: '記録', sub: `エンディング ${endings.filter((s) => s.got).length} / ${endings.length}・見つけた CG ${found.filter((k) => ALL_CG.some((c) => c.key === k)).length} / ${ALL_CG.length}`, sfx: 'open', run: () => setRecords(true) },
    { id: 'settings', label: '設定', sub: '音量・文字の速さ', run: () => openPanel('settings') },
  ];
  const [sel, setSel] = useState(0);
  const selRef = useRef(sel);
  selRef.current = sel;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const recordsRef = useRef(records);
  recordsRef.current = records;

  const start = () => {
    if (!opened) uiSound('start'); // 「しゃらーん」（12/22 本人「タイトル画面、カーソルを合わせたら音。クリックも」）
    opened = true;
    setOpen(true);
  };

  // キーボード: ↑↓ で選ぶ・Enter で決める（パネルを開いているあいだは、パネルにまかせる）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getPanel() || recordsRef.current) return;
      if (!opened) {
        if (e.key === 'Enter' || e.key === ' ') start();
        return;
      }
      const list = itemsRef.current;
      const step = (d: number) => {
        let i = selRef.current;
        for (let k = 0; k < list.length; k++) {
          i = (i + d + list.length) % list.length;
          if (!list[i].disabled) break;
        }
        if (i !== selRef.current) uiSound('hover');
        setSel(i);
      };
      if (e.key === 'ArrowDown') (e.preventDefault(), step(1));
      else if (e.key === 'ArrowUp') (e.preventDefault(), step(-1));
      else if (e.key === 'Enter') {
        const it = list[selRef.current];
        if (it && !it.disabled) {
          uiSound(it.sfx ?? 'decide');
          it.run();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={`tt${open ? ' open' : ''}`} onClick={open ? undefined : start}>
      <div className="tt-bg">
        <CgPicture base={IMG_BASE} k="ep1/cg-terrace-two" />
      </div>
      <div className="tt-shade" />
      <EdgeBlur />
      <GameFrame />

      <header className="tt-logo">
        <div className="tt-kicker">犯人が、探偵を育てる。</div>
        <h1>
          <TitleText />
        </h1>
        <div className="tt-en">HOW TO RAISE A GREAT DETECTIVE</div>
      </header>

      {!open ? (
        <div className="tt-press">{touch ? 'タップして はじめる' : 'クリックして はじめる'}</div>
      ) : (
        <nav className="tt-menu" aria-label="タイトルメニュー">
          {items.map((it, i) => (
            <button
              type="button"
              key={it.id}
              className={`tt-item${i === sel ? ' sel' : ''}`}
              disabled={it.disabled}
              data-sfx={it.sfx}
              onMouseEnter={() => !it.disabled && setSel(i)}
              onFocus={() => setSel(i)}
              onClick={it.run}
            >
              <i className="tt-mark" aria-hidden="true" />
              <span className="tt-label">{it.label}</span>
              {it.sub && <small className="tt-sub">{it.sub}</small>}
            </button>
          ))}
          {/* 紹介ページは /lp/（12/25 からルートはゲームへ飛ぶので） */}
          <a className="tt-item tt-link" href="../lp/">
            <i className="tt-mark" aria-hidden="true" />
            <span className="tt-label">紹介ページ</span>
          </a>
        </nav>
      )}
      {/* X にポスト（12/25 本人。src/ui/Share.tsx）。エンディングのあとは「〇〇エンディングを見ました！」 */}
      {open && <ShareBox ended={ended} />}

      <footer className="tt-foot">
        {/* スマホ（12/23 本人「スマホ対応いけたりできる？縦持ち横持ち」で、縦でも横でも遊べるようにした）。縦のときだけ、横向きをすすめる（mobile.css） */}
        {touch && <span className="tt-pc tt-rotate">横向きにすると、絵と文字が大きく見られます</span>}
        <span>© 名探偵の育てかた</span>
      </footer>

      {records && <Records endings={endings} onPlay={onPlayEnding} onClose={() => setRecords(false)} />}
    </div>
  );
}
