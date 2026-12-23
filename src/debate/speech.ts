/**
 * 長い文を、画面に出すときだけ2つに分ける（12/23 本人「トゥルーエンドの氷室の独白、文章の長いやつは2回に分けてほしい」）。
 * 30文字以上の文で、前と後がどちらも8文字以上になる「。」のうち、まん中にいちばん近いところで分ける。
 * そういう「。」がないときは、まん中に近い「、」で分ける（例:「20時半です。離れに入っても、／あの人は、ふり向きもしませんでした」）。
 * 文と声はそのまま（Debate.tsx: 声は1つのまま流して、声が後半にさしかかったら、後半の文字を出す）
 */
export function splitLong(text: string): [string, string] | null {
  const ch = [...text];
  if (ch.length < 30) return null;
  const at = (mark: string) => {
    let best = -1;
    ch.forEach((c, i) => {
      if (c !== mark || i + 1 < 8 || ch.length - (i + 1) < 8) return;
      if (best < 0 || Math.abs(i + 1 - ch.length / 2) < Math.abs(best + 1 - ch.length / 2)) best = i;
    });
    return best;
  };
  const i = at('。') >= 0 ? at('。') : at('、');
  return i < 0 ? null : [ch.slice(0, i + 1).join(''), ch.slice(i + 1).join('')];
}
