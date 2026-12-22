/**
 * プロローグで「なにもしない」を選んだときの、4回の確認（12/22 本人「しょうもない END」）。
 * ボタンは「殴る」「なにもしない」（12/22 本人「はい・いいえだとわかりづらい。殴る・なにもしないでいこう」）。
 * なにもしない → 次の確認へ。4回ぬけると、なにもしないEND（3回目で言ったとおり、エンディングと CG を全部開放する）。
 * 殴る → 確認を閉じて、そのまま殴る場面へ（ふつうの話にもどる）。
 * 出すのは App.tsx（真エンドを見た人だけ「なにもしない」が出る）
 */
import { useState } from 'react';
import { toKanji } from '../story/kanji';

interface Step {
  text: string[];
  note?: string;
}
export const STEPS: Step[] = [
  { text: ['本当に、なにもしませんか？'] },
  { text: ['なにもしないと、ゲームとして面白くないですけど……', 'ほんとうに、なにもしないんですか？'] },
  { text: ['わかりました。あなた、つまんない人ですね。', '早く、ストーリーを進めたらどうですか？', 'それでも「なにもしない」を選ぶなら、エンディングと CG を、全部開放しますよ？　いいんですか？'] },
  {
    text: ['これが、最後の確認ですよ。', '本当に、なにもしませんか？'],
    note: '「なにもしない」を選んだ場合、本当に何も起こりません。完全にネタバレを含むエンディングが再生されます。ほんとうによろしいですか？（クリア後の開放をおすすめします）',
  },
];

export function NothingConfirm({ onHit, onGo }: { onHit: () => void; onGo: () => void }) {
  const [i, setI] = useState(0);
  const st = STEPS[i];
  const nothing = () => (i + 1 < STEPS.length ? setI(i + 1) : onGo());
  return (
    <div className="nt-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="確認">
      <div className="nt-box" key={i}>
        <small className="nt-step">確認 {i + 1} / {STEPS.length}</small>
        {st.text.map((t) => (
          <p key={t}>{toKanji(t)}</p>
        ))}
        {st.note && <p className="nt-note">※ {toKanji(st.note)}</p>}
        <div className="nt-btns">
          <button type="button" onClick={onHit}>
            殴る
          </button>
          <button type="button" onClick={nothing}>
            何もしない
          </button>
        </div>
      </div>
    </div>
  );
}

/** 真エンドを見たら出す知らせ（タイトル画面に、1回だけ） */
export function SecretNotice({ onClose }: { onClose: () => void }) {
  return (
    <div className="nt-modal" onClick={onClose} role="dialog" aria-label="お知らせ">
      <div className="nt-box nt-notice">
        <small className="nt-step">TRUE END クリア</small>
        <p className="nt-big">特殊エンディングが、解放されました</p>
        <p className="nt-note">プロローグで、選べることが、一つ増えています</p>
        <div className="nt-btns">
          <button type="button" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
