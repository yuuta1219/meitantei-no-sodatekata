/**
 * ゲームの枠（12/7 本人: 「よくあるゲームのあれ」）。紙芝居・リビングの画面で共通に使う部品。
 * - GameFrame: 画面のふちをかこむ、金の細い二重線と、四すみの飾り
 * - EdgeBlur: 画面のはしっこだけを、ぼかす層
 * - BaseEmblem: 台座の上のふちの、まん中の飾り
 * - Panel: わくのある箱（地図・ログ・手がかりの説明・確かめ）
 * - LogLine / LogList: これまでの会話の一覧
 */
import { useEffect } from 'react';
import type { StoryLine } from '../story/script';
import { toKanji } from '../story/kanji';
import { uiSound } from './uiSound';

const NARRATOR = 'ナレーション';
const COMMENT = 'コメント';

/** 四すみの飾り（左上の形。ほかの3つは、CSS で裏返して使う）。角を落とした二重線と、小さなひし形 */
function Corner({ at }: { at: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg className={`gf-corner ${at}`} viewBox="0 0 80 80" aria-hidden="true">
      {/* 外の線・内の線（角は、ななめに落とす） */}
      <path d="M1.5 80 V22 L22 1.5 H80" fill="none" stroke="#d9b56a" strokeWidth="1" />
      <path d="M7.5 80 V26 L26 7.5 H80" fill="none" stroke="rgba(217,181,106,0.5)" strokeWidth="1" />
      {/* 角の外がわの、小さなひし形 */}
      <rect x="4.2" y="4.2" width="6.6" height="6.6" transform="rotate(45 7.5 7.5)" fill="#c0394f" stroke="#ecd39a" strokeWidth="0.8" />
      {/* 内がわの飾り: ななめの短い線と、点 */}
      <path d="M13 34 L34 13" fill="none" stroke="rgba(217,181,106,0.75)" strokeWidth="1" />
      <path d="M13 44 L18 39 M39 18 L44 13" fill="none" stroke="rgba(217,181,106,0.45)" strokeWidth="1" />
      <rect x="27.5" y="27.5" width="5" height="5" transform="rotate(45 30 30)" fill="#1a1426" stroke="#d9b56a" strokeWidth="0.9" />
      {/* 線の上の、きざみ */}
      <path d="M1.5 52 H7.5 M52 1.5 V7.5 M1.5 64 H7.5 M64 1.5 V7.5" fill="none" stroke="rgba(217,181,106,0.6)" strokeWidth="1" />
    </svg>
  );
}

/**
 * 画面のはしっこだけを、ふわっとぼかす層（12/7 本人: ぼかしは、ゲーム画面のはしっこがボケるだけ。枠はぼかさない）。
 * 絵のすぐ上に置く（会話の箱やボタンより下。そうしないと、ボタンまでぼける）
 */
export function EdgeBlur() {
  return <div className="gf-blur" aria-hidden="true" />;
}

/** 画面のふちの枠。さわれない（下の画面をそのまま押せる） */
export function GameFrame() {
  return (
    <div className="gf" aria-hidden="true">
      <i className="gf-edge t" />
      <i className="gf-edge b" />
      <i className="gf-edge l" />
      <i className="gf-edge r" />
      <Corner at="tl" />
      <Corner at="tr" />
      <Corner at="bl" />
      <Corner at="br" />
    </div>
  );
}

/** 台座の上のふちの、まん中の飾り（左右へ細くなる線と、ひし形3つ） */
export function BaseEmblem() {
  return (
    <svg className="gf-emblem" viewBox="0 0 240 24" aria-hidden="true">
      <defs>
        <linearGradient id="gf-line-l" x1="0" x2="1">
          <stop offset="0" stopColor="#d9b56a" stopOpacity="0" />
          <stop offset="1" stopColor="#d9b56a" />
        </linearGradient>
        <linearGradient id="gf-line-r" x1="0" x2="1">
          <stop offset="0" stopColor="#d9b56a" />
          <stop offset="1" stopColor="#d9b56a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="11.5" width="92" height="1" fill="url(#gf-line-l)" />
      <rect x="148" y="11.5" width="92" height="1" fill="url(#gf-line-r)" />
      <rect x="113" y="5" width="14" height="14" transform="rotate(45 120 12)" fill="#1a1426" stroke="#ecd39a" strokeWidth="1.2" />
      <rect x="116.5" y="8.5" width="7" height="7" transform="rotate(45 120 12)" fill="#c0394f" />
      <rect x="98" y="9" width="6" height="6" transform="rotate(45 101 12)" fill="#1a1426" stroke="#d9b56a" strokeWidth="1" />
      <rect x="136" y="9" width="6" height="6" transform="rotate(45 139 12)" fill="#1a1426" stroke="#d9b56a" strokeWidth="1" />
    </svg>
  );
}

/** わくのある箱。外がわを押すか、Esc で閉じる（onClose が無いときは、閉じられない）。閉じるときは「もどる」の音（src/ui/uiSound.ts） */
export function Panel({ title, sub, wide, onClose, children }: { title: string; sub?: string; wide?: boolean; onClose?: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      uiSound('back');
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="hub-veil"
      onClick={(e) => {
        e.stopPropagation(); // 紙芝居の上で開いたとき、うしろの「次へ」が押されないように
        if (!onClose) return;
        uiSound('back');
        onClose();
      }}
    >
      <section className={`hub-panel${wide ? ' wide' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <i className="hub-corner tl" />
        <i className="hub-corner tr" />
        <i className="hub-corner bl" />
        <i className="hub-corner br" />
        <header className="hub-panel-head">
          {sub && <small>{sub}</small>}
          <h2>{title}</h2>
          {onClose && (
            <button className="hub-close" data-sfx="back" onClick={onClose} aria-label="閉じる">
              ×
            </button>
          )}
        </header>
        {children}
      </section>
    </div>
  );
}

/** ログの1行（ログに残すのは、もとの文。出すときに漢字にする。src/story/kanji.ts） */
export function LogLine({ l }: { l: StoryLine }) {
  const text = toKanji(l.text);
  if (l.who === undefined) return <div className="hub-log-center">{text}</div>;
  if (l.who === '') return <div className="hub-log-sfx">{text}</div>;
  if (l.who === NARRATOR) return <div className="hub-log-narr">{text}</div>;
  return (
    <div className={`hub-log-line${l.who === COMMENT ? ' comment' : ''}`}>
      <b>{l.who}</b>
      <span>「{text}」</span>
    </div>
  );
}

/** 絵（小さなしるし）: ログ・音・スキップ */
export function IconLog() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3.5h10.5a2 2 0 0 1 2 2V20l-3-1.8-3 1.8-3-1.8-3 1.8V5.5a2 2 0 0 0-2-2z" />
      <path d="M9.5 8.5h5.5M9.5 12h5.5" />
    </svg>
  );
}
export function IconSound({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
    </svg>
  );
}
export function IconSkip() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6l7 6-7 6zM12 6l7 6-7 6zM20.5 6v12" />
    </svg>
  );
}
