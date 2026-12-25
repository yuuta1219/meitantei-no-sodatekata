/** 台本（story/*.txt）を読みこむ。台本は本人がそのまま書き換えられるテキストファイル */
import ep1 from '../../story/ep1.txt?raw';
import night from '../../story/night.txt?raw';
import endings from '../../story/endings.txt?raw';
import explore from '../../story/explore.txt?raw';
import courtFix from '../../story/court-fix.txt?raw';
import opening from '../../story/opening.txt?raw';
import nothing from '../../story/nothing.txt?raw';
import { parseScript, type StoryPage } from './script';

const EP1 = parseScript(ep1);
/** 開幕（ゲームのいちばん最初。20時30分、氷室がミナトを殴る。12/22 本人）。このあとタイトルロゴ → プロローグ。台本は story/opening.txt */
export const OPENING: StoryPage[] = parseScript(opening).prologue;
/** なにもしないEND（プロローグで「なにもしない」→ 1回の確認のあと。真エンドを見た人だけ。12/22 本人「しょうもない END」）。台本は story/nothing.txt */
export const NOTHING_END: StoryPage[] = parseScript(nothing).prologue;
export const PROLOGUE: StoryPage[] = EP1.prologue;
/** 1章（配信が止まったあと 〜 迷推理 〜「育てなきゃ」）。台本の「## チャプター1」 */
export const CHAPTER1: StoryPage[] = EP1.chapters[0]?.before ?? [];
/**
 * 1章 ページ42〜58（やにかわの推理）は、ゲームでは練習の討論「やにかわの推理」で遊ぶ（12/22 本人「本編に入れて」。src/debate/debate0.ts）。
 * ゲームの1章は、討論の前（ページ1〜41）と、討論のあと（ページ59〜）に分ける。ページの文で場所を見つける
 */
const pageWith = (text: string) => CHAPTER1.findIndex((p) => p.lines.some((l) => l.text.includes(text)));
const D0_FROM = pageWith('いちばんいいソファにすわった');
const D0_TO = pageWith('リハーサルを手伝うように言われて、そのときにミナトくんを殺した');
/** 1章のうち、討論で遊ぶページ（CHAPTER1 の番号。from から to の前まで） */
export const CHAPTER1_DEBATE = { from: D0_FROM, to: D0_TO };
export const CHAPTER1_BEFORE: StoryPage[] = CHAPTER1.slice(0, D0_FROM);
export const CHAPTER1_AFTER: StoryPage[] = CHAPTER1.slice(D0_TO);
/**
 * 12/23 本人「ミナトのいるはずの離れ開けても、いないやんけーってなる。そこも探索パートにして」: 1章（画面の2章）の討論の前を、さらに2つに分ける。
 * 霧生「では、手分けして、もう一度、館の中を見ましょう」のページまで（CHAPTER1_SEARCH_BEFORE）→ 探索「ミナトさがし」→ 厨房のふたのページから（CHAPTER1_SEARCH_AFTER）→ 練習の討論
 */
const SEARCH_AT = pageWith('厨房のすみの床に、四角いふたがあった');
export const CHAPTER1_SEARCH_BEFORE: StoryPage[] = CHAPTER1_BEFORE.slice(0, SEARCH_AT);
export const CHAPTER1_SEARCH_AFTER: StoryPage[] = CHAPTER1_BEFORE.slice(SEARCH_AT);
/**
 * 12/23 本人「金庫開けた後は自由行動」: プロローグ（画面の1章）を、ミナト「…夕食の18時まで、みんな自由にしてて！」のページまで（PROLOGUE_BEFORE）→
 * 探索「自由行動」→ 夕食から（PROLOGUE_AFTER）に分ける
 */
const FREE_AT = PROLOGUE.findIndex((p) => p.lines.some((l) => l.text.includes('みんな自由にしてて')));
export const PROLOGUE_BEFORE: StoryPage[] = PROLOGUE.slice(0, FREE_AT + 1);
export const PROLOGUE_AFTER: StoryPage[] = PROLOGUE.slice(FREE_AT + 1);
/**
 * 12/23 本人「プロローグと途中で2回やる」: 夕食から（PROLOGUE_AFTER）を、20:30 に氷室がリビングを出たところ（ページ31）で分けて、
 * 探索（kill。控室で合鍵を取る → 離れ → 殺す場面。src/game/explore.ts）をはさむ → 20:50 リビングにもどった（ページ32）から
 */
export const PROLOGUE_NIGHT_AT = PROLOGUE_AFTER.findIndex((p) => p.lines.some((l) => l.text === 'わたしは、リビングを出た。')) + 1;
export const PROLOGUE_EVENING: StoryPage[] = PROLOGUE_AFTER.slice(0, PROLOGUE_NIGHT_AT);
export const PROLOGUE_NIGHT: StoryPage[] = PROLOGUE_AFTER.slice(PROLOGUE_NIGHT_AT);
/**
 * 12/25 本人「食事シーンを入れかえて、にんじん消失事件」: 夕食から 20:30 まで（PROLOGUE_EVENING）を、ふたを開けて、やにかわの皿にだけにんじんがないページで分けて、
 * 小さな討論「にんじん消失事件」（src/debate/debaten.ts。App の dn）をはさむ → にんじんをのせなおすページ（にんじんの一枚絵）から（PROLOGUE_EVENING_B）
 */
export const DINNER_DEBATE_AT = PROLOGUE_EVENING.findIndex((p) => p.lines.some((l) => l.text === '……ぼくのにんじんが、ないね')) + 1;
export const PROLOGUE_DINNER: StoryPage[] = PROLOGUE_EVENING.slice(0, DINNER_DEBATE_AT);
export const PROLOGUE_EVENING_B: StoryPage[] = PROLOGUE_EVENING.slice(DINNER_DEBATE_AT);
/**
 * 12/25 本人が「序盤のけずり帳」で、1章（ep1 プロローグ）9ページと2章（ep1 1章）2ページを削った（X の感想「展開トロい」）。
 * 前のセーブはページの番号がずれるので、セーブに残した文（SaveData.text＝その行の頭40文字）で場所をさがしなおす（同じ文が2つあれば、もとの番号に近いほう）。
 * 見つからないとき（その行を削った・コメントの行で文がない）は番号のまま（ページの数をこえたら最後のページの頭）。
 * 12/23 に分けた夕食から（prologue2）の前のセーブは、そのつづき（12/25 に分けた prologue2b と、prologue3）もさがす
 */
const SAVE_PAGES: Record<string, StoryPage[]> = {
  prologue: PROLOGUE_BEFORE,
  prologue2: PROLOGUE_DINNER,
  prologue2b: PROLOGUE_EVENING_B,
  prologue3: PROLOGUE_NIGHT,
  chapter1: CHAPTER1_SEARCH_BEFORE,
  chapter1m: CHAPTER1_SEARCH_AFTER,
  chapter1b: CHAPTER1_AFTER,
};
export interface SavedAt {
  screen: string;
  page?: number;
  line?: number;
}
export function relocateSave(s: SavedAt & { text?: string }): SavedAt {
  const pages = SAVE_PAGES[s.screen];
  if (!pages || s.page === undefined) return { screen: s.screen, page: s.page, line: s.line };
  const page0 = s.page;
  const cands = [{ screen: s.screen, pages, off: 0 }];
  if (s.screen === 'prologue2')
    cands.push({ screen: 'prologue2b', pages: PROLOGUE_EVENING_B, off: DINNER_DEBATE_AT }, { screen: 'prologue3', pages: PROLOGUE_NIGHT, off: PROLOGUE_EVENING.length });
  if (s.text) {
    let best: (SavedAt & { d: number }) | null = null;
    for (const c of cands)
      for (let p = 0; p < c.pages.length; p++)
        for (let l = 0; l < c.pages[p].lines.length; l++) {
          if (!c.pages[p].lines[l].text.startsWith(s.text)) continue;
          const d = Math.abs(p + c.off - page0);
          if (!best || d < best.d) best = { screen: c.screen, page: p, line: l, d };
        }
    if (best) return { screen: best.screen, page: best.page, line: best.line };
  }
  // 文で見つからない: 番号のまま。夕食から（prologue2）の前のセーブで、分け目よりあとのページは、そのつづきの画面へ
  const [scr, list, want] =
    s.screen === 'prologue2' && page0 >= PROLOGUE_NIGHT_AT
      ? (['prologue3', PROLOGUE_NIGHT, page0 - PROLOGUE_NIGHT_AT] as const)
      : s.screen === 'prologue2' && page0 >= DINNER_DEBATE_AT
        ? (['prologue2b', PROLOGUE_EVENING_B, page0 - DINNER_DEBATE_AT] as const)
        : ([s.screen, pages, page0] as const);
  const page = Math.max(0, Math.min(want, list.length - 1));
  return { screen: scr, page, line: page === want ? s.line : 0 };
}
/** 2章は、midplot の話ごとにチャプターが分かれている（「## チャプター2「2章 カフェ」」など）。名前でさがす */
const chapter2 = (name: string): StoryPage[] => EP1.chapters.find((c) => c.title === `2章 ${name}`)?.before ?? [];
/** 2章の頭の回想（カフェ）。このあと、リビングの画面（育てるパート）になる */
export const CAFE: StoryPage[] = chapter2('カフェ');
/** ミッドポイント（廊下の記録を、やにかわに見せたあと）。ボタン → 選択。最後のページに、選択肢「自供する／なにもしない」がある */
export const MIDPOINT: StoryPage[] = [...chapter2('ボタン'), ...chapter2('選択')];
/** 「自供する」をえらんだあと（狂人END） */
export const MAD_END: StoryPage[] = chapter2('自供する');
/**
 * 3章 ボタンの最後の選択肢で、狂人END に行くほう（12/23 本人「わかりづらいから」で「自供する／なにもしない」から変えた。
 * 「もう、自分で言ってしまう」＝狂人END、「探偵を信じて解いてもらう」＝つづき）。ep1.txt の見出し「2章 自供する」は、そのまま
 */
export const MAD_CHOICE = 'もう、自分で言ってしまう';
/** 「なにもしない」をえらんだあと（確定 → 回想2。このあと、後半戦） */
export const AFTER_MID: StoryPage[] = [...chapter2('確定'), ...chapter2('ケーキの箱')];
/**
 * 法廷パロの流れ（12/21 本人「一旦これで作って」）: 2章を読むときに、story/court-fix.txt の直す案で、ページの行を差しかえる。
 * ep1.txt と midplot の本文は、まだ直していない（本人がチェックしてから入れる）。チャプター名は「<ep1 の章>｜<そのページにある文>」
 */
const FIXES = parseScript(courtFix).chapters.map((c) => {
  const [chapter, find] = c.title.split('｜');
  return { chapter, find, lines: c.before[0]?.lines ?? [] };
});
/** その章のページに、直す案を当てる（直す案のない章は、そのまま）。確認ページ（/check/）も、これでゲームと同じ文を出す */
export const courtPages = (title: string, pages: StoryPage[]): StoryPage[] =>
  pages.map((p) => {
    const f = FIXES.find((x) => x.chapter === title && p.lines.some((l) => l.text.includes(x.find)));
    return f ? { ...p, lines: f.lines } : p;
  });
const patched = (name: string): StoryPage[] => courtPages(`2章 ${name}`, chapter2(name));
/** 法廷パロのミッドポイント（討論1のあと）: ボタン（直す案入り）→ 選択 */
export const COURT_MIDPOINT: StoryPage[] = [...patched('ボタン'), ...chapter2('選択')];
/** 法廷パロの「なにもしない」のあと: 確定（直す案入り）→ ケーキの箱。このあと、探索2 */
export const COURT_AFTER_MID: StoryPage[] = [...patched('確定'), ...chapter2('ケーキの箱')];
/** 探索パートの紙芝居（story/explore.txt）。チャプター名でさがす（例: 「探索1 入り」「探索2 離れ 気づいた」） */
const EXPLORE = parseScript(explore);
export const exploreScene = (title: string): StoryPage[] => EXPLORE.chapters.find((c) => c.title === title)?.before ?? [];

/**
 * 新しい形のエンディング（12/7。midplot の第三幕「エンディング」の話ごと）。
 * だれに真実をまかせたかで決まる: 霧生（ハウ）・雨宮（フー）・月城（ホワイ）・3人（真エンド）・だれもいない（バッドエンド）
 */
const endingOf = (name: string): StoryPage[] => EP1.chapters.find((c) => c.title === `エンディング ${name}`)?.before ?? [];
export const NEW_ENDINGS = { kiryu: endingOf('霧生の答え'), kamishiro: endingOf('雨宮の答え'), tsukishiro: endingOf('月城の答え'), true: endingOf('三人の答え'), bad: endingOf('船') };
/**
 * 真エンドの最後の討論（12/23 本人「霧生『3人で、話してもいいですか』やにかわ『……3人も、いるのかな。探偵が』ここまでは紙芝居、そのあと討論パート」
 * 「討論パートは霧生『見ただけです。触った人は、いません』までね」）: 紙芝居は TRUE_DEBATE_AT ページ目まで → 最後の討論（src/debate/debate3.ts）→
 * TRUE_RESUME_AT ページ目の TRUE_RESUME_LINE 行目（「霧生さんは、もう、廊下へ歩きだしていた。」）から。あいだの文（ページ47〜62 の霧生のセリフまで）は、討論の中でそのまま使っている
 */
const pageHas = (pages: StoryPage[], text: string) => pages.findIndex((p) => p.lines.some((l) => l.text === text));
const RESUME_AFTER = '見ただけです。さわった人は、いません';
export const TRUE_DEBATE_AT = pageHas(NEW_ENDINGS.true, '……3人も、いるのかな。探偵が') + 1;
export const TRUE_RESUME_AT = pageHas(NEW_ENDINGS.true, RESUME_AFTER);
export const TRUE_RESUME_LINE = (NEW_ENDINGS.true[TRUE_RESUME_AT]?.lines.findIndex((l) => l.text === RESUME_AFTER) ?? -1) + 1;

/**
 * エンディングの討論の分け目（12/23 本人「ほかの ED もつくっておk。雨宮・月城だけかな」。霧生の答えは、だれも名指ししないので討論なし）。
 * head = 紙芝居のこのページまで（このページは出す）→ 討論 → resume ページの resumeLine 行目から紙芝居
 */
export interface EndingSplit {
  debate: 'd3' | 'd4' | 'd5';
  head: number;
  resume: number;
  resumeLine: number;
}
const splitOf = (pages: StoryPage[], debate: EndingSplit['debate'], lastHeadLine: string, resumeFrom: string): EndingSplit => {
  const resume = pageHas(pages, resumeFrom);
  return { debate, head: pageHas(pages, lastHeadLine) + 1, resume, resumeLine: Math.max(0, pages[resume]?.lines.findIndex((l) => l.text === resumeFrom) ?? 0) };
};
export const ENDING_SPLIT: Partial<Record<keyof typeof NEW_ENDINGS, EndingSplit>> = {
  true: { debate: 'd3', head: TRUE_DEBATE_AT, resume: TRUE_RESUME_AT, resumeLine: TRUE_RESUME_LINE },
  // 雨宮: 「どうぞ。もう解決してるけどね」まで → 討論（ポケットの合鍵まで）→ やにかわ「……スタッフだったんだね」から
  kamishiro: splitOf(NEW_ENDINGS.kamishiro, 'd4', 'どうぞ。もう解決してるけどね', '……スタッフだったんだね。ぼくも、あやしいと思ってたよ'),
  // 月城: 「理由の話です」まで → 討論（「妹さん、ですか」「はい」まで）→ 氷室「かばんの底に、3年前の映像があります」から（12/24 本人「金庫じゃなくて自分のバッグ」）
  tsukishiro: splitOf(NEW_ENDINGS.tsukishiro, 'd5', '理由の話です', 'かばんの底に、3年前の映像があります。編集される前の'),
};
/**
 * 真エンドの ED（12/21 本人「ページ32と33の間で、この ED 流せるといいね」）: 真エンドの紙芝居の、船の一枚絵のページ（32ページ目）のあと、
 * 最後の「TRUE END」（33ページ目）の前で、ED の動画を流す（src/ui/EdMovie.tsx）。この数は、ED より前のページの数
 */
export const TRUE_ED_AT = (() => {
  const i = NEW_ENDINGS.true.findIndex((p) => p.img === 'end/cg-true-end');
  return i < 0 ? NEW_ENDINGS.true.length : i + 1;
})();
/** 1時間ごとの場面（9つ） */
export const NIGHT: StoryPage[][] = parseScript(night).chapters.map((c) => c.before);
/** エンディング（チャプター番号順: 雨宮・霧生・月城・三人・船） */
export const ENDINGS: StoryPage[][] = parseScript(endings).chapters.map((c) => c.before);

/** 遊び方（声なし） */
export const HOWTO: StoryPage[] = [
  {
    tone: 'guide',
    lines: [
      { who: '遊び方', text: 'あなたは犯人です。船が来る朝七時までに、本物の探偵を育ててください。' },
      { who: '遊び方', text: '月城・雨宮・霧生の三人は、「誰が」「どうやって」「なぜ」のどれか一つが得意です。誰が何を得意かは、わかりません。' },
      { who: '遊び方', text: '一時間に一回、どちらかを選びます。' },
      { who: '遊び方', text: '【連れていく】一人を、手がかりのある場所へ。得意な手がかりなら、推理が進みます。合わないと推理がズレて、二回ズレると脱落します。' },
      { who: '遊び方', text: '【話をふる】手がかりの話を三人にふって、反応を見ます。ただし、あなたが言い出した手がかりは、もう証拠になりません。' },
      { who: '遊び方', text: '自分の得意な手がかりを三つ集めた人が、真の探偵になります。' },
    ],
  },
];
