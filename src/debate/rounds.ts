/**
 * 討論パートの試作（/debate/）の決まり。画面は main.tsx、推理の文は data.ts（INSIGHTS）。テストは tests/debate.test.ts。
 *
 * 12/21 本人: 「超シンプルにしたい」「会話はループでいいけど、ちゃんとめっちゃ会話して欲しい」
 *
 * ■ 遊び方（これだけ）
 *   論点が5つ。どの論点も、4人の会話（12行くらい）がくり返し流れる。会話の中の赤い言葉を押すと、止まる。
 *   - 手持ちから1つ選んで「見せる」（5分）。合っていれば、それに気づける探偵が、自分の口で推理を言う → 次の論点
 *   - 「指摘だけ」（8分）。ヒントが聞ける。やりなおしの回数は、へらない
 *   赤い言葉には、本当のことを言っているだけの「はずれ」もまざっている。
 *   まちがえてよいのは、1つの論点につき3回まで。こえると、氷室が自分で言ってしまって、次の論点へ（探偵は気づかないまま）。
 *   3つの論点で氷室が言ってしまうと、説はくずれても失敗。1時（やにかわの「まとめの配信」）をこえても失敗。
 *
 * ■ 推理のリレー: 探偵が言った推理は、手持ちにふえる。次の論点で、それを見せてもよい。
 */
import { CARDS, INSIGHTS, LOSE_TIME, NAME, WIN_BASE, WIN_LED, WIN_OWN, type Ctx, type Det, type Insight, type Line, type Op, type Phase } from './data';

export const DEADLINE = 120;
export const MAX_MISS = 3;
export const COST = { lap: 2, show: 5, point: 8, miss: 8 } as const;
export const HAND = ['E1', 'E2', 'E3', 'E4', 'E5', 'E7', 'E8'];

export type Via = 'hand' | 'relay' | 'told';
export type Result = 'win' | 'time' | 'weak';

export interface Red {
  id: string;
  phrase: string;
  weak: boolean;
}
export interface Stmt {
  who: string;
  text: string;
  red?: Red;
  comments?: string[];
}
export interface Round {
  id: string;
  phase: Phase;
  title: string;
  intro: Line[];
  loop: Stmt[];
  /** 見せて正しいもの（どれか1つ） */
  answers: string[];
  /** 気づく探偵 */
  by: Det;
  insight: string;
  hint: Line[];
  forced: Line[];
  after: Line[];
}
export interface RoundLog {
  misses: number;
  hints: number;
  via?: Via;
}
export interface GState {
  t: number;
  deadline: number;
  round: number;
  misses: number;
  result: Result | null;
  hand: string[];
  table: string[];
  got: Record<string, { by: Det; via: Via }>;
  op: Op;
  logs: RoundLog[];
}
export interface Step {
  s: GState;
  lines: Line[];
}

// ---------------------------------------------------------------- 論点と会話
const R = (id: string, phrase: string, weak = false): Red => ({ id, phrase, weak });

export const ROUNDS: Round[] = [
  {
    id: 'r1',
    phase: 'A',
    title: '撮影のときに、殺された',
    intro: [
      { who: '', kind: 'sys', text: '23:00　リビング' },
      { who: '', kind: 'sys', text: '物置のほうから、もう音はしない。' },
      { who: 'やにかわ', text: 'ふう……。1時に、まとめの配信をするよ。それまでに、もう一回おさらいだね', comments: ['寝ない', 'まとめ待機', '名探偵やにかわ'] },
      { who: '氷室', kind: 'inner', text: '20時半。あの人は、生きていた' },
      { who: '氷室', kind: 'inner', text: 'でも、わたしが言っても、届かない。赤い言葉で止めて、気づかせる' },
    ],
    loop: [
      { who: 'やにかわ', text: 'ミナトくんは、19時からの撮影のときに、殺されたんだよ', red: R('r1a', '撮影のときに、殺された', true), comments: ['#黒田を逮捕しろ', 'はい確定'] },
      { who: '月城', text: '黒田さんは、殴るふりをしただけだと言っていましたよ' },
      { who: 'やにかわ', text: 'ふりかどうかは、殴った本人にしかわからないね' },
      { who: '雨宮', text: 'でも、録画の最後で、ミナトさん、ちゃんと倒れてましたよね……' },
      { who: 'やにかわ', text: 'そうだよ。あれが、本当に殴られたところだね', comments: ['こわ', 'あれガチなの？'] },
      { who: '霧生', text: '録画は、殴られたすぐあとで切れました。その先は、映っていません' },
      { who: 'やにかわ', text: 'それに、覆面の背丈は、黒田くんと同じだね', red: R('r1b', '覆面の背丈は、黒田くんと同じ') },
      { who: '月城', text: '覆面は自分だと、黒田さん本人が言っていますから。それは、そうでしょうね' },
      { who: 'やにかわ', text: 'で、黒田くんは、殴ったあと20時に部屋にもどった。カメラに映ってたね', red: R('r1c', '20時に部屋にもどった'), comments: ['映ってた', 'もう黒田でいいよ'] },
      { who: '雨宮', text: '……手を洗いに、ですか' },
      { who: 'やにかわ', text: 'そうかもね。撮影のあと、ミナトくんを見た人は、だれもいないんだから' },
      { who: '霧生', text: '……見た人がいない、というだけですけどね' },
    ],
    answers: ['E1'],
    by: 'kiryu',
    insight: 'i1',
    hint: [
      { who: '霧生', text: '撮影のときに、ですか。……録画は、流す時刻を、前もって決めておくものです' },
      { who: '霧生', text: 'いつ決めたのか。記録が、どこかに残っているはずですね' },
    ],
    forced: [
      { who: '氷室', text: '……配信は、20時5分に、離れのパソコンで予約されています。ミナトさんの指でしか、ひらかないパソコンです' },
      { who: 'やにかわ', text: '氷室さん、よく知ってるね。スタッフだからかな', comments: ['スタッフくわしすぎ', 'なんで知ってんの'] },
    ],
    after: [],
  },
  {
    id: 'r2',
    phase: 'B',
    title: 'ミナトくんの指で、予約した',
    intro: [{ who: 'やにかわ', text: 'ふう……。予約、ね', comments: ['え', '20時5分？', 'ソース出た'] }],
    loop: [
      { who: 'やにかわ', text: 'あのパソコンは、指でひらくんだったね' },
      { who: '霧生', text: 'ええ。登録してあるのは、ミナトさんの指だけです' },
      { who: 'やにかわ', text: '死んだ人の指でも、ひらくよ。スマホだって、そうだからね', red: R('r2a', '死んだ人の指でも、ひらく'), comments: ['こわ', 'それはそう'] },
      { who: '雨宮', text: 'え……そういうもの、なんですか' },
      { who: '月城', text: 'やにかわさん、それ、試したことがあるんですか' },
      { who: 'やにかわ', text: 'ないよ。名探偵は、試さなくてもわかるんだね', comments: ['草', 'うさぎ有能'] },
      { who: 'やにかわ', text: 'つまり、黒田くんが、ミナトくんの指で予約したんだよ', red: R('r2b', 'ミナトくんの指で予約した', true), comments: ['天才か', '#黒田を逮捕しろ'] },
      { who: '霧生', text: '予約した時刻は、20時5分でした' },
      { who: 'やにかわ', text: 'カメラの時計なんて、5分くらい、ずれるものだね', red: R('r2c', '5分くらい、ずれる') },
      { who: '雨宮', text: '……ずれますかね' },
      { who: '月城', text: '黒田さんが20時に2階へ上がっていったところまでは、みんなで見ましたね' },
      { who: 'やにかわ', text: 'そのあとは、見なくていいよ。犯人は決まってるんだから', comments: ['見ろよ', 'それな'] },
    ],
    answers: ['E2', 'N1'],
    by: 'kamishiro',
    insight: 'i2',
    hint: [
      { who: '雨宮', text: '20時5分に、黒田さんがどこにいたか、ですよね' },
      { who: '雨宮', text: 'やにかわさん、20時のところで、カメラを見るのをやめてました' },
    ],
    forced: [
      { who: '氷室', text: '……黒田さんは、20時から20時52分まで、部屋を出ていません' },
      { who: 'やにかわ', text: '……氷室さん、カメラを見てたんだね', comments: ['スタッフ何者', 'なんでそれ知ってんの'] },
    ],
    after: [
      { who: '', kind: 'crack', text: '「撮影のときに、殺された」が、くずれた', sfx: 'clank' },
      { who: 'やにかわ', text: '……ふう。じゃあ、ミナトくんは、20時すぎまで生きてたんだね', comments: ['くずれた', 'やにかわ押されてる'] },
    ],
  },
  {
    id: 'r3',
    phase: 'C',
    title: '落ちたときに、死んだ',
    intro: [{ who: 'やにかわ', text: 'それなら、話はかんたんだよ' }],
    loop: [
      { who: 'やにかわ', text: 'ミナトくんは、下で死んだふりをする台本だったんだね。黒田くんが、そう言ってた', red: R('r3a', '死んだふりをする台本') },
      { who: '雨宮', text: '……床が開いたら、自分で飛びおりる、って' },
      { who: 'やにかわ', text: 'そう。でも、ボタンを押したのは黒田くんだよ。床ごと、下へ落とした', comments: ['押したのは黒田', 'それはそう'] },
      { who: '月城', text: 'わたしは廊下でボタンを押していたので、穴は見ていません。深いんですか' },
      { who: '霧生', text: '2メートルくらいです。下は、かたい床でした' },
      { who: 'やにかわ', text: '頭から落ちたら、ひとたまりもないね', red: R('r3b', '頭から落ちたら、ひとたまりもない') },
      { who: 'やにかわ', text: 'だから、落ちたときに、死んだんだよ。打ちどころがわるかったんだね', red: R('r3c', '落ちたときに、死んだ', true), comments: ['事故じゃん', '#黒田を逮捕しろ'] },
      { who: '雨宮', text: 'じゃあ……事故、ってことですか' },
      { who: 'やにかわ', text: '事故でも、押したのは黒田くんだね' },
      { who: '月城', text: '盾も、いっしょに下に落ちていたんですよね', red: R('r3d', '盾も、いっしょに下に落ちていた') },
      { who: '霧生', text: 'ええ。ミナトさんのよこにありました。角が、赤かった' },
      { who: 'やにかわ', text: '運がわるかったんだよ。盾の上に、落ちたんだね', comments: ['運', 'そんなことある？'] },
    ],
    answers: ['E3'],
    by: 'kiryu',
    insight: 'i3',
    hint: [{ who: '霧生', text: '落ちたときに、ですか。……上の部屋の床を、思い出してみてください' }],
    forced: [
      { who: '氷室', text: '……上の床の血は、床が開くところで、まっすぐ切れていました。落ちる前から、血は流れていたんです' },
      { who: 'やにかわ', text: '……氷室さん、くわしいね', comments: ['スタッフくわしすぎ', 'スタッフが仕切ってない？'] },
    ],
    after: [],
  },
  {
    id: 'r4',
    phase: 'C',
    title: 'そのあいだに、上の部屋へ行った',
    intro: [{ who: 'やにかわ', text: '上で殴られた、ね。……話は、それほど変わらないよ' }],
    loop: [
      { who: '霧生', text: '上の部屋で殴られたのは、20時5分から、床が開いた21時56分までのあいだです' },
      { who: 'やにかわ', text: 'じゃあ、黒田くんが、そのあいだに上の部屋へ行ったんだね', red: R('r4a', 'そのあいだに上の部屋へ行った', true), comments: ['それだ', '#黒田を逮捕しろ'] },
      { who: '月城', text: '離れには、中庭を通らないと行けませんよね' },
      { who: 'やにかわ', text: '足あとなら、赤い雨で消えたよ。残らないんだね', red: R('r4b', '赤い雨で消えた') },
      { who: '雨宮', text: '……雨が降ったのは、21時56分ですけど' },
      { who: 'やにかわ', text: '議員は、こっそり動くのが得意なんだよ', red: R('r4c', 'こっそり動くのが得意'), comments: ['偏見で草', '議員おわった'] },
      { who: '月城', text: 'それは、ただの悪口ですね' },
      { who: 'やにかわ', text: '悪口でも、当たってることはあるね' },
      { who: '霧生', text: 'その時間、私はずっとリビングにいました。……ほかの方は、どうでしたか' },
      { who: '雨宮', text: 'ぼくは、えっと……途中から、ここにいました' },
      { who: 'やにかわ', text: 'ぼくは、テラスだよ。一服してたからね', comments: ['やにかわもいなかったよな', 'アリバイなくね？'] },
      { who: '月城', text: 'いちばんいなかったのは、やにかわさんですね' },
    ],
    answers: ['E4', 'E2', 'N2'],
    by: 'kamishiro',
    insight: 'i4',
    hint: [{ who: '雨宮', text: 'そのあいだ……。黒田さんは、20時52分から、どこにいましたっけ' }],
    forced: [
      { who: '氷室', text: '……黒田さんは、20時52分からずっと、このリビングにいました' },
      { who: 'やにかわ', text: '氷室さんは、なんでも覚えてるね', comments: ['スタッフこわ', 'スタッフあやしくね'] },
    ],
    after: [
      { who: '', kind: 'crack', text: '「落ちたときに、死んだ」が、くずれた', sfx: 'clank' },
      { who: '霧生', text: '上で殴られたのは、20時5分から21時56分のあいだ。そのあいだ、黒田さんは、部屋か、ここにいた' },
      { who: 'やにかわ', text: '……なるほどね' },
    ],
  },
  {
    id: 'r5',
    phase: 'D',
    title: 'ドッキリなんて、黒田くんが言ってるだけ',
    intro: [{ who: 'やにかわ', text: 'じゃあ、2人いたんだよ' }],
    loop: [
      { who: 'やにかわ', text: '上で殴る人と、ボタンで下ろす人。2人いたんだね', red: R('r5a', '上で殴る人と、ボタンで下ろす人'), comments: ['共犯説きた', 'まだ黒田'] },
      { who: '雨宮', text: '黒田さんが、下ろす係……ですか' },
      { who: 'やにかわ', text: 'そう。ドッキリなんて、黒田くんが言ってるだけだよ', red: R('r5b', 'ドッキリなんて、黒田くんが言ってるだけ', true), comments: ['それはある', '#黒田を逮捕しろ'] },
      { who: '月城', text: 'ドッキリの台本は、ミナトさんが書いた、と言っていましたね' },
      { who: 'やにかわ', text: '書いたものは、残ってないね。組んでる人は、たいてい相手をかばうんだよ', red: R('r5c', '組んでる人は、たいてい相手をかばう') },
      { who: '霧生', text: 'ボタンは、押すと雨が降って、床が開く。しかけとしては、ひとりでも、ふたりでも、同じです' },
      { who: '雨宮', text: '黒田さん、押したあと、ふつうに歩いてましたよね……' },
      { who: 'やにかわ', text: '慣れてるんだよ。議員だからね', comments: ['議員関係ない', '草'] },
      { who: '月城', text: '物置で、黒田さんは、何を気にしていましたっけ' },
      { who: 'やにかわ', text: '自分のことだよ。犯人は、いつもそうだね' },
      { who: '雨宮', text: '……そうかなあ' },
      { who: 'やにかわ', text: 'ふう……。あとは、上の人を探すだけだね' },
    ],
    answers: ['E5', 'E8'],
    by: 'tsukishiro',
    insight: 'i5',
    hint: [
      { who: '月城', text: '黒田さんが、どういうつもりでボタンを押したのか' },
      { who: '月城', text: '押したときの様子か、あとで物置で言ったことがわかれば' },
    ],
    forced: [
      { who: '氷室', text: '……黒田さんは、カメラの前で押して、あとで「起きたか」と聞きました。ドッキリだと、信じていたんです' },
      { who: 'やにかわ', text: '……氷室さんは、黒田くんの味方なんだね', comments: ['スタッフ黒田の味方？', 'かばってる？'] },
    ],
    after: [],
  },
];

/** まちがったものを見せたときの、ひとこと（それに気づける探偵が言う）。そのあと、やにかわが黒田の話にする */
export const WRONG: Record<string, Line[]> = {
  E1: [{ who: '霧生', text: '予約は、20時5分……。いまの話とは、ずれている気がします' }],
  E2: [{ who: '雨宮', text: '2階のカメラ……。黒田さんは、20時から部屋でした。でも、いまの話とは……' }],
  E3: [{ who: '霧生', text: '上の床の、血のしみ……。いまの話には、つながりません' }],
  E4: [{ who: '雨宮', text: '黒田さんのスマホ……。配信のあいだ、ずっと打ってました。でも、それが、いま……？' }],
  E5: [{ who: '月城', text: '「起きたか」……。いまの話とは、ちがう気がします' }],
  E7: [
    { who: '月城', text: '3年前の切り抜きです。今夜のことでは、ありません' },
    { who: 'やにかわ', text: 'むかし燃やした人は、いまも燃やすんだね', comments: ['たしかに', '#黒田を逮捕しろ'] },
  ],
  E8: [{ who: '霧生', text: 'ボタンを押すところ……。いまの話を崩すものでは、なさそうです' }],
  N1: [{ who: '霧生', text: '20時5分、ミナトさんは生きていた。……でも、いまの話とは別です' }],
  N2: [{ who: '雨宮', text: '黒田さんは、20時から部屋の中……。いまの話とは、ちがいます' }],
  N3: [{ who: '霧生', text: '上で殴られた。……それは、いまの話とは別ですね' }],
  N4: [{ who: '雨宮', text: '黒田さんは、ずっとリビング……。でも、いまの話とは' }],
};
const YANI_WIN: Line[] = [
  { who: 'やにかわ', text: 'ほらね。黒田くんで、合ってるんだよ', comments: ['ほらね', '#黒田を逮捕しろ'] },
  { who: 'やにかわ', text: 'ふう……。関係ないものは、しまっておこうね', comments: ['スタッフ何してんの'] },
  { who: 'やにかわ', text: 'それも、黒田くんだね', comments: ['草', '確定'] },
];

// ---------------------------------------------------------------- 状態
const INS: Record<string, Insight> = Object.fromEntries(INSIGHTS.map((x) => [x.id, x]));
export const insight = (id: string): Insight => INS[id];
const clone = (s: GState): GState => structuredClone(s);
const OP_FLOOR: Partial<Op> = { kuroda: 12, fan: 4 };

export function shiftOp(op: Op, d: Partial<Op>): Op {
  const keys = Object.keys(op) as (keyof Op)[];
  const raw = keys.map((k) => Math.max(OP_FLOOR[k] ?? 0, op[k] + (d[k] ?? 0)));
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const scaled = raw.map((v) => (v * 100) / sum);
  const out = scaled.map(Math.floor);
  let rest = 100 - out.reduce((a, b) => a + b, 0);
  scaled
    .map((v, i) => [v - Math.floor(v), i] as const)
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (rest > 0) {
        out[i]++;
        rest--;
      }
    });
  return Object.fromEntries(keys.map((k, i) => [k, out[i]])) as unknown as Op;
}

export function newGame(): Step {
  const s: GState = {
    t: 0,
    deadline: DEADLINE,
    round: 0,
    misses: 0,
    result: null,
    hand: [...HAND],
    table: [],
    got: {},
    op: { kuroda: 56, fan: 16, unsure: 16, evidence: 8, himuro: 4 },
    logs: ROUNDS.map(() => ({ misses: 0, hints: 0 })),
  };
  return { s, lines: [...ROUNDS[0].intro] };
}

export const current = (s: GState): Round => ROUNDS[Math.min(s.round, ROUNDS.length - 1)];
export const loopOf = (s: GState): Stmt[] => current(s).loop;
export const redOf = (s: GState, id: string): Red | undefined => current(s).loop.find((x) => x.red?.id === id)?.red;
export const clockText = (t: number): string => {
  const m = 23 * 60 + t;
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
};
export const solvedBy = (s: GState): number => s.logs.filter((l) => l.via && l.via !== 'told').length;

function clear(s: GState, lines: Line[], via: Via, shown: string[]) {
  const r = current(s);
  const x = INS[r.insight];
  if (via !== 'told') {
    const ctx: Ctx = { table: new Set(s.table), offered: shown, via: via === 'relay' ? 'relay' : 'hand', phase: r.phase };
    lines.push(...x.lines(ctx));
    s.op = shiftOp(s.op, { kuroda: -6, evidence: 4, unsure: 3 });
  } else {
    s.op = shiftOp(s.op, { himuro: 8, kuroda: -2, unsure: -2 });
  }
  s.got[x.id] = { by: r.by, via };
  for (const a of x.also?.(r.phase) ?? []) s.got[a] = { by: r.by, via };
  for (const c of x.reveal ?? []) if (!s.table.includes(c)) s.table.push(c);
  if (x.card && via !== 'told') {
    if (!s.hand.includes(x.card)) s.hand.push(x.card);
    if (!s.table.includes(x.card)) s.table.push(x.card);
  }
  s.logs[s.round] = { ...s.logs[s.round], via };
  lines.push(...r.after);
  if (r.after.some((l) => l.kind === 'crack')) s.op = shiftOp(s.op, { kuroda: -8, unsure: 5, evidence: 4 });
  s.round++;
  s.misses = 0;
  if (s.round < ROUNDS.length) {
    lines.push(...ROUNDS[s.round].intro);
    return;
  }
  const told = s.logs.filter((l) => l.via === 'told').length;
  s.result = told >= 3 ? 'weak' : 'win';
  if (s.result === 'win') {
    s.op = shiftOp(s.op, { kuroda: -8, unsure: 6, evidence: 4, himuro: 3 });
    lines.push(...WIN_BASE, ...(told === 0 ? WIN_OWN : WIN_LED));
  } else {
    lines.push(
      { who: '', kind: 'crack', text: 'やにかわの説は、くずれた。でも……', sfx: 'clank' },
      { who: 'やにかわ', text: 'ふう……。ぜんぶ、氷室さんの推理だね' },
      { who: 'やにかわ', text: 'スタッフさんが言うことなら、ぼくは、信じないよ', comments: ['スタッフの自作自演？', 'スタッフあやしすぎ'] },
      { who: '氷室', kind: 'inner', text: '3人とも、わたしを見ていた。自分の目では、何も見ていなかった' },
    );
  }
}

function endCheck(s: GState, lines: Line[]) {
  if (!s.result && s.t >= s.deadline) {
    s.result = 'time';
    lines.push({ who: '', kind: 'sys', text: clockText(s.deadline) }, ...LOSE_TIME);
  }
}

function miss(s: GState, lines: Line[]) {
  s.misses++;
  s.logs[s.round] = { ...s.logs[s.round], misses: s.logs[s.round].misses + 1 };
  s.t += COST.miss;
  s.op = shiftOp(s.op, { kuroda: 4, fan: 1, unsure: -3, evidence: -2 });
  if (s.misses >= MAX_MISS) {
    lines.push({ who: '', kind: 'sys', text: 'もう、やりなおせない。' }, ...current(s).forced);
    clear(s, lines, 'told', []);
  }
}

/** 赤い言葉に、手持ちを1つ見せる */
export function show(s0: GState, redId: string, card: string): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  const rd = redOf(s, redId);
  if (s.result || !rd || !s.hand.includes(card)) return { s, lines };
  const r = current(s);
  s.t += COST.show;
  if (!s.table.includes(card)) s.table.push(card);
  lines.push({ who: '氷室', text: `……「${rd.phrase}」。これを、見てください` });
  lines.push({ who: '', kind: 'sys', text: `（${CARDS[card].title}）` });
  if (rd.weak && r.answers.includes(card)) {
    clear(s, lines, CARDS[card].kind === 'reason' ? 'relay' : 'hand', [card]);
  } else if (!rd.weak) {
    lines.push({ who: NAME[r.by], text: '……いまの言葉に、おかしなところは、ないと思います' }, { who: 'やにかわ', text: 'そうだね。本当のことだからね' });
    miss(s, lines);
  } else {
    const w = WRONG[card] ?? [];
    lines.push(...w);
    if (!w.some((l) => l.who === 'やにかわ')) lines.push(YANI_WIN[s.logs[s.round].misses % YANI_WIN.length]);
    miss(s, lines);
  }
  endCheck(s, lines);
  return { s, lines };
}

/** 赤い言葉を、指摘だけする（ヒント） */
export function point(s0: GState, redId: string): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  const rd = redOf(s, redId);
  if (s.result || !rd) return { s, lines };
  s.t += COST.point;
  s.logs[s.round] = { ...s.logs[s.round], hints: s.logs[s.round].hints + 1 };
  lines.push({ who: '氷室', text: `……いまの「${rd.phrase}」というのは、本当でしょうか` });
  if (rd.weak) lines.push(...current(s).hint);
  else lines.push({ who: '霧生', text: 'それは、本当のことだと思いますよ' }, { who: 'やにかわ', text: 'そうだよ。ぼくは、本当のことしか言わないからね' });
  endCheck(s, lines);
  return { s, lines };
}

/** 会話が1周した（時間が進む） */
export function lap(s0: GState): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  if (s.result) return { s, lines };
  s.t += COST.lap;
  s.op = shiftOp(s.op, { kuroda: 2, unsure: -1, evidence: -1 });
  endCheck(s, lines);
  return { s, lines };
}
