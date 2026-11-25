/**
 * プロローグのあとのタイトル回収。
 * 暗転 → 黒い画面に白い明朝の文字が、フェードなしの「カット」で切りかわって出る → 全部そろってタイトル。
 * （古いドラマのオープニングのような、ばっさりしたカット割りのオマージュ）
 * クリックで先へ。放っておいても進む。
 */
import { useEffect, useRef, useState } from 'react';

export const GAME_TITLE = '本物の名探偵の育て方';

/** せまい画面では「本物の名探偵の／育て方」で折り返す */
export function TitleText() {
  return (
    <>
      <span className="nobr">本物の名探偵の</span>
      <span className="nobr">育て方</span>
    </>
  );
}

/** 出す順番と時刻（ms）。big = 1語ずつ大きく、full = 全部 */
const CUTS: { at: number; kind: 'black' | 'word' | 'full'; text?: string }[] = [
  { at: 0, kind: 'black' },
  { at: 1100, kind: 'word', text: '本物の' },
  { at: 1750, kind: 'word', text: '名探偵の' },
  { at: 2400, kind: 'word', text: '育て方' },
  { at: 3300, kind: 'black' },
  { at: 3700, kind: 'full' },
];
const AUTO_NEXT_MS = 8000;

function soundOn(): boolean {
  try {
    return localStorage.getItem('smaho.sound') !== 'off';
  } catch {
    return true;
  }
}

export function TitleDrop({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timers = CUTS.map((c, k) =>
      setTimeout(() => {
        setI(k);
        if (c.kind !== 'black' && soundOn()) {
          const a = new Audio('../sfx/impact.mp3');
          a.volume = c.kind === 'full' ? 0.45 : 0.3;
          a.play().catch(() => {});
        }
      }, c.at),
    );
    timers.push(setTimeout(() => doneRef.current(), AUTO_NEXT_MS));
    return () => timers.forEach(clearTimeout);
  }, []);

  const cut = CUTS[i];
  // 全部そろうまではクリックしても進めない（演出を見てもらう）。そろったら次へ
  const click = () => {
    if (cut.kind === 'full') onDone();
  };

  return (
    <div className="td" onClick={click} role="dialog" aria-label={GAME_TITLE}>
      {cut.kind === 'word' && (
        <div key={i} className="td-word">
          {cut.text}
        </div>
      )}
      {cut.kind === 'full' && (
        <div className="td-full">
          <div className="td-title">
            <TitleText />
          </div>
          <div className="td-hint">クリックで次へ</div>
        </div>
      )}
    </div>
  );
}
