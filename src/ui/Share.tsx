/**
 * X にポストするボタン（12/25 本人「ED クリア後に /play にもどるじゃん？その度に＋ play の右端に X のツイートリンクほしい。
 * ツイートは #名探偵の育て方 がつくように。ED の場合は〇〇エンディングを見ました！にして」）。
 * - タイトル画面の右下（スマホの縦は右上）にいつも出す。ふだんの文は SHARE_TEXT
 * - エンディングのあとにタイトルへもどったときは、上に「〇〇エンディングを見ました！」のカードを出し、ボタンもその文でポストする
 *   （記録から見なおしたエンディングも同じ。タイトルを出ると消える）
 * ポストの文: 文・ハッシュタグ・LP の URL を、それぞれ1行に（X の intent に url を別にわたすと、つなぎ方が X まかせになるので、本文に入れる）
 */
import { useState } from 'react';

/** ハッシュタグ（# なし）。本人の指定どおり「育て方」（ゲームの名前は「育てかた」） */
export const SHARE_TAG = '名探偵の育て方';
/** ポストにつける URL（LP。OGP の絵が出る） */
export const SHARE_URL = 'https://meitantei-no-sodatekata.com/';
/** エンディングのあとでないときの文 */
export const SHARE_TEXT = '犯人が、探偵を育てるミステリーADV、遊んでます！';

/** 見たエンディング（App.tsx の Seen と同じ） */
export type ShareEnding = 'true' | 'kiryu' | 'kamishiro' | 'tsukishiro' | 'bad' | 'mad' | 'nothing';
/** ポストとカードに出す、エンディングの呼び名（記録の名前 ENDING_NAME に合わせる） */
export const ENDING_SHARE: Record<ShareEnding, string> = {
  true: 'TRUEエンディング「三人の答え」',
  kiryu: '「霧生の答え」エンディング',
  kamishiro: '「雨宮の答え」エンディング',
  tsukishiro: '「月城の答え」エンディング',
  bad: 'BADエンディング',
  mad: '狂人エンディング',
  nothing: 'なにもしないエンディング',
};
export const endingShareText = (e: ShareEnding) => `${ENDING_SHARE[e]}を見ました！`;

/** X のポスト画面を開く URL */
export function postUrl(text: string): string {
  return `https://x.com/intent/post?${new URLSearchParams({ text: `${text}\n#${SHARE_TAG}\n${SHARE_URL}` })}`;
}

/** X のロゴ（ボタンの頭） */
function XLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function ShareBox({ ended }: { ended: ShareEnding | null }) {
  const [hide, setHide] = useState(false);
  const card = ended && !hide;
  return (
    <div className={`tt-share${card ? ' big' : ''}`}>
      {card && (
        <div className="tt-share-card" role="status">
          <small>ENDING</small>
          <p>{endingShareText(ended)}</p>
          <button type="button" className="tt-share-close" aria-label="閉じる" data-sfx="back" onClick={() => setHide(true)}>
            ×
          </button>
        </div>
      )}
      <a className="tt-share-btn" href={postUrl(ended ? endingShareText(ended) : SHARE_TEXT)} target="_blank" rel="noopener noreferrer" data-sfx="open">
        <XLogo />
        <span>{card ? 'ポストする' : 'ポスト'}</span>
      </a>
    </div>
  );
}
