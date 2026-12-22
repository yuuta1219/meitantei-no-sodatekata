/**
 * 速さのボタン（12/23 本人「討論パート、紙芝居、探索パートすべて 1.2倍、1.5倍、2倍、4倍速を選べるように」）。
 * 押すたびに ×1 → ×1.2 → ×1.5 → ×2 → ×4 → ×1。紙芝居のフッター（Kamishibai.tsx）と、紙芝居の無い画面の右下（SystemBar）に出す。設定パネルでも選べる
 */
import { nextSpeed, setSettings, speedLabel, speedNow, useSettings } from './settings';

export function SpeedButton({ className }: { className?: string }) {
  useSettings();
  const v = speedNow();
  return (
    <button
      type="button"
      className={`${className ?? ''}${v !== 1 ? ' on' : ''}`.trim()}
      data-sfx="toggle"
      title="速さを変える（声・文字・待ち・演出）。押すたびに ×1 → ×1.2 → ×1.5 → ×2 → ×4"
      onClick={(e) => {
        e.stopPropagation();
        setSettings({ speed: nextSpeed(v) });
      }}
    >
      速さ{speedLabel(v)}
    </button>
  );
}
