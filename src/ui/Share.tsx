/**
 * X にポストするボタン（12/25 本人「ED クリア後に /play にもどるじゃん？その度に＋ play の右端に X のツイートリンクほしい。
 * ツイートは #名探偵の育て方 がつくように。ED の場合は〇〇エンディングを見ました！にして」）。
 * - タイトル画面の右下（スマホの縦は右上）にいつも出す。ふだんの文は SHARE_TEXT
 * - エンディングのあとにタイトルへもどったときは、上に「〇〇エンディングを見ました！」のカードを出し、ボタンもその文でポストする
 *   （記録から見なおしたエンディングも同じ。タイトルを出ると消える）
 * ポストの文: 文・ハッシュタグ・LP の URL を、それぞれ1行に（X の intent に url を別にわたすと、つなぎ方が X まかせになるので、本文に入れる）
 * クリスマス企画（12/25 本人。感想を #名探偵の育てかた でポスト → 抽選、しめきり 1/3 23:59）: しめきりまでは、タイトルのボタンの上に「クリスマス企画中！」の札、
 * エンディングのカードに「このままポストで応募できます」を出す（本人「エンディングを見ました！だけのポストも数えていい。ランダム企画だから」）。しめきりを過ぎたら、日付で自動で消える
 */
import { useState } from 'react';

/** ハッシュタグ（# なし）。12/25 に「育て方」で作ったが、クリスマス企画のタグ（#名探偵の育てかた）にそろえた。ゲームの名前と同じ */
export const SHARE_TAG = '名探偵の育てかた';
/** クリスマス企画のしめきり（2027/1/3 23:59:59 日本時間）。これを過ぎたら、札とカードの1行を出さない */
export const CAMPAIGN_END = Date.parse('2027-01-03T23:59:59+09:00');
/** 企画のポスト（きまりはリプ欄。12/25 本人）。空にすると、札は押せない */
export const CAMPAIGN_URL = 'https://x.com/yanikawa_ch/status/2136247468635697168';
export const campaignOn = (now = Date.now()) => now <= CAMPAIGN_END;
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

/** プレゼントの箱（クリスマス企画の札） */
function Gift() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <rect x="3.5" y="8" width="17" height="4" />
      <path d="M5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8C10.6 4.6 6.6 4 6.6 6.3 6.6 8 9.5 8 12 8zM12 8c1.4-3.4 5.4-4 5.4-1.7C17.4 8 14.5 8 12 8z" />
    </svg>
  );
}

/** タイトルの「クリスマス企画中！」の札。企画のポストの URL があれば、押すとそれを開く */
function CampaignBadge() {
  const body = (
    <>
      <Gift />
      <span>
        <b>クリスマス企画中！</b>
        <small>ポストで抽選プレゼント・1/3 まで</small>
      </span>
    </>
  );
  return CAMPAIGN_URL ? (
    <a className="tt-camp" href={CAMPAIGN_URL} target="_blank" rel="noopener noreferrer" data-sfx="open">
      {body}
    </a>
  ) : (
    <div className="tt-camp">{body}</div>
  );
}

export function ShareBox({ ended }: { ended: ShareEnding | null }) {
  const [hide, setHide] = useState(false);
  const card = ended && !hide;
  const camp = campaignOn();
  return (
    <div className={`tt-share${card ? ' big' : ''}`}>
      {camp && !card && <CampaignBadge />}
      {card && (
        <div className="tt-share-card" role="status">
          <small>ENDING</small>
          <p>{endingShareText(ended)}</p>
          {camp && (
            <p className="tt-share-cp">
              <Gift />
              <span>
                <span>1/3 まで、クリスマス企画中！</span>
                <span>このままポストで応募できます</span>
              </span>
            </p>
          )}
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
