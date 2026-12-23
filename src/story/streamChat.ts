/**
 * ミナトの配信（1章 21:00〜21:40）の、右はしのコメント欄。
 * 12/23 本人「コメントは固定でいい。アンケートもなしでいい。赤スパとか読まれる形のコメントが表示された方がいい。討論と同じ感じで」「コメントは動かないでいい」
 * 12/23 夜 本人「ミナトの配信のコメントは、スパチャしか読まないので、全部基本は赤スパ、1こだけ青スパ」「コメントは画面ごとに入れ替わらないとだめ」
 *
 * - ページごとに、そのページのコメント欄を書く（at = そのページにある文の一部）。画面には、そのページのコメントだけを、動かさずに出す（前のページのコメントは残さない）
 * - 出すのは、配信の絵が画面に出ているときだけ（リビングで人がしゃべっているときは出さない）。Kamishibai.tsx
 * - ミナトが読むのは、はじめての人のスパチャだけ（名前が user- の、作ったばかりのアカウント）。ぜんぶ赤スパで、青スパは『島の夜はさむいですか』の1つだけ。
 *   読まれるコメントは、そのページのいちばん下（いちばん新しい）。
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
  /** このページのコメント欄（ページの中の文の一部） */
  at: string;
  items?: ChatItem[];
  /** このページは、別のページのときのコメント欄をそのまま出す（録画を止めたところ） */
  same?: string;
}

/** 一度に出すコメントの数（多いときは、新しいほうから） */
export const SHOW = 8;

/** いつもの人（名前で呼ばれる常連。赤スパを投げても読まれない） */
const REG = { box: 'ミナト箱推し', hp: 'ヘッドホン同盟', mf: 'minato_forever' };
const RED = 10000;

export const STREAM_CHAT: Entry[] = [
  {
    at: '今夜は島のスタジオから、生配信',
    items: [
      { user: 'しおから', text: 'こんばんは！' },
      { user: REG.box, text: 'きたあああ' },
      { user: 'ねこまんま', text: '待機してた' },
      { user: 'カズ', text: '島どこ？' },
      { user: 'ゆでたまご', text: '音量ちょうどいい' },
      { user: REG.hp, text: '島配信おめでとう！！今夜も最後まで見るよ', yen: RED },
      { user: 'あさがお', text: 'スタジオおしゃれ' },
    ],
  },
  {
    at: '今日から始まった、無人島スマホ断ち',
    items: [
      { user: '夜ふかし部', text: 'スマホ断ち、毎年見てる' },
      { user: 'ぽてと', text: '手がふるえてるは草' },
      { user: 'さば缶', text: '5人って誰が来てるの' },
      { user: REG.mf, text: '1億円企画、今年も応援してます', yen: 50000 },
      { user: 'りんご飴', text: '一週間とか無理' },
      { user: 'こたつ', text: '金色の盾かっこいい' },
    ],
  },
  {
    at: 'この配信を見てるはず。おーい、見てるー？',
    items: [
      { user: 'りんご飴', text: '島の人たち見てる？' },
      { user: 'しおから', text: '向こうからは見えないよｗ' },
      { user: 'カズ', text: '手ふってそう' },
      { user: 'ねこまんま', text: 'おーい' },
      { user: REG.hp, text: '島のみなさんもがんばって！', yen: RED },
      { user: 'ゆでたまご', text: 'リビング映して' },
    ],
  },
  {
    at: '『はじめてコメントします』',
    items: [
      { user: 'あさがお', text: '888' },
      { user: 'ぽてと', text: 'コメント速い' },
      { user: 'さば缶', text: 'きたー' },
      { user: REG.box, text: '今夜もかっこいい', yen: RED },
      { user: 'こたつ', text: 'ミナトーー' },
      { user: 'user-3kq8z', text: 'はじめてコメントします', yen: RED },
    ],
  },
  {
    at: 'まずは、暴露系の月城さん',
    items: [
      { user: '夜ふかし部', text: '月城さんだ' },
      { user: 'カズ', text: 'この写真わかいｗ' },
      { user: 'しおから', text: '暴露系こわい' },
      { user: 'りんご飴', text: '月城さん怒ってそう' },
      { user: REG.hp, text: '紹介タイムすき', yen: RED },
      { user: 'ねこまんま', text: '何を暴露するの' },
    ],
  },
  {
    at: '実験の雨宮くん',
    items: [
      { user: 'ぽてと', text: '仮面の人だ' },
      { user: 'ねこまんま', text: '霧生さん美人' },
      { user: 'ゆでたまご', text: '元マジシャンすご' },
      { user: 'しおから', text: '黒田議員いるの草' },
      { user: 'さば缶', text: '切り抜きってあの？' },
      { user: REG.mf, text: 'メンバー豪華すぎる', yen: RED },
    ],
  },
  {
    at: '『やにかわは来てますか』',
    items: [
      { user: 'あさがお', text: 'やにかわ？' },
      { user: 'こたつ', text: '誰それ' },
      { user: 'カズ', text: 'アンチの人だ' },
      { user: REG.box, text: '紹介の続き待ってる', yen: RED },
      { user: 'user-p7d2m', text: 'やにかわは来てますか', yen: RED },
    ],
  },
  {
    at: '全部に文句をつけてくれるんだ',
    items: [
      { user: 'りんご飴', text: 'やにかわって誰' },
      { user: 'カズ', text: 'アンチの人ｗ' },
      { user: '夜ふかし部', text: '全部見てるのは逆にファン' },
      { user: 'ぽてと', text: '文句の動画が100万再生のやつ' },
      { user: REG.mf, text: 'ミナトはアンチにもやさしい', yen: RED },
      { user: 'しおから', text: 'やさしすぎ' },
    ],
  },
  {
    at: 'スマホ断ちのルールは、かんたん',
    items: [
      { user: '夜ふかし部', text: '金庫ｗ' },
      { user: 'ゆでたまご', text: 'ルールきびしい' },
      { user: 'さば缶', text: '一週間スマホなしは死ぬ' },
      { user: REG.hp, text: '王様ミナト', yen: RED },
      { user: 'ぽてと', text: 'いちばんえらいのはミナト' },
      { user: 'こたつ', text: 'えらそうｗ' },
    ],
  },
  {
    at: 'うちのスタッフは1人だけ',
    items: [
      { user: 'ねこまんま', text: 'スタッフさん有能' },
      { user: 'あさがお', text: '1人で全部やってるの？' },
      { user: REG.box, text: '氷室さんいつもありがとう', yen: RED },
      { user: 'りんご飴', text: '氷室さん見たい' },
      { user: 'カズ', text: '編集の人か' },
      { user: 'しおから', text: 'ちょっとこわいは草' },
    ],
  },
  {
    at: '『氷室さんって、どんな人ですか』',
    items: [
      { user: '夜ふかし部', text: '氷室さん気になる' },
      { user: 'ぽてと', text: '顔出しNG？' },
      { user: REG.mf, text: '氷室さんも島でがんばって', yen: RED },
      { user: 'こたつ', text: 'スタッフ紹介たすかる' },
      { user: 'user-w4n9x', text: '氷室さんって、どんな人ですか', yen: RED },
    ],
  },
  {
    at: '『島の夜はさむいですか』',
    items: [
      { user: 'しおから', text: 'あとの紹介たのしみ' },
      { user: 'カズ', text: 'もう21時すぎた' },
      { user: REG.hp, text: 'ずっと見てるよ！', yen: RED },
      { user: 'あさがお', text: '夜の島いいな' },
      { user: 'user-c8v1r', text: '島の夜はさむいですか', yen: 100 },
    ],
  },
  {
    at: '島の夜は、本当に静かだよ',
    items: [
      { user: 'りんご飴', text: '波の音いいね' },
      { user: 'カズ', text: 'こわいこと言うなｗ' },
      { user: 'ねこまんま', text: '波の音だけ流してほしい' },
      { user: REG.box, text: '静かな島のミナトも見たい', yen: RED },
      { user: '夜ふかし部', text: 'フラグ？' },
      { user: 'ぽてと', text: 'ホラー回きた' },
    ],
  },
  {
    at: '月城さんが、手帳に何か書きこんだ',
    items: [
      { user: 'さば缶', text: 'ミナトずっと楽しそう' },
      { user: 'しおから', text: '今日テンション高い' },
      { user: 'こたつ', text: '何かいいことあった？' },
      { user: REG.mf, text: '楽しそうでうれしい', yen: RED },
      { user: 'ゆでたまご', text: '本題まだ？' },
    ],
  },
  {
    at: '『初見です。島、きれいですね』',
    items: [
      { user: 'カズ', text: '景色見せて' },
      { user: 'ねこまんま', text: '海きれい' },
      { user: REG.mf, text: 'ミナト、ずっと大好き', yen: 50000 },
      { user: '夜ふかし部', text: '初見さんいらっしゃい' },
      { user: 'user-h2s6t', text: '初見です。島、きれいですね', yen: RED },
    ],
  },
  {
    at: '『うしろに気をつけて』',
    items: [
      { user: 'しおから', text: 'そろそろ本題？' },
      { user: 'こたつ', text: '眠くなってきた' },
      { user: REG.hp, text: '今夜の本題、楽しみにしてた', yen: RED },
      { user: 'さば缶', text: '島いいなあ' },
      { user: 'user-m5j0e', text: 'うしろに気をつけて', yen: RED },
    ],
  },
  {
    at: 'みんなに見せたいものがあるんだ',
    items: [
      { user: 'ぽてと', text: 'え' },
      { user: '夜ふかし部', text: '本当の理由？' },
      { user: 'しおから', text: 'なになに' },
      { user: 'カズ', text: '重大発表？' },
      { user: REG.box, text: 'ついに発表きた', yen: RED },
      { user: 'りんご飴', text: 'どきどき' },
    ],
  },
  // 1章: 録画を見なおして、青い枠のコメントを読んでいるところで止める
  { at: '青い枠のコメントを読んでいるところだった', same: '『島の夜はさむいですか』' },
];

const has = (p: StoryPage, s: string) => p.lines.some((l) => l.text.includes(s));

/** このページのコメント欄（ないページは null）。そのページのコメントだけ（ページごとに入れかわる） */
export function chatFor(page: StoryPage): ChatItem[] | null {
  let i = STREAM_CHAT.findIndex((e) => has(page, e.at));
  if (i < 0) return null;
  const same = STREAM_CHAT[i].same;
  if (same) i = STREAM_CHAT.findIndex((e) => e.at === same);
  return (STREAM_CHAT[i].items ?? []).slice(-SHOW);
}

/** スパチャの色の段（討論のコメント欄と同じ。100 青 → 10000 以上 赤） */
export function scTier(yen: number): string {
  const t: [number, string][] = [[10000, 't7'], [5000, 't6'], [2000, 't5'], [1000, 't4'], [500, 't3'], [200, 't2']];
  return t.find(([y]) => yen >= y)?.[1] ?? 't1';
}
