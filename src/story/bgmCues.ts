/**
 * 紙芝居の、どのページから、どの曲にするか（12/21）。
 *
 * 1つの紙芝居（場面）ごとに、最初の曲（start）と、切りかえの合図（cues）を、出てくる順に書く。
 * 合図は「前の合図のページより後ろで、はじめて当てはまるページ」で鳴る（同じ条件のページがあとにまた出ても、もう鳴らない）。
 * 曲の名前に 'none' と書くと、曲を止める。
 * 条件は、ページの背景・一枚絵・色か、そのページの文。台本を直して合図が見つからなくなったら tests/bgm.test.ts が落ちる。
 * 曲の名前と、まだ無い曲の代わりは bgm.ts。探索の地図・討論・タイトル・ED は、それぞれの画面で鳴らす。
 */
import type { StoryPage } from './script';

export type Cue = { bgm: string; at: (p: StoryPage) => boolean };
export type BgmPlan = { start?: string; cues?: Cue[] };

const bg = (name: string) => (p: StoryPage) => p.bg === `bg/${name}`;
const img = (name: string) => (p: StoryPage) => p.img === name;
const tone = (name: string) => (p: StoryPage) => p.tone === name;
const says = (text: string) => (p: StoryPage) => p.lines.some((l) => l.text.includes(text));

/** 場面ごとの曲。名前は App.tsx の画面の名前 */
export const BGM_PLAN: Record<string, BgmPlan> = {
  // 開幕: 氷室の曲 → 殴ったところで止める（このあと、タイトルロゴは音だけ。プロローグで島の曲）
  opening: {
    start: 'himuro-theme',
    cues: [{ at: says('声も出さずに、その場に倒れた'), bgm: 'none' }],
  },
  // プロローグ: 昼の島（桟橋だけ）→ 館の中（昼）→ 夕方のテラス → 夕食 → 夜のリビング → 配信 → 事件
  // 12/21 本人「プロローグずっとトロピカルやん。桟橋から館に入るまでを、これでいい」
  // 12/23 本人「金庫開けた後は自由行動」: 金庫まで（prologue）→ 探索「自由行動」（地図は mansion-day、テラスの場面は dusk-terrace。src/game/explore.ts）→ 夕食から（prologue2）
  prologue: {
    start: 'island-day',
    cues: [{ at: bg('hall'), bgm: 'mansion-day' }],
  },
  // 1章の 20:30 の探索で、離れを選んだときの殺す場面（12/23 本人「プロローグと途中で2回やる」）: 開幕と同じく、殴ったところで止める
  kill: {
    start: 'himuro-theme',
    cues: [{ at: says('声も出さずに、その場に倒れた'), bgm: 'none' }],
  },
  prologue2: {
    start: 'dinner',
    cues: [
      { at: bg('living-night'), bgm: 'night-calm' },
      { at: tone('live'), bgm: 'live-stream' },
      { at: img('ep1/cg-masked'), bgm: 'incident' },
    ],
  },
  // 1章: 入ってすぐから search-night（配信が切れたあと → 離れへ走る）→ 地下室 → リビング（だまりこむ）→ やにかわの推理 → 氷室の回想・頭をかかえる
  // 12/21 本人「1章はいってすぐ、BGM はミナトをさがせ！のやつでいい」
  // 1章 ページ44〜60 は、練習の討論「やにかわの推理」（討論の画面で yanikawa-theory を鳴らす。12/22 本編に入れた）。紙芝居は、その前（chapter1）とあと（chapter1b）
  // 12/23: 離れにミナトがいない（chapter1）→ 探索「ミナトさがし」（地図も search-night）→ 厨房のふたから（chapter1m）
  chapter1: { start: 'search-night' },
  chapter1m: {
    start: 'search-night',
    cues: [
      { at: bg('basement'), bgm: 'basement' },
      { at: bg('living-night'), bgm: 'night-calm' },
    ],
  },
  // 討論のあと（1章 ページ61〜）: やにかわの推理の曲のまま → 氷室が頭をかかえる（「ちがう。あの人を殴ったのは、わたしだ」）で氷室の曲。
  // 20:30 の回想は、12/22 に消した（ゲームの頭の開幕と同じ話になるため。本人）
  chapter1b: {
    start: 'yanikawa-theory',
    cues: [{ at: img('c1/cg-himuro-head'), bgm: 'himuro-theme' }],
  },
  // 2章 カフェ（ひなのの思い出）
  cafe: { start: 'memory' },
  // 探索の入り（このあと地図。地図でも同じ曲が続く）
  x1in: { start: 'explore' },
  x2in: { start: 'explore' },
  // 2章 ボタン（真相に近づく）→ 選択
  midpoint: {
    start: 'truth-approach',
    cues: [{ at: says('みんなが、リビングへもどっていく'), bgm: 'choice' }],
  },
  // 「自供する」のバッドエンド
  madend: { start: 'bad-end' },
  // 確定 → ケーキの箱（回想）
  // なにもしないEND（12/22）: 氷室の曲のまま → 配信（ドッキリのネタばらし・引退）→ 配信が終わって、ミナトが入ってくると曲が止まる（氷室が言う）→ 泣きくずれる → 朝の桟橋（1億円）
  nothing: {
    start: 'himuro-theme',
    cues: [
      { at: tone('live'), bgm: 'live-stream' },
      { at: says('いやー、おつかれ'), bgm: 'none' },
      // 泣きくずれる → 月城に背中をさすってもらいながら、氷室が ひなの のことを話しだす（回想の写真）
      { at: img('nt/cg-comfort'), bgm: 'answer' },
      { at: says('ケーキが、好きな子でした'), bgm: 'memory' },
      // 月城「悪いこと、しなくてよかったんですよ」で、氷室が泣く
      { at: says('悪いこと、しなくてよかったんですよ'), bgm: 'answer' },
      { at: bg('pier-dawn'), bgm: 'dawn' },
    ],
  },
  aftermid: {
    start: 'night-calm',
    cues: [{ at: img('c2/cg-edit-photo'), bgm: 'memory' }],
  },
  // エンディング: 答え合わせ → 朝の桟橋
  'ending:kiryu': { start: 'answer', cues: [{ at: bg('pier-dawn'), bgm: 'dawn' }] },
  'ending:kamishiro': { start: 'answer', cues: [{ at: bg('pier-dawn'), bgm: 'dawn' }] },
  'ending:tsukishiro': { start: 'answer', cues: [{ at: bg('pier-dawn'), bgm: 'dawn' }] },
  // 真エンド: 答え合わせ → 氷室が笑いだす（53〜62ページ。本人が作った「The Laughing Waltz」）→ ミナトが生きていた（answer と同じ曲）→ 朝の桟橋。このあと ED の動画
  // 12/21 本人「氷室が笑うシーン、こわい BGM」
  'ending:true': {
    start: 'answer',
    cues: [
      { at: (p) => p.sprites?.['氷室'] === 'himuro-laugh', bgm: 'himuro-laugh' },
      { at: img('end/cg-pulse'), bgm: 'true-confession' },
      { at: bg('pier-dawn'), bgm: 'dawn' },
    ],
  },
  // 真エンドの、最後の討論のあと（霧生「それはどうですかね」から）。討論の中で氷室が笑いだしてからの曲（himuro-laugh）のまま続ける
  'ending:true2': {
    start: 'himuro-laugh',
    cues: [
      { at: img('end/cg-pulse'), bgm: 'true-confession' },
      { at: bg('pier-dawn'), bgm: 'dawn' },
    ],
  },
  // 真エンドの最後のページ「TRUE END」（ED の動画のあと）は、曲なし
  trueend: { start: 'none' },
  // 船エンド（時間切れ・0人）
  'ending:bad': { start: 'ship-end' },
};

/** ページごとの曲（undefined = 変えない）。合図が鳴るページと、最初のページにだけ名前が入る */
export function bgmByPage(plan: BgmPlan | undefined, pages: StoryPage[]): (string | undefined)[] {
  const out: (string | undefined)[] = pages.map(() => undefined);
  if (!plan) return out;
  if (plan.start && pages.length) out[0] = plan.start;
  let from = 0;
  for (const c of plan.cues ?? []) {
    const i = pages.findIndex((p, k) => k >= from && c.at(p));
    // 見つからない合図はとばす（ED の確認用に、真エンドの途中のページから始めたときなど）。全部の合図があるかは tests/bgm.test.ts
    if (i < 0) continue;
    out[i] = c.bgm;
    from = i + 1;
  }
  return out;
}

/** そのページで鳴っているはずの曲（途中のページから始めたとき用。前のページの合図をさかのぼる） */
export function bgmAt(plan: BgmPlan | undefined, pages: StoryPage[], idx: number): string | undefined {
  const by = bgmByPage(plan, pages);
  for (let i = Math.min(idx, by.length - 1); i >= 0; i--) if (by[i]) return by[i];
  return undefined;
}
