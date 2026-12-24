/**
 * 記録（タイトルの「記録」。12/22 本人「ED 一覧と、見つけた CG が見れる。そのときの説明。ED はクリックでロードできてもいい」）。
 * - CG: ゲームで出てくる一枚絵を、出てくる順にならべる（同じ絵は、はじめて出たところだけ）。説明は、そのページの文
 * - 見つけた CG は localStorage の smaho.cg に残す（紙芝居がページを出すたびに markCg）
 * - この仕組みを入れる前に遊んだ人のために、見たエンディングから、通ったはずの章の CG を見つけたことにする（backfill。1回だけ）
 * 画面は src/ui/Records.tsx
 */
import { useSyncExternalStore } from 'react';
import { CAFE, CHAPTER1_AFTER, CHAPTER1_SEARCH_AFTER, CHAPTER1_SEARCH_BEFORE, COURT_AFTER_MID, COURT_MIDPOINT, MAD_END, NEW_ENDINGS, NOTHING_END, OPENING, PROLOGUE_AFTER, PROLOGUE_BEFORE, exploreScene } from './index';
import { SPOTS, EXPLORE_NAME, type ExploreId } from '../game/explore';
import { D0_ROUNDS } from '../debate/debate0';
import type { StoryPage } from './script';

/** 絵のパス（public/ からの。例 story/c1/cg-cctv.jpg）→ CG の名前（c1/cg-cctv） */
export const cgKey = (path: string): string => path.replace(/^story\//, '').replace(/\.(jpg|webp|png)$/, '');
/**
 * 練習の討論「やにかわの推理」（1章のまん中）で出る記録の絵。紙芝居のページの形にして、CG の一覧に入れる。
 * 討論の画面（Debate.tsx）が記録を出すと markCg する
 */
const D0_CG: StoryPage[] = D0_ROUNDS.flatMap((r) => [...(r.given ?? []), ...(r.insightLines ?? [])])
  .filter((l) => l.kind === 'record' && l.img)
  .map((l) => ({ img: cgKey(l.img!), lines: [{ who: 'ナレーション', text: l.stamp ? `${l.text}（${l.stamp}）` : l.text }] }));

export interface CgEntry {
  key: string;
  /** どこで出たか（「1章」「探索2 離れ」など） */
  where: string;
  /** そのページの文（コメントの行はのぞく。4行まで） */
  lines: { who?: string; text: string }[];
}

const exploreTitles = (x: ExploreId) => [
  `${EXPLORE_NAME[x]} 入り`,
  ...SPOTS.filter((s) => s.x === x).flatMap((s) => ['', ' 気づいた', ' だめ1', ' だめ2'].map((t) => `${EXPLORE_NAME[x]} ${s.place}${t}`)),
];

/** ゲームの流れの順の、場面のまとまり（名前と、ページ） */
const SECTIONS: { name: string; group: string; pages: StoryPage[] }[] = [
  { name: 'プロローグ', group: 'main', pages: OPENING },
  // 1章: 金庫まで → 自由行動（テラス・中庭の一枚絵）→ 夕食から。2章: 離れ → ミナトさがし → 厨房のふたから（12/23）
  { name: '1章', group: 'main', pages: PROLOGUE_BEFORE },
  ...exploreTitles('free').map((t) => ({ name: '1章', group: 'main', pages: exploreScene(t) })),
  { name: '1章', group: 'main', pages: PROLOGUE_AFTER },
  { name: '2章', group: 'main', pages: CHAPTER1_SEARCH_BEFORE },
  ...exploreTitles('search').map((t) => ({ name: '2章', group: 'main', pages: exploreScene(t) })),
  { name: '2章', group: 'main', pages: CHAPTER1_SEARCH_AFTER },
  { name: '2章', group: 'main', pages: D0_CG },
  { name: '2章', group: 'main', pages: CHAPTER1_AFTER },
  { name: '3章 カフェ', group: 'main', pages: CAFE },
  ...exploreTitles('x1').map((t) => ({ name: t, group: 'x1', pages: exploreScene(t) })),
  { name: '3章 ボタン', group: 'mid', pages: COURT_MIDPOINT },
  { name: '狂人END', group: 'mad', pages: MAD_END },
  { name: '3章 確定・ケーキの箱', group: 'mid2', pages: COURT_AFTER_MID },
  ...exploreTitles('x2').map((t) => ({ name: t, group: 'x2', pages: exploreScene(t) })),
  { name: '霧生の答え', group: 'end:kiryu', pages: NEW_ENDINGS.kiryu },
  { name: '雨宮の答え', group: 'end:kamishiro', pages: NEW_ENDINGS.kamishiro },
  { name: '月城の答え', group: 'end:tsukishiro', pages: NEW_ENDINGS.tsukishiro },
  { name: '三人の答え', group: 'end:true', pages: NEW_ENDINGS.true },
  { name: '船', group: 'end:bad', pages: NEW_ENDINGS.bad },
  // なにもしないEND（12/22。なぐさめの場面の絵 nt/cg-comfort）
  { name: 'なにもしないEND', group: 'end:nothing', pages: NOTHING_END },
];

const isCg = (img?: string): img is string => !!img && !img.startsWith('bg/');

/** 出てくる順の CG（同じ絵は、はじめて出たところだけ） */
export const ALL_CG: (CgEntry & { group: string })[] = (() => {
  const seen = new Set<string>();
  const out: (CgEntry & { group: string })[] = [];
  for (const s of SECTIONS)
    for (const p of s.pages) {
      if (!isCg(p.img) || seen.has(p.img)) continue;
      seen.add(p.img);
      out.push({
        key: p.img,
        where: s.name.replace(/ (気づいた|だめ\d)$/, ''),
        group: s.group,
        lines: p.lines.filter((l) => l.who !== 'コメント' && l.who !== '').slice(0, 4).map((l) => ({ who: l.who === 'ナレーション' ? undefined : l.who, text: l.text })),
      });
    }
  return out;
})();

// ---------------------------------------------------------------- 見つけた CG
const KEY = 'smaho.cg';
let found: string[] | null = null;
const listeners = new Set<() => void>();
function all(): string[] {
  if (found) return found;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    found = Array.isArray(v) ? v : [];
  } catch {
    found = [];
  }
  return found;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(all()));
  } catch {
    /* 残せなくても遊べる */
  }
  listeners.forEach((f) => f());
}
/** 全部の CG を見つけたことにする（/play/?go=all。なにもしないEND での開放は 12/24 本人「全部の CG とか解放もなしで」でやめた） */
export function unlockAllCg(): void {
  found = [...new Set([...all(), ...ALL_CG.map((c) => c.key)])];
  save();
}
/** 紙芝居が一枚絵のページを出したとき */
export function markCg(img: string | undefined): void {
  if (!isCg(img) || all().includes(img)) return;
  found = [...all(), img];
  save();
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const useFoundCg = (): string[] => useSyncExternalStore(subscribe, all, all);

/**
 * この仕組みを入れる前に遊んだ人のために（1回だけ）: 見たエンディングから、通ったはずの場面の CG を見つけたことにする。
 * 探索の場所ごとの CG は、行ったかどうかわからないので入れない
 */
export function backfillCg(endings: string[]): void {
  try {
    if (localStorage.getItem(`${KEY}.bf`)) return;
    localStorage.setItem(`${KEY}.bf`, '1');
  } catch {
    return;
  }
  const groups = new Set<string>();
  const story = ['true', 'kiryu', 'kamishiro', 'tsukishiro'];
  if (endings.some((e) => story.includes(e))) ['main', 'mid', 'mid2'].forEach((g) => groups.add(g));
  if (endings.includes('mad')) ['main', 'mid', 'mad'].forEach((g) => groups.add(g));
  if (endings.includes('bad')) groups.add('main');
  for (const e of endings) groups.add(`end:${e}`);
  const add = ALL_CG.filter((c) => groups.has(c.group)).map((c) => c.key);
  if (!add.length) return;
  found = [...new Set([...all(), ...add])];
  save();
}
