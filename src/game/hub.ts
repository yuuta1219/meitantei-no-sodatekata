/**
 * リビングの画面（育てるパートの土台）のデータ。
 * - 人: 絵（public/hub/living.jpg）の中の、どこを押すとだれと話すか。box は絵の大きさに対する % [左, 上, 幅, 高さ]
 * - 雑談: 人を押すと出る、短い会話。押すたびに、次の会話になる（最後まで行ったら、最初にもどる）
 * - 手持ち: いま持っている手がかり。押すと、絵つきの説明が出る
 *
 * 雑談の文は仮（12/6 に、みこが書いた案。本文としては、まだ決まっていない）。手持ちは、12/6 に決まった1段階目のヒント3つ。
 * 声は、まだつけていない。
 */
import type { StoryLine } from '../story/script';
import type { Clue } from './raise';

export interface HubPerson {
  id: string;
  name: string;
  box: [number, number, number, number];
  talks: StoryLine[][];
}

export const HUB_PEOPLE: HubPerson[] = [
  {
    id: 'tsukishiro',
    name: '月城',
    box: [9, 38, 19, 48],
    talks: [
      [
        { who: '氷室', text: '何を、書いているんですか' },
        { who: '月城', text: '夕食の献立です。魚、おいしかったので' },
        { who: '氷室', text: '……いま、それを' },
        { who: '月城', text: '忘れるんですよ、こういうの。大きいことがあると、小さいことから消えるので' },
      ],
      [
        { who: '月城', text: '氷室さん。この館、コンセントが少なくないですか' },
        { who: '氷室', text: '古い建物なので' },
        { who: '月城', text: 'スマホがないと、少なくても困らないんですね。はじめて知りました' },
      ],
    ],
  },
  {
    id: 'yanikawa',
    name: 'やにかわ',
    box: [29, 43, 15.5, 24],
    talks: [
      [
        { who: 'やにかわ', text: '氷室さん。このソファ、いくらするのかな' },
        { who: '氷室', text: 'わかりません' },
        { who: 'やにかわ', text: '事務所を建てたら、同じのを置くよ。探偵は、すわり心地が大事だからね' },
      ],
      [
        { who: 'やにかわ', text: '氷室さん。夜食って、出るのかな' },
        { who: '氷室', text: '厨房に、パンとチーズなら' },
        { who: 'やにかわ', text: 'じゃあ、あとでいいや。名探偵は、解決したあとに食べるものだからね' },
      ],
    ],
  },
  {
    id: 'kiryu',
    name: '霧生',
    box: [65.5, 25, 11, 53],
    talks: [
      [
        { who: '霧生', text: '1枚、引いてみますか' },
        { who: '氷室', text: 'いえ。けっこうです' },
        { who: '霧生', text: 'そうですか。こういう夜は、何を引いても、悪く見えますからね' },
      ],
      [
        { who: '霧生', text: 'このカード、角がすりへっているでしょう' },
        { who: '氷室', text: '……はい' },
        { who: '霧生', text: 'いちばんよく出すカードなんです。出したいところに出せるように、練習したので' },
      ],
    ],
  },
  {
    id: 'kamishiro',
    name: '雨宮',
    box: [82, 21, 14, 60],
    talks: [
      [
        { who: '雨宮', text: '雨、やみませんね' },
        { who: '氷室', text: '朝まで、降るそうです' },
        { who: '雨宮', text: '船、ゆれますよね……。来るときも、ずっと下を向いてました' },
      ],
      [
        { who: '雨宮', text: '氷室さんって、ずっと立ってますよね。つかれないんですか' },
        { who: '氷室', text: 'すわると、立つのがおそくなるので' },
        { who: '雨宮', text: '……仕事の人だ' },
      ],
    ],
  },
];

export interface HubItem extends Clue {
  name: string;
  /** public/ からの場所（拡張子つき） */
  img: string;
  text: string;
}

/**
 * 手がかり6つ（12/6 に本人と決めた。midplot のビート8）。kind = だれの得意か、stage = 1段階目か2段階目か。
 *   1段階目: 地下のほかの扉（ハウ）／厨房のカメラ（フー）／黒田の昔の切り抜き動画（ホワイ）
 *   2段階目: 離れの床の血のしみ（ハウ）／全員の靴（フー）／ミナトの企画ノート（ホワイ）
 * だれの得意かは、画面に出さない（それを当てるのが遊び）。説明は、見てわかることだけ（そこから何がわかるかは、渡した相手が言う）。
 * 説明の文は仮（みこの案）。「ほかの扉は開けられる」も、みこの前提。
 */
export const HUB_ITEMS: HubItem[] = [
  { id: 'doors', kind: 'how', stage: 1, name: '地下のほかの扉', img: 'story/bg/basement.jpg', text: '地下の廊下にならぶ、同じ形の鉄の扉。\nつきあたりの1つのほかは、開けられる。' },
  { id: 'kitchen-cam', kind: 'who', stage: 1, name: '厨房のカメラ', img: 'story/bg/kitchen.jpg', text: '厨房のカメラの記録。\n地下へおりるハシゴは、ここにしかない。' },
  { id: 'clip', kind: 'why', stage: 1, name: '黒田の昔の切り抜き動画', img: 'item/clip.jpg', text: 'むかし、黒田さんが作った動画。\n人の動画を切り抜いて、燃やしていたころのもの。' },
  { id: 'blood', kind: 'how', stage: 2, name: '離れの床の血のしみ', img: 'story/c1/cg-bloodstain.jpg', text: 'スタジオの床のまん中に残った、血のしみ。\n片がわだけ、まっすぐ切れている。' },
  { id: 'shoes', kind: 'who', stage: 2, name: '全員の靴', img: 'item/shoes.jpg', text: 'この館にいる人の靴。\n中庭の砂は、今夜、赤くなった。' },
  { id: 'note', kind: 'why', stage: 2, name: 'ミナトの企画ノート', img: 'item/note.jpg', text: 'ミナトさんが、企画を書きとめていたノート。\n前の企画のページも、残っている。' },
];

/**
 * 手がかりを渡したあとの会話（どれも仮。みこの案。本文としては、まだ決まっていない。声も無い）。
 * - HUB_HIT: 当たり（得意な人に渡した）。手がかりごと
 * - HUB_MISS: 外れ（得意でない人に渡した）。人ごと
 * - HUB_ALL: やにかわに渡した（全員での会話）
 */
export const HUB_HIT: Record<string, StoryLine[]> = {
  doors: [
    { who: '霧生', text: '……この扉。閉めただけでは、鍵がかかりませんね' },
    { who: '霧生', text: '中のかんぬきを、手で動かす扉です。自動では、ありません' },
  ],
  'kitchen-cam': [
    { who: '雨宮', text: '夕食のあとから、ぜんぶ見ました。……だれも、ハシゴをおりてません' },
    { who: '雨宮', text: '黒田さんも、です。運んだ人が、いないんです' },
  ],
  clip: [
    { who: '月城', text: '……この切り抜き、おぼえています。3年前に、すごく回った動画です' },
    { who: '月城', text: '広めたのは、黒田さんだったんですね' },
  ],
  blood: [
    { who: '霧生', text: 'しみの片がわが、まっすぐです。ここで、床が切れています' },
    { who: '霧生', text: '地下のあの部屋は、この真下でしたね' },
  ],
  shoes: [
    { who: '雨宮', text: '溝に白い砂が残ってるのは、2足だけです。黒田さんのと、氷室さんのです' },
    { who: '氷室', text: '……毎朝、砂をならしていますから' },
    { who: '雨宮', text: 'ですよね。……でも、雨のあとの砂は、赤いんです' },
  ],
  note: [
    { who: '月城', text: '『ひなの → 裏切り者に編集』。……そう、書いてあります' },
    { who: '月城', text: '裏切り者にしたのは、ミナトさんだったんですね' },
  ],
};
export const HUB_MISS: Record<string, StoryLine[]> = {
  tsukishiro: [{ who: '月城', text: '……すみません。わたしには、ピンときません' }],
  kamishiro: [{ who: '雨宮', text: 'えっと……。ぼくには、よくわからないです' }],
  kiryu: [{ who: '霧生', text: '……私の見るところでは、ありませんね' }],
};
export const HUB_ALL: StoryLine[] = [
  { who: 'やにかわ', text: 'ふう……。それも、黒田くんのしわざだね' },
  { who: '月城', text: 'まだ、何も言っていませんよ' },
];

/** 地図（public/map/<id>.jpg）。地下は、1章で見つかっている */
export const HUB_MAPS = [
  { id: 'f2', name: '2階' },
  { id: 'f1', name: '1階' },
  { id: 'b1', name: '地下' },
];
