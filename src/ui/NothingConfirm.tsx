/**
 * プロローグで「なにもしない」を選んだときの確認（12/22 本人「しょうもない END」）。
 * 12/24 本人「なにもしないくどすぎるから、本当に何もしないですか？の確認だけでいいや」で、4回 → 1回に。
 * ボタンは「殴る」「なにもしない」（12/22 本人「はい・いいえだとわかりづらい。殴る・なにもしないでいこう」）。
 * なにもしない → なにもしないEND（エンディングと CG の全部開放は、12/24 本人「全部の CG とか解放もなしで」でやめた）。
 * 殴る → 確認を閉じて、そのまま殴る場面へ（ふつうの話にもどる）。
 * 出すのは App.tsx（真エンドを見た人だけ「なにもしない」が出る）
 */
import { toKanji } from '../story/kanji';

export const CONFIRM_TEXT = '本当に、なにもしないですか？';

export function NothingConfirm({ onHit, onGo }: { onHit: () => void; onGo: () => void }) {
  return (
    <div className="nt-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="確認">
      <div className="nt-box">
        <p>{toKanji(CONFIRM_TEXT)}</p>
        <div className="nt-btns">
          <button type="button" onClick={onHit}>
            殴る
          </button>
          <button type="button" onClick={onGo}>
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
