/**
 * ミナトの配信（1章 21:00〜21:40）の、右はしのコメント欄。
 * 12/23 本人「コメントは固定でいい。アンケートもなしでいい。赤スパとか読まれる形のコメントが表示された方がいい。討論と同じ感じで」「コメントは動かないでいい」
 *
 * - ページごとに、そのページで足すコメントを書く（at = そのページにある文の一部）。画面には、そこまでのコメントの新しいほうから SHOW 個を、動かさずに出す
 * - 出すのは、配信の絵が画面に出ているときだけ（リビングで人がしゃべっているときは出さない）。Kamishibai.tsx
 * - ミナトが読むのは、はじめての人のコメントだけ（名前が user- の、作ったばかりのアカウント。赤スパ・青スパ・ふつうのコメント）。
 *   いつもの人（名前のある常連）の赤スパは、流れているのに1つも読まれない。1章のやにかわの推理
 *   「今夜読んだのは、ぜんぶ、はじめての人だね。青いのまで読んでる」「いつもの人たちも、今夜、赤スパを投げてるよ。でも、1つも読まれてないね」の手がかり
 * - 1章で録画を見なおすページ（「青い枠のコメントを読んでいるところ」で止める）も、そのときのコメント欄を出す
 * ミナトが読むコメントの文は、台本（story/ep1.txt）のミナトのセリフの『』の中と同じにする（tests/stream-chat.test.ts）
 */
import type { StoryPage } from './script';

export interface ChatItem {
  user: string;
  text: string;
  /** スパチャの金額（ないなら、ふつうのコメント） */
  yen?: number;
}
interface Entry {
  /** このページで足す（ページの中の文の一部） */
  at: string;
  items?: ChatItem[];
  /** このページは、別のページのときのコメント欄をそのまま出す（録画を止めたところ） */
  same?: string;
}

/** 一度に出すコメントの数 */
export const SHOW = 8;

/** いつもの人（名前で呼ばれる常連。赤スパを投げても読まれない） */
const REG = { box: 'ミナト箱推し', hp: 'ヘッドホン同盟', mf: 'minato_forever' };

export const STREAM_CHAT: Entry[] = [
  {
    at: '今夜は島のスタジオから、生配信',
    items: [
      { user: 'しおから', text: 'こんばんは！' },
      { user: REG.box, text: 'きたあああ' },
      { user: 'ねこまんま', text: '待機してた' },
      { user: REG.hp, text: '島配信おめでとう！！今夜も最後まで見るよ', yen: 10000 },
      { user: 'カズ', text: '島どこ？' },
    ],
  },
  {
    at: '今日から始まった、無人島スマホ断ち',
    items: [
      { user: '夜ふかし部', text: 'スマホ断ち、毎年見てる' },
      { user: REG.mf, text: '1億円企画、今年も応援してます', yen: 50000 },
      { user: 'ぽてと', text: '手がふるえてるは草' },
    ],
  },
  {
    at: 'この配信を見てるはず。おーい、見てるー？',
    items: [
      { user: 'りんご飴', text: '島の人たち見てる？' },
      { user: 'しおから', text: '向こうからは見えないよｗ' },
    ],
  },
  {
    at: '『はじめてコメントします』',
    items: [
      { user: REG.box, text: '今夜もかっこいい', yen: 10000 },
      { user: 'user-3kq8z', text: 'はじめてコメントします' },
    ],
  },
  {
    at: 'まずは、暴露系の月城さん',
    items: [
      { user: '夜ふかし部', text: '月城さんだ' },
      { user: 'カズ', text: 'この写真わかいｗ' },
      { user: REG.hp, text: '紹介タイムすき', yen: 10000 },
    ],
  },
  {
    at: '実験の雨宮くん',
    items: [
      { user: 'ぽてと', text: '仮面の人だ' },
      { user: 'ねこまんま', text: '霧生さん美人' },
      { user: 'しおから', text: '黒田議員いるの草' },
    ],
  },
  {
    at: '『やにかわは来てますか』',
    items: [{ user: 'user-p7d2m', text: 'やにかわは来てますか', yen: 10000 }],
  },
  {
    at: '全部に文句をつけてくれるんだ',
    items: [
      { user: 'りんご飴', text: 'やにかわって誰' },
      { user: 'カズ', text: 'アンチの人ｗ' },
      { user: REG.mf, text: 'ミナトはアンチにもやさしい', yen: 10000 },
    ],
  },
  {
    at: 'スマホ断ちのルールは、かんたん',
    items: [
      { user: '夜ふかし部', text: '金庫ｗ' },
      { user: 'ぽてと', text: 'いちばんえらいのはミナト' },
    ],
  },
  {
    at: 'うちのスタッフは1人だけ',
    items: [
      { user: 'ねこまんま', text: 'スタッフさん有能' },
      { user: REG.box, text: '氷室さんいつもありがとう', yen: 10000 },
      { user: 'しおから', text: 'ちょっとこわいは草' },
    ],
  },
  {
    at: '『氷室さんって、どんな人ですか』',
    items: [{ user: 'user-w4n9x', text: '氷室さんって、どんな人ですか', yen: 10000 }],
  },
  {
    at: '『島の夜はさむいですか』',
    items: [
      { user: REG.hp, text: 'ずっと見てるよ！', yen: 10000 },
      { user: 'user-c8v1r', text: '島の夜はさむいですか', yen: 100 },
    ],
  },
  {
    at: '島の夜は、本当に静かだよ',
    items: [
      { user: 'りんご飴', text: '波の音いいね' },
      { user: 'カズ', text: 'こわいこと言うなｗ' },
    ],
  },
  {
    at: '『初見です。島、きれいですね』',
    items: [
      { user: REG.mf, text: 'ミナト、ずっと大好き', yen: 50000 },
      { user: 'user-h2s6t', text: '初見です。島、きれいですね', yen: 10000 },
    ],
  },
  {
    at: '『うしろに気をつけて』',
    items: [{ user: 'user-m5j0e', text: 'うしろに気をつけて' }],
  },
  {
    at: 'みんなに見せたいものがあるんだ',
    items: [
      { user: 'ぽてと', text: 'え' },
      { user: '夜ふかし部', text: '本当の理由？' },
      { user: 'しおから', text: 'なになに' },
    ],
  },
  // 1章: 録画を見なおして、青い枠のコメントを読んでいるところで止める
  { at: '青い枠のコメントを読んでいるところだった', same: '『島の夜はさむいですか』' },
];

const has = (p: StoryPage, s: string) => p.lines.some((l) => l.text.includes(s));

/** このページのコメント欄（ないページは null） */
export function chatFor(page: StoryPage): ChatItem[] | null {
  let i = STREAM_CHAT.findIndex((e) => has(page, e.at));
  if (i < 0) return null;
  const same = STREAM_CHAT[i].same;
  if (same) i = STREAM_CHAT.findIndex((e) => e.at === same);
  return STREAM_CHAT.slice(0, i + 1)
    .flatMap((e) => e.items ?? [])
    .slice(-SHOW);
}

/** スパチャの色の段（討論のコメント欄と同じ。100 青 → 10000 以上 赤） */
export function scTier(yen: number): string {
  const t: [number, string][] = [[10000, 't7'], [5000, 't6'], [2000, 't5'], [1000, 't4'], [500, 't3'], [200, 't2']];
  return t.find(([y]) => yen >= y)?.[1] ?? 't1';
}
