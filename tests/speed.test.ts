/**
 * 速さ（12/23 本人「討論パート、紙芝居、探索パートすべて 1.2倍、1.5倍、2倍、4倍速を選べるようにして欲しい」）。
 * 設定は src/ui/settings.ts（speed）、ボタンは src/ui/SpeedButton.tsx（紙芝居のフッターと、右下の SystemBar）
 */
import { afterEach, describe, expect, it } from 'vitest';
import { SPEEDS, bySpeed, getSettings, nextSpeed, setSettings, speedLabel, speedNow } from '../src/ui/settings';
import { coverMs, revealMs } from '../src/ui/Transition';
import { COVER_MS, REVEAL_MS } from '../src/story/transitions';

afterEach(() => setSettings({ speed: 1 }));

describe('速さ', () => {
  it('選べるのは ×1・×1.2・×1.5・×2・×4。はじめは ×1', () => {
    expect([...SPEEDS]).toEqual([1, 1.2, 1.5, 2, 4]);
    expect(getSettings().speed).toBe(1);
    expect(speedLabel(1.5)).toBe('×1.5');
  });
  it('ボタンを押すたびに ×1 → ×1.2 → ×1.5 → ×2 → ×4 → ×1', () => {
    const seen = [1];
    for (let i = 0; i < 5; i++) seen.push(nextSpeed(seen.at(-1)!));
    expect(seen).toEqual([1, 1.2, 1.5, 2, 4, 1]);
  });
  it('おかしな値（前の版の設定・手でいじった値）は ×1 にもどす', () => {
    setSettings({ speed: 3 });
    expect(speedNow()).toBe(1);
    setSettings({ speed: Number.NaN });
    expect(speedNow()).toBe(1);
  });
  it('待ちの時間は、速さで割る（×4 なら 4分の1）', () => {
    setSettings({ speed: 4 });
    expect(bySpeed(2000)).toBe(500);
    setSettings({ speed: 1.5 });
    expect(bySpeed(900)).toBeCloseTo(600);
  });
  it('場面の切りかえの演出（紙芝居・討論のブラウン管・赤い糸）も、速さで短くなる', () => {
    setSettings({ speed: 2 });
    expect(coverMs('zaza')).toBeCloseTo(COVER_MS.zaza / 2);
    expect(revealMs('thread')).toBeCloseTo(REVEAL_MS.thread / 2);
    expect(coverMs('cut')).toBe(0);
  });
});
