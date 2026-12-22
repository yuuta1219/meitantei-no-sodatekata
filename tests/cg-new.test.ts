/**
 * 12/22 に足した一枚絵（本人「CG すくないから、もっとふやしていいよ。二十枚ぐらい」。もとの絵は art/cg2/、頼み方は art/cg2/PROMPT.md）。
 * - 絵のファイルがあって、記録（タイトルの「記録」の CG）に入る
 * - 一枚絵は、文がそこまで来てから出す（12/22 本人「階段のシーンで、ミナトがまだおりてきてないのに表示されてる」）。
 *   絵が出る最初のページの、最初の行に、絵にうつっているものが出てくる
 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTER1, COURT_MIDPOINT, MAD_END, NEW_ENDINGS, NOTHING_END, OPENING, PROLOGUE, exploreScene } from '../src/story';
import { ALL_CG } from '../src/story/gallery';
import type { StoryPage } from '../src/story/script';

/** 絵 → その絵が出る最初のページの、最初の行（【中央】の札はのぞく）にある言葉 */
const NEW_CG: Record<string, string> = {
  'op/cg-sand-walk': '砂',
  'ep1/cg-minato-stairs': 'ミナト',
  'ep1/cg-tarot': 'タロット',
  'c1/cg-glove-drop': '手袋',
  'c1/cg-empty-studio': 'いなかった',
  'c1/cg-lockup': '放せ',
  'x/cg-bolt': '鉄',
  'c2/cg-rehearsal': 'ミナト',
  'c2/cg-choice': 'リビング',
  'c2/cg-blanket': '毛布',
  'x/cg-shoes': '靴',
  'end/cg-stretcher': '担架',
  'end/cg-amamiya-pier': '雨宮',
  'end/cg-tsukishiro-pier': '月城',
  'end/cg-three': '3人',
  'end/cg-kuroda-screen': '黒田',
  'end/cg-letter': '紙',
  'end/cg-bad-pier': '船',
  'nt/cg-collar': '胸ぐら',
  'nt/cg-envelope': '封筒',
};

const ALL: StoryPage[] = [
  ...OPENING,
  ...PROLOGUE,
  ...CHAPTER1,
  ...COURT_MIDPOINT,
  ...MAD_END,
  ...Object.values(NEW_ENDINGS).flat(),
  ...NOTHING_END,
  ...exploreScene('探索1 地下の廊下 気づいた'),
  ...exploreScene('探索2 玄関 気づいた'),
];

describe('12/22 に足した一枚絵', () => {
  it('20枚とも、台本で使っていて、絵のファイルがあり、記録の CG に入る', () => {
    expect(Object.keys(NEW_CG)).toHaveLength(20);
    for (const key of Object.keys(NEW_CG)) {
      expect(ALL.some((p) => p.img === key), key).toBe(true);
      expect(existsSync(`public/story/${key}.jpg`), key).toBe(true);
      expect(ALL_CG.some((c) => c.key === key), key).toBe(true);
    }
  });

  it('絵は、文がそこまで来てから出す（その絵の最初のページの、最初の行に、絵の中身が出てくる）', () => {
    for (const [key, word] of Object.entries(NEW_CG)) {
      const p = ALL.find((pg) => pg.img === key)!;
      const first = p.lines.find((l) => l.who !== undefined);
      expect(first?.text, key).toContain(word);
    }
  });

  it('階段のページは2つに分ける: 玄関に入ったところはミナトなし、かけおりてくるところから一枚絵', () => {
    const i = PROLOGUE.findIndex((p) => p.img === 'ep1/cg-minato-stairs');
    expect(PROLOGUE[i - 1].bg).toBe('bg/hall');
    expect(PROLOGUE[i - 1].img).toBeUndefined();
    expect(PROLOGUE[i - 1].lines.some((l) => l.text.includes('ミナト'))).toBe(false);
  });
});
