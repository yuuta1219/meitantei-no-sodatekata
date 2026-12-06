/**
 * リビングの画面（育てるパートの土台）のデータ。
 * - 人: 絵（public/hub/living.jpg）の中の、どこを押すとだれと話すか。box は絵の大きさに対する % [左, 上, 幅, 高さ]
 * - 雑談: 人を押すと出る、短い会話。押すたびに、次の会話になる（最後まで行ったら、最初にもどる）
 * - 手持ち: いま持っている手がかり。押すと、絵つきの説明が出る
 *
 * ここの雑談と手持ちの中身は、どれも仮（12/6 に、みこが書いた案。本文としては、まだ決まっていない）。
 * 声は、まだつけていない。
 */
import type { StoryLine } from '../story/script';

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

export interface HubItem {
  id: string;
  name: string;
  /** public/ からの場所（拡張子つき） */
  img: string;
  text: string;
}

/** 手持ちの手がかり（仮の中身。1章までにわかっていることだけで作ってある） */
export const HUB_ITEMS: HubItem[] = [
  {
    id: 'phone4',
    name: '4台目のスマホ',
    img: 'story/c1/cg-phone.jpg',
    text: '黒田さんの上着の内がわから出てきた。\n画面には、ミナトさんが今夜読んだコメントが、そのまま、ならんでいる。',
  },
  {
    id: 'door',
    name: 'こわれた離れのドア',
    img: 'story/bg/annex-door.jpg',
    text: '鍵がかかっていた。黒田さんが、体当たりでこわした。\n中には、だれもいなかった。',
  },
  {
    id: 'clip',
    name: '黒田の昔の切り抜き動画',
    img: 'item/clip.jpg',
    text: 'むかし、黒田さんが作った動画。\n人の動画を切り抜いて、燃やしていたころのもの。',
  },
];

/** 地図（public/map/<id>.jpg）。地下は、1章で見つかっている */
export const HUB_MAPS = [
  { id: 'f2', name: '2階' },
  { id: 'f1', name: '1階' },
  { id: 'b1', name: '地下' },
];
