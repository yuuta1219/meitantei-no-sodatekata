import { describe, expect, it } from 'vitest';
import { CAFE, CHAPTER1, COURT_AFTER_MID, COURT_MIDPOINT, NEW_ENDINGS, OPENING, PROLOGUE, exploreScene } from '../src/story';
import { transFor, type TransKind } from '../src/story/transitions';
import type { StoryPage } from '../src/story/script';

/** そのページに入るときの演出（ページは、その中の文でさがす） */
const into = (pages: StoryPage[], text: string): TransKind => {
  const i = pages.findIndex((p) => p.lines.some((l) => l.text.includes(text)));
  expect(i, text).toBeGreaterThan(0);
  return transFor(pages[i - 1], pages[i]);
};
/** 演出ごとの数 */
const count = (pages: StoryPage[]) => {
  const n: Partial<Record<TransKind, number>> = {};
  for (let i = 1; i < pages.length; i++) {
    const k = transFor(pages[i - 1], pages[i]);
    n[k] = (n[k] ?? 0) + 1;
  }
  return n;
};

describe('場面がかわるときの演出', () => {
  it('配信に入る・配信が切れるところは、ブラウン管を消す演出（crt）', () => {
    expect(PROLOGUE.find((p) => p.tone === 'live')).toBeTruthy();
    const firstLive = PROLOGUE.findIndex((p) => p.tone === 'live');
    expect(transFor(PROLOGUE[firstLive - 1], PROLOGUE[firstLive])).toBe('crt');
    expect(into(PROLOGUE, '画面が、まっ黒になった')).toBe('crt');
  });

  it('妹の回想に入るところは、赤い糸（thread）', () => {
    // 殺した夜（20:30）は、12/22 からゲームの頭の開幕（回想ではない）。1章の回想は消した
    expect(CHAPTER1.some((p) => p.tone === 'memory')).toBe(false);
    // 2章 カフェ: 章の札（黒）のあと、ひなのの写真へ
    expect(transFor(CAFE[0], CAFE[1])).toBe('thread');
    // ケーキの箱: 確定のあと、写真へ
    const j = COURT_AFTER_MID.findIndex((p) => p.tone === 'memory');
    expect(transFor(COURT_AFTER_MID[j - 1], COURT_AFTER_MID[j])).toBe('thread');
  });

  it('開幕の、企画会議の思い出に入る・出るは、白く光る（flash。赤い糸は妹の回想だけ）', () => {
    const i = OPENING.findIndex((p) => p.img === 'op/cg-meeting');
    const j = OPENING.findLastIndex((p) => p.img === 'op/cg-meeting');
    expect(i).toBeGreaterThan(0);
    expect(transFor(OPENING[i - 1], OPENING[i])).toBe('flash');
    expect(transFor(OPENING[j], OPENING[j + 1])).toBe('flash');
  });

  it('開幕の黒いページ（「ゴッ」）は、黒く溶ける。開幕は「わたしは、そのために、この島に来た。」で終わって、タイトルロゴへ', () => {
    const black = OPENING.findIndex((p) => p.tone === 'black' && p.lines.some((l) => l.text === 'ゴッ。'));
    expect(black).toBeGreaterThan(0);
    expect(transFor(OPENING[black - 1], OPENING[black])).toBe('fade');
    expect(transFor(OPENING[black], OPENING[black + 1])).toBe('fade');
    expect(OPENING.at(-1)!.lines.at(-1)!.text).toBe('わたしは、そのために、この島に来た。');
  });

  it('黒田の話の回想（2章 ボタン）は、白く光る（flash）', () => {
    const i = COURT_MIDPOINT.findIndex((p) => p.tone === 'memory');
    expect(COURT_MIDPOINT[i].bg).toBe('bg/studio');
    expect(transFor(COURT_MIDPOINT[i - 1], COURT_MIDPOINT[i])).toBe('flash');
  });

  it('ひなのの昔の動画（探索1・エンディング）は、回想ではなく動画として、ブラウン管の演出', () => {
    const x = exploreScene('探索1 リビングの機械');
    const v = x.findIndex((p) => p.img === 'x/cg-clip');
    expect(transFor(x[v - 1], x[v])).toBe('crt');
    expect(transFor(x[v], x[v + 1])).toBe('crt');
    const e = NEW_ENDINGS.tsukishiro.findIndex((p) => p.img === 'end/cg-footage');
    expect(transFor(NEW_ENDINGS.tsukishiro[e - 1], NEW_ENDINGS.tsukishiro[e])).toBe('crt');
  });

  it('時刻の札で始まるページ（時間がとぶ）は、右から左へ黒が通りすぎる（wipe）', () => {
    expect(into(CHAPTER1, '21:56')).toBe('wipe');
  });

  it('ふつうの場所の切りかえは「ざざざっ」（zaza）がいちばん多い', () => {
    const n = count(PROLOGUE);
    expect(n.zaza ?? 0).toBeGreaterThan(3);
    // 玄関ホール → リビング
    expect(into(PROLOGUE, 'げ。お前、あのアンチ動画のやつか')).toBe('zaza');
  });
});
