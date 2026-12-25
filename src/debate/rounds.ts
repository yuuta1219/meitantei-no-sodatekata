/**
 * 討論パートの試作（/debate/）の決まり。画面は main.tsx、推理の文は data.ts（INSIGHTS）。テストは tests/debate.test.ts。
 *
 * 12/21 本人:
 *   「超シンプルに」「会話はループでいいけど、ちゃんとめっちゃ会話して」
 *   「毎回氷室がわたすのはおかしい。1回目は氷室でOK（氷室がヒント → 探偵が詰まる → アイテムを渡して成功 → ありがとうございます、氷室さん）」
 *   「それ以降は、討論の前にアイテムを渡すゲームが成功していた前提で、正しい文字をクリックするだけで、探偵が自分で気づく」
 *   「アイテムを渡せていなかった場合は、何も起きない」「成功するとアイテムは消える」
 *   「一周したら、氷室の『まずい、気づいていない……もう一度話してもらおう』をクリックして、討論をやりなおす」
 *   （12/21 あとで変更）「アイテム渡してない場合は、最初に特別演出として『……誰も気づいていない話だ。私が言うしかない』ってコメントが入って始まる。
 *     赤色はなし。最後まで行ったら、氷室が答えを言う（失敗パターンが流れる）」→ isLost・LOST_OPEN・lapEnd
 *
 * ■ 遊び方
 *   論点が5つ。4人の会話（12行くらい）が流れる。会話の中の赤い言葉を押す。
 *   - はずれ（本当のこと・崩す手がかりのない、あやしい主張やうそ）を押すと、まちがい
 *   - 正しい言葉を押すと:
 *       氷室の論点（mode: himuro。いまは論点1）… 氷室がヒントを言う → 探偵が詰まる → 氷室の手持ちから1つ選んで渡す
 *       探偵の論点（mode: held）… 気づける探偵が、答えのアイテムを持っていれば、カットインで気づく
 *   探偵が答えのアイテムを持っていない論点（探索で渡せていない）は、はじめに氷室の「だれも、気づいていない話だ。わたしが、言うしかない」が出て、
 *   会話は赤い言葉なしで流れる。1周したら、氷室が自分で言ってしまって（3回まちがえたときと同じ）、次の論点へ
 *   まちがえてよいのは、1つの論点につき3回まで。こえると、氷室が自分で言ってしまって、次の論点へ。
 *   会話が1周しても解けなければ止まる（氷室の心の声を押すと、もう一度）。1周ごとに時間が進む。
 *   真の探偵が1人もいないと失敗（下の「真の探偵」）。2時（やにかわの「まとめの配信」）をこえても失敗。
 *
 * ■ 討論の前のゲーム（アイテムを探偵に渡す。まだ作っていない）で、だれが何を持っているか = HELD。試すときは URL の ?lack=E3,E5 で「渡せていない」にできる
 *
 * ■ 討論は2つ（12/21 本人「一旦これで作って」。法廷パロの流れ）。DEBATES の d1・d2
 *   d1 = 討論1「地下の密室」（debate1.ts。2章 カフェ → 探索1 のあと。22:45〜23:15）
 *   d2 = 討論2「やにかわの説を崩す」（ここの ROUNDS。2章 ケーキの箱 → 探索2 のあと。0:00〜2:00）
 *   状態（GState）には、どちらの討論か（debate）だけを持つ（関数は structuredClone できないので）
 * ■ 真の探偵（12/21 本人「自分で気づいた人」）: 討論1・2で、自分の論点を、氷室に言われずに全部気づけた探偵。
 *   d2 の終わりで、out（d1 で氷室が言ってしまった探偵と、探索で手がかりを渡せていない探偵）を引いて決める。
 *   0人 → 失敗（weak）。3人 → WIN_OWN（真エンド）。1〜2人 → WIN_LED（まかせる相手をえらぶ）
 */
import { KIME } from './faces';
import { CARDS, DETS, INSIGHTS, LOSE_TIME, NAME, WIN_BASE, WIN_LED, WIN_OWN, type Ctx, type Det, type Insight, type Line, type Op, type Phase } from './data';
import { D1_END, D1_LOSE, D1_ROUNDS, D1_WRONG } from './debate1';
import { D0_DECOY, D0_END, D0_RETRY, D0_ROUNDS } from './debate0';
import { D3_DECOY, D3_END, D3_RETRY, D3_ROUNDS } from './debate3';
import { D4_END, D4_ROUNDS } from './debate4';
import { D5_ROUNDS } from './debate5';
import { DN_DECOY, DN_ROUNDS } from './debaten';
import { DECOY_REPLY } from './decoys';
import { FINAL_STAGE_OF_ROUND } from './chat';

export const DEADLINE = 120;
/** 1つの論点で、この回数まちがえると、氷室が言ってしまう（まちがえてよいのは MAX_MISS - 1 回） */
export const MAX_MISS = 3;
/** 1つの論点で、まちがえてよい回数（説明・左上の丸・渡す窓の「あと◯回」は、これを使う） */
export const SAFE_MISS = MAX_MISS - 1;
/**
 * 左上の時計の進み（分）。12/24 本人「間違えていい回数で」: 時間切れはなくした（失敗は、まちがいの回数だけ）。
 * 時計は、しめきり（deadline）の1分前で止まる（やにかわの配信の時刻をこえて見えないように）
 */
export const COST = { lap: 3, give: 5, miss: 8 } as const;
function tick(s: GState, m: number) {
  s.t = Math.min(s.t + m, Math.max(s.t, s.deadline - 1));
}
/** 氷室の手持ち（氷室の論点で、ここから選んで渡す） */
export const HAND = ['E1', 'E6', 'E7', 'E8'];
/** 討論の前のゲームで、探偵に渡せていた（はずの）アイテム */
export const HELD: Record<Det, string[]> = { kiryu: ['E3'], kamishiro: ['E2', 'E4'], tsukishiro: ['E5'] };

export type Via = 'hand' | 'relay' | 'told';
export type DebateId = 'dn' | 'd0' | 'd1' | 'd2' | 'd3' | 'd4' | 'd5';
/** 論点で気づく人。やにかわは、練習の討論（d0）だけ（プレイヤーがやにかわになる） */
export type Noticer = Det | 'yanikawa';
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
  /**
   * himuro = 氷室がヒントを出して、手持ちを渡す／held = 探偵が、持っているアイテムで自分で気づく／self = 練習の討論で、やにかわ（プレイヤー）が自分の手がかりで気づく／
   * speech = 押すところのない語り（最後の討論で、氷室が笑いながら、ぜんぶ話す）。1周したら、次へ
   */
  mode: 'himuro' | 'held' | 'self' | 'speech';
  intro: Line[];
  loop: Stmt[];
  /** 正しいアイテム（どれか1つ）。himuro なら氷室の手持ちから、held なら探偵が持っているもの */
  answers: string[];
  /** 気づく探偵（練習の討論だけ、やにかわ） */
  by: Noticer;
  insight: string;
  /** 結果の画面に出す、気づいたこと（無ければ INSIGHTS の label） */
  label?: string;
  /** 推理の文（無ければ INSIGHTS の lines を使う。討論1は、ここに書く） */
  insightLines?: Line[];
  /** カットインのひとこと（'' なら、その探偵の決め台詞 KIME） */
  cutin: string;
  /** himuro の論点で、正しい言葉を押したあと（氷室のヒント → 探偵が詰まる） */
  lead?: Line[];
  /** himuro の論点で、正しく渡せたあと（カットインのあと、推理の前） */
  thanks?: Line[];
  /** himuro の論点で、渡すときの氷室のひとこと（ないときは「霧生さん。これを」） */
  giveLine?: string;
  /** himuro の論点で、正しいものを渡したときに見せるもの（記録の絵など。ないときは、渡したものの名前）。糸がほどける前 */
  given?: Line[];
  /** himuro の論点で、まちがったものを渡したとき（この論点だけの返事。ないときは、討論の wrong） */
  wrong?: Record<string, Line[]>;
  forced: Line[];
  after: Line[];
  /** 前の論点のつづき（左上の論点の番号をふやさない。最後の討論で、氷室のカットインのあと） */
  twist?: boolean;
  /** カットインを3人で（最後の討論の決定撃） */
  trio?: boolean;
  /** この論点をこえたときの、アンケートの動き（ないときは、討論の opOnClear） */
  op?: Partial<Op>;
}
export interface RoundLog {
  misses: number;
  hints: number;
  via?: Via;
}
export interface GState {
  /** どちらの討論か */
  debate: DebateId;
  /** 真の探偵になれない探偵（討論1で氷室が言ってしまった・探索で手がかりを渡せていない） */
  out: Det[];
  /** 討論2の終わりで決まる、真の探偵 */
  grown?: Det[];
  t: number;
  deadline: number;
  round: number;
  misses: number;
  result: Result | null;
  /** 氷室の手持ち */
  hand: string[];
  /** 探偵が持っているアイテム */
  held: Record<Det, string[]>;
  /** 氷室の論点で、渡すものを選んでいるところ */
  awaiting: boolean;
  table: string[];
  got: Record<string, { by: Noticer; via: Via }>;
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
      { who: '', kind: 'sys', text: '0:00　リビング' },
      { who: '', kind: 'sys', text: '物置のほうから、もう音はしない。' },
      { who: 'やにかわ', text: 'ふう……。2時に、まとめの配信をするよ。それまでに、もう一回おさらいだね', comments: ['寝ない', 'まとめ待機', '名探偵やにかわ'] },
      { who: '氷室', kind: 'inner', text: '20時半。あの人は、生きていた' },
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
    mode: 'himuro',
    answers: ['E1'],
    by: 'kiryu',
    insight: 'i1',
    cutin: KIME.霧生,
    lead: [
      { who: '氷室', text: '……撮影のときに、でしょうか' },
      { who: '霧生', text: '撮影のときに……。うーん。何か、引っかかります' },
      { who: '霧生', text: '録画は、流す時刻を、前もって決めておくもの……。あれが、あれば……' },
    ],
    thanks: [{ who: '霧生', text: 'ありがとうございます、氷室さん' }],
    forced: [
      { who: '氷室', text: '……配信は、20時5分に、離れのパソコンで予約されています。ミナトさんの指紋でしか、ひらかないパソコンです' },
      { who: 'やにかわ', text: '氷室さん、よく知ってるね。スタッフだからかな', comments: ['スタッフくわしすぎ', 'なんで知ってんの'] },
    ],
    after: [],
  },
  {
    id: 'r2',
    phase: 'B',
    title: 'ミナトくんの指紋で、予約した',
    intro: [{ who: 'やにかわ', text: 'ふう……。予約、ね', comments: ['え', '20時5分？', 'ソース出た'] }],
    loop: [
      { who: 'やにかわ', text: 'あのパソコンは、指紋でひらくんだったね' },
      { who: '霧生', text: 'ええ。登録してあるのは、ミナトさんの指紋だけです' },
      { who: 'やにかわ', text: '死んだ人の指紋でも、ひらくよ。スマホだって、そうだからね', red: R('r2a', '死んだ人の指紋でも、ひらく'), comments: ['こわ', 'それはそう'] },
      { who: '雨宮', text: 'え……そういうもの、なんですか' },
      { who: '月城', text: 'やにかわさん、それ、試したことがあるんですか' },
      { who: 'やにかわ', text: 'ないよ。名探偵は、試さなくてもわかるんだね', comments: ['草', 'うさぎ有能'] },
      { who: 'やにかわ', text: 'つまり、黒田くんが、ミナトくんの指紋で予約したんだよ', red: R('r2b', 'ミナトくんの指紋で予約した', true), comments: ['天才か', '#黒田を逮捕しろ'] },
      { who: '霧生', text: '予約した時刻は、20時5分でした' },
      { who: 'やにかわ', text: 'カメラの時計なんて、5分くらい、ずれるものだね', red: R('r2c', '5分くらい、ずれる') },
      { who: '雨宮', text: '……ずれますかね' },
      { who: '月城', text: '黒田さんが20時に2階へ上がっていったところまでは、みんなで見ましたね' },
      { who: 'やにかわ', text: 'そのあとは、見なくていいよ。犯人は決まってるんだから', comments: ['見ろよ', 'それな'] },
    ],
    mode: 'held',
    answers: ['E2'],
    by: 'kamishiro',
    insight: 'i2',
    cutin: KIME.雨宮,
    forced: [
      { who: '氷室', text: '……黒田さんは、20時から20時52分まで、部屋を出ていません' },
      { who: 'やにかわ', text: '……氷室さん、カメラを見てたんだね', comments: ['スタッフ何者', 'なんでそれ知ってんの'] },
    ],
    after: [
      { who: '', kind: 'crack', text: '「撮影のときに、殺された」が、くずれた', sfx: 'crack' },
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
    mode: 'held',
    answers: ['E3'],
    by: 'kiryu',
    insight: 'i3',
    cutin: KIME.霧生,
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
    mode: 'held',
    answers: ['E4'],
    by: 'kamishiro',
    insight: 'i4',
    cutin: KIME.雨宮,
    forced: [
      { who: '氷室', text: '……黒田さんは、20時52分からずっと、このリビングにいました' },
      { who: 'やにかわ', text: '氷室さんは、なんでも覚えてるね', comments: ['スタッフこわ', 'スタッフあやしくね'] },
    ],
    after: [
      { who: '', kind: 'crack', text: '「落ちたときに、死んだ」が、くずれた', sfx: 'crack' },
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
    mode: 'held',
    answers: ['E5'],
    by: 'tsukishiro',
    insight: 'i5',
    cutin: KIME.月城,
    forced: [
      { who: '氷室', text: '……黒田さんは、カメラの前で押して、あとで「起きたか」と聞きました。ドッキリだと、信じていたんです' },
      { who: 'やにかわ', text: '……氷室さんは、黒田くんの味方なんだね', comments: ['スタッフ黒田の味方？', 'かばってる？'] },
    ],
    after: [],
  },
];

/** 氷室の論点で、まちがったものを渡したとき */
export const WRONG: Record<string, Line[]> = {
  // 12/23 本人「ハズレ回答は面白いやり取り考えて」
  E6: [
    { who: '霧生', text: '録画の最後……。殴られたところは、何度見ても同じです' },
    { who: 'やにかわ', text: '何度見ても、黒田くんの殴り方は、へただね', comments: ['へた', '草'] },
    { who: '霧生', text: '……いま足りないのは、これではありません' },
  ],
  E7: [
    { who: '霧生', text: '……3年前の動画、ですね。今夜のことでは、ありません' },
    { who: 'やにかわ', text: 'むかし燃やした人は、いまも燃やすんだね', comments: ['たしかに', '#黒田を逮捕しろ'] },
  ],
  E8: [
    { who: '霧生', text: 'ボタンを押すところ……。それは、もっとあとの時間の話です' },
    { who: 'やにかわ', text: '黒田くん、ボタンを押すとき、ちょっと楽しそうだね', comments: ['楽しそう', '草'] },
    { who: '月城', text: '……言われてみれば' },
  ],
};
/** はずれの赤い言葉を押したとき（順に使う） */
export const DECOY: Line[][] = [
  [{ who: 'やにかわ', text: 'そうだね。それは、本当のことだよ' }, { who: '氷室', kind: 'inner', text: '……ちがう。そこじゃない' }],
  [{ who: '月城', text: '……それは、そのとおりだと思いますけど' }, { who: '氷室', kind: 'inner', text: '……そこを止めても、だれも気づかない' }],
  [{ who: '霧生', text: 'その話に、おかしなところは、ないと思います' }, { who: 'やにかわ', text: 'ほらね。ぼくは、本当のことしか言わないんだよ' }],
];
export const YANI_WIN: Line[] = [
  { who: 'やにかわ', text: 'ほらね。黒田くんで、合ってるんだよ', comments: ['ほらね', '#黒田を逮捕しろ'] },
  { who: 'やにかわ', text: 'ふう……。関係ないものは、しまっておこうね', comments: ['スタッフ何してんの'] },
  { who: 'やにかわ', text: 'それも、黒田くんだね', comments: ['草', '確定'] },
];

// ---------------------------------------------------------------- 討論の一覧
export interface Debate {
  id: DebateId;
  /** 始まりの時刻（0:00 からの分。24*60 = 翌0:00） */
  start: number;
  deadline: number;
  /** しめきりの名前（左上の時計の横） */
  until: string;
  /** はじめの説明 */
  kicker: string;
  heading: string;
  goal: string;
  hand: string[];
  held: Record<Det, string[]>;
  rounds: Round[];
  wrong: Record<string, Line[]>;
  /** 時間切れ */
  lose: Line[];
  /**
   * 練習の討論（d0。12/22 本人「ゲームオーバーなし」）: まちがいの上限も時間切れもない。
   * retry = 1周したときの窓（だれが・立ち絵・ことば）、decoy = まちがえたときの返事、opStart / opOnClear = アンケートのはじめと、くずすたびの動き、end = 全部くずしたあと
   */
  practice?: boolean;
  retry?: { who: string; sprite: string; text: string[] };
  decoy?: Line[][];
  opStart?: Op;
  opOnClear?: Partial<Op>;
  end?: Line[];
  /** 円卓に立つ人（ないときは、霧生・やにかわ・雨宮・月城） */
  cast?: string[];
  /**
   * 最後の討論（d3。真エンド「三人の答え」）: 練習の討論と同じく、まちがいの上限も時間切れもない。
   * 全部くずしたら結果の画面を出さずに、そのまま紙芝居へ（12/23 本人）
   */
  final?: boolean;
  /**
   * 小さな討論（dn。1章の夕食「にんじん消失事件」。12/25）: まちがいの上限も時間切れもない。配信していない時間なので、LIVE の札・コメント欄・アンケートを出さない。
   * 全部くずしたら、結果の画面を出さずに、そのまま紙芝居へ
   */
  mini?: boolean;
  /** 討論の曲（ないときは、討論1 = debate-1、討論2 = debate-2、練習 = yanikawa-theory） */
  bgm?: string;
  /** アンケートの問いと、答えの分け方（ないときは「黒田が犯人だと思う？」。12/23 本人「アンケートも氷室になるかんじ」） */
  poll?: { q: string; opts: { label: string; keys: (keyof Op)[]; cls: string }[] };
  /** 最後の討論: 論点の番号ごとの、流れるコメントの段（chat.ts の FINAL_POOL の番号。いちばん最後は、全部くずれたあと） */
  chatStages?: number[];
}
/** 最後の討論のアンケート（「氷室が犯人だと思う？」） */
const HIMURO_POLL: Debate['poll'] = {
  q: '氷室が犯人だと思う？',
  opts: [
    { label: '思う', keys: ['himuro'], cls: 'yes' },
    { label: 'まだわからない', keys: ['unsure', 'evidence'], cls: 'mid' },
    { label: '黒田だと思う', keys: ['kuroda', 'fan'], cls: 'sus' },
  ],
};
/** エンディングの討論（雨宮・月城）の、共通のところ */
const ENDING_DEBATE = {
  start: 2 * 60 + 10,
  deadline: 9999,
  until: '',
  kicker: '最後の討論',
  goal: 'わたしの言い訳を、ぜんぶ崩してもらえば、おわり。',
  hand: [],
  wrong: {},
  lose: [],
  final: true,
  retry: D3_RETRY,
  decoy: D3_DECOY,
  opStart: { kuroda: 14, fan: 10, unsure: 32, evidence: 26, himuro: 18 },
  opOnClear: { himuro: 18, kuroda: -4, fan: -3, unsure: -6, evidence: -5 },
  bgm: 'truth-approach',
  poll: HIMURO_POLL,
};
export const DEBATES: Record<DebateId, Debate> = {
  // 小さな討論「にんじん消失事件」（debaten.ts。12/25 本人。1章の夕食。ゲームではじめての討論）。霧生は、ふたの取っ手の白い毛を見ている
  dn: {
    id: 'dn',
    start: 18 * 60 + 5,
    deadline: 9999,
    until: '',
    kicker: '小さな討論',
    heading: 'にんじん消失事件',
    goal: 'やにかわさんの話の、手がかりと食い違う言葉を押せば、おわり。',
    hand: [],
    held: { kiryu: ['fur'], kamishiro: [], tsukishiro: [] },
    rounds: DN_ROUNDS,
    wrong: {},
    lose: [],
    mini: true,
    decoy: DN_DECOY,
    end: [],
    cast: ['kiryu', 'yanikawa', 'kamishiro', 'tsukishiro', 'kuroda'],
    bgm: 'yanikawa-theory',
  },
  d0: {
    id: 'd0',
    start: 22 * 60 + 10,
    deadline: 9999,
    until: '',
    kicker: '練習の討論',
    heading: 'やにかわの推理',
    goal: '3つの論点を、やにかわといっしょにくずせば、おわり。',
    hand: ['Y1', 'Y2', 'Y3', 'Y4'],
    held: { kiryu: [], kamishiro: [], tsukishiro: [] },
    rounds: D0_ROUNDS,
    wrong: {},
    lose: [],
    practice: true,
    retry: D0_RETRY,
    decoy: D0_DECOY,
    // アンケート「思う」= kuroda + fan。はじめは、やにかわをうたがう人（evidence）が多く、ファン（fan）は少し。当てるたびにファンがふえる（12/22 本人）
    opStart: { kuroda: 4, fan: 7, unsure: 50, evidence: 35, himuro: 4 },
    opOnClear: { fan: 26, kuroda: 10, evidence: -20, unsure: -12 },
    end: D0_END,
    cast: ['kiryu', 'yanikawa', 'kamishiro', 'tsukishiro', 'kuroda'],
  },
  d1: {
    id: 'd1',
    start: 22 * 60 + 45,
    deadline: 30,
    until: 'やにかわの配信まで',
    kicker: '第1回討論',
    heading: '密室の話を、崩させる',
    goal: '2つの論点を、探偵に崩させれば成功。',
    hand: ['K1', 'K2', 'E4', 'E7'],
    held: { kiryu: ['K4'], kamishiro: [], tsukishiro: [] },
    rounds: D1_ROUNDS,
    wrong: D1_WRONG,
    lose: D1_LOSE,
  },
  d2: {
    id: 'd2',
    start: 24 * 60,
    deadline: DEADLINE,
    until: 'まとめの配信まで',
    kicker: '第2回討論',
    heading: 'やにかわの説を、崩させる',
    goal: '5つの論点を、探偵に崩させれば成功。',
    hand: HAND,
    held: HELD,
    rounds: ROUNDS,
    wrong: WRONG,
    lose: LOSE_TIME,
  },
  d3: {
    id: 'd3',
    start: 2 * 60 + 10,
    deadline: 9999,
    until: '',
    kicker: '最後の討論',
    heading: '三人の答え',
    goal: 'わたしの言い訳を、ぜんぶ崩してもらえば、おわり。',
    hand: [],
    // 3人とも真の探偵なので、探索で手がかりを全部持っている（霧生 = 離れの床の血のしみ、雨宮 = 全員の靴・2階の廊下のカメラ（討論2で使った記録を、こんどは終わりまで見る）、月城 = 3年前の切り抜き・応募書類）
    held: { kiryu: ['E3'], kamishiro: ['shoes', 'E2'], tsukishiro: ['clip', 'resume'] },
    rounds: D3_ROUNDS,
    wrong: {},
    lose: [],
    final: true,
    retry: D3_RETRY,
    decoy: D3_DECOY,
    // アンケートは「氷室が犯人だと思う？」。はじめは、まだわからない人が多い。くずすたびに「思う」がふえる（最後の論点の、氷室のカットインでは、少しもどる）
    opStart: { kuroda: 14, fan: 10, unsure: 32, evidence: 26, himuro: 18 },
    opOnClear: { himuro: 15, kuroda: -4, fan: -3, unsure: -5, evidence: -4 },
    end: D3_END,
    bgm: 'truth-approach',
    chatStages: FINAL_STAGE_OF_ROUND,
    poll: HIMURO_POLL,
  },
  // 雨宮のエンディング「雨宮の答え」（debate4.ts）。雨宮は、探索で 2階の廊下の記録・全員の靴 を持っていた
  d4: {
    ...ENDING_DEBATE,
    id: 'd4',
    heading: '雨宮の答え',
    held: { kiryu: [], kamishiro: ['E2', 'shoes'], tsukishiro: [] },
    rounds: D4_ROUNDS,
    end: D4_END,
    chatStages: [0, 1, 2],
  },
  // 月城のエンディング「月城の答え」（debate5.ts）。月城は、探索で 3年前の切り抜き・企画ノート・応募書類 を持っていた
  d5: {
    ...ENDING_DEBATE,
    id: 'd5',
    heading: '月城の答え',
    held: { kiryu: [], kamishiro: [], tsukishiro: ['clip', 'note', 'resume'] },
    rounds: D5_ROUNDS,
    end: [],
    chatStages: [6, 6, 6, 7],
  },
};
/** まちがいの上限・時間切れがない討論（練習の討論・最後の討論） */
export const noFail = (d: Debate): boolean => !!(d.practice || d.final || d.mini);
export const debateOf = (s: GState): Debate => DEBATES[s.debate];

// ---------------------------------------------------------------- 状態
const INS: Record<string, Insight> = Object.fromEntries(INSIGHTS.map((x) => [x.id, x]));
export const insight = (id: string): Insight => INS[id];
const clone = (s: GState): GState => structuredClone(s);
const OP_FLOOR: Partial<Op> = { kuroda: 12, fan: 4 };

/** floor = それより下がらない割合（最後の討論は、黒田派がいなくなってよいので、なし） */
export function shiftOp(op: Op, d: Partial<Op>, floor: Partial<Op> = OP_FLOOR): Op {
  const keys = Object.keys(op) as (keyof Op)[];
  const raw = keys.map((k) => Math.max(floor[k] ?? 0, op[k] + (d[k] ?? 0)));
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

/** アンケートを動かす（最後の討論は、下がりきってよい） */
const shift = (s: GState, d: Partial<Op>) => {
  s.op = shiftOp(s.op, d, debateOf(s).final ? {} : OP_FLOOR);
};

/** 討論を始める。lack = 探索で渡せていないもの、out = 真の探偵になれない探偵（討論1で氷室が言ってしまった・探索で渡せていない） */
export function newGame(lack: string[] = [], debate: DebateId = 'd2', out: Det[] = []): Step {
  const d = DEBATES[debate];
  const held = Object.fromEntries(Object.entries(d.held).map(([k, xs]) => [k, xs.filter((x) => !lack.includes(x))])) as Record<Det, string[]>;
  const s: GState = {
    debate,
    out: [...out],
    t: 0,
    deadline: d.deadline,
    round: 0,
    misses: 0,
    result: null,
    hand: [...d.hand],
    held,
    awaiting: false,
    table: [],
    got: {},
    op: d.opStart ?? { kuroda: 56, fan: 16, unsure: 16, evidence: 8, himuro: 4 },
    logs: d.rounds.map(() => ({ misses: 0, hints: 0 })),
  };
  return { s, lines: introOf(s) };
}

const roundsOf = (s: GState): Round[] => DEBATES[s.debate].rounds;
export const current = (s: GState): Round => roundsOf(s)[Math.min(s.round, roundsOf(s).length - 1)];
/**
 * いまの論点が、探偵の論点なのに、その探偵が答えのアイテムを持っていない（探索で渡せていない）か。
 * そのときは、赤い言葉なしで会話が流れて、1周したら氷室が言ってしまう（12/21 本人）
 */
export const isLost = (s: GState): boolean => {
  if (s.result) return false;
  const r = current(s);
  return r.mode === 'held' && r.by !== 'yanikawa' && !r.answers.some((c) => s.held[r.by as Det]?.includes(c));
};
/** 渡せていない論点の始まりの特別な演出（12/21 本人「……誰も気づいていない話だ。私が言うしかない」） */
export const LOST_OPEN: Line[] = [{ who: '氷室', kind: 'lost', text: '……だれも、気づいていない話だ。わたしが、言うしかない' }];
/** 論点の入り（渡せていない論点なら、特別な演出をつける） */
const introOf = (s: GState): Line[] => [...current(s).intro, ...(isLost(s) ? LOST_OPEN : [])];
export const loopOf = (s: GState): Stmt[] => current(s).loop;
export const redOf = (s: GState, id: string): Red | undefined => current(s).loop.find((x) => x.red?.id === id)?.red;
/** 左上の時計。start = 討論の始まり（0:00 からの分）。無ければ討論2 */
export const clockText = (t: number, start = DEBATES.d2.start): string => {
  const m = start + t;
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
};
export const solvedBy = (s: GState): number => s.logs.filter((l) => l.via && l.via !== 'told').length;
/** この討論で、氷室が言ってしまった論点の探偵 */
export const toldDets = (s: GState): Det[] => [...new Set(roundsOf(s).filter((_, i) => s.logs[i]?.via === 'told').map((r) => r.by))].filter((b): b is Det => b !== 'yanikawa');

/** 論点をこえる。気づいた人のカットインと推理（または、氷室が言ってしまう）。使ったアイテムは消える */
function clear(s: GState, lines: Line[], via: Via, used?: string) {
  const r = current(s);
  const x: Insight | undefined = INS[r.insight];
  const rounds = roundsOf(s);
  if (via !== 'told') {
    // 赤い糸: 探偵の論点では、ここで巻きついてほどける。氷室の論点では、正しい言葉を押したときに巻きついているので、ほどけるだけ
    if (r.mode === 'held' || r.mode === 'self') lines.push({ who: NAME[r.by], kind: 'bind', text: '' });
    lines.push({ who: NAME[r.by], kind: 'unbind', text: '' });
    lines.push({ who: NAME[r.by], kind: 'cutin', text: r.cutin || KIME[NAME[r.by] as keyof typeof KIME], sfx: 'cutin', ...(r.trio ? { trio: true } : {}) });
    if (r.mode === 'himuro') lines.push(...(r.thanks ?? []));
    else if (used) lines.push({ who: '', kind: 'sys', text: `（${NAME[r.by]}が持っていた「${CARDS[used].title}」）` });
    const ctx: Ctx = { table: new Set(s.table), offered: used ? [used] : [], via: 'hand', phase: r.phase };
    lines.push(...(r.insightLines ?? x?.lines(ctx) ?? []));
    shift(s, r.op ?? debateOf(s).opOnClear ?? { kuroda: -6, evidence: 4, unsure: 3 });
  } else {
    shift(s, { himuro: 8, kuroda: -2, unsure: -2 });
    // 氷室の論点で巻きついていた糸は、氷室が言ってしまったところで、ほどける
    if (r.mode === 'himuro' && s.awaiting) lines.push({ who: NAME[r.by], kind: 'unbind', text: '' });
  }
  if (used) {
    s.hand = s.hand.filter((c) => c !== used);
    if (r.by !== 'yanikawa') s.held = { ...s.held, [r.by]: s.held[r.by].filter((c) => c !== used) };
    if (!s.table.includes(used)) s.table.push(used);
  }
  s.got[r.insight] = { by: r.by, via };
  for (const a of x?.also?.(r.phase) ?? []) s.got[a] = { by: r.by, via };
  for (const c of x?.reveal ?? []) if (!s.table.includes(c)) s.table.push(c);
  s.logs[s.round] = { ...s.logs[s.round], via };
  lines.push(...r.after);
  if (r.after.some((l) => l.kind === 'crack') && !noFail(debateOf(s))) shift(s, { kuroda: -8, unsure: 5, evidence: 4 });
  s.round++;
  s.misses = 0;
  s.awaiting = false;
  if (s.round < rounds.length) {
    lines.push(...introOf(s));
    return;
  }
  // 練習の討論・最後の討論: 全部くずしたら、おわり
  if (noFail(debateOf(s))) {
    s.result = 'win';
    lines.push(...(debateOf(s).end ?? []));
    return;
  }
  // 討論1: 2つともくずれたら、2章 ボタンへ（だれが育ったかは、討論2の終わりで決める）
  if (s.debate === 'd1') {
    s.result = 'win';
    lines.push(...D1_END);
    return;
  }
  // 討論2: 真の探偵 = 討論1・2で氷室に言われず、探索で手がかりも渡せていた探偵
  const out = new Set([...s.out, ...toldDets(s)]);
  s.grown = DETS.filter((d) => !out.has(d));
  s.result = s.grown.length === 0 ? 'weak' : 'win';
  if (s.result === 'win') {
    shift(s, { kuroda: -8, unsure: 6, evidence: 4, himuro: 3 });
    lines.push(...WIN_BASE, ...(s.grown.length === DETS.length ? WIN_OWN : WIN_LED));
  } else {
    lines.push(
      { who: '', kind: 'crack', text: 'やにかわの説は、くずれた。でも……', sfx: 'crack' },
      { who: 'やにかわ', text: 'ふう……。ぜんぶ、氷室さんの推理だね' },
      { who: 'やにかわ', text: 'スタッフさんが言うことなら、ぼくは、信じないよ', comments: ['スタッフの自作自演？', 'スタッフあやしすぎ'] },
      { who: '氷室', kind: 'inner', text: '3人とも、わたしを見ていた。自分の目では、何も見ていなかった' },
    );
  }
}

// 時間切れは、なくした（12/24 本人「間違えていい回数で」）。result の 'time' は、前の画面のために型だけ残してある

function miss(s: GState, lines: Line[]) {
  s.misses++;
  s.logs[s.round] = { ...s.logs[s.round], misses: s.logs[s.round].misses + 1 };
  tick(s, COST.miss);
  shift(s, { kuroda: 4, fan: 1, unsure: -3, evidence: -2 });
  if (s.misses >= MAX_MISS && !noFail(debateOf(s))) {
    lines.push({ who: '', kind: 'sys', text: 'もう、やりなおせない。' }, ...current(s).forced);
    clear(s, lines, 'told');
  }
}

/** 赤い言葉を押す */
export function clickRed(s0: GState, redId: string): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  const rd = redOf(s, redId);
  if (s.result || s.awaiting || !rd) return { s, lines };
  // 渡せていない論点は、赤い言葉がない（押せない）
  if (isLost(s)) return { s: s0, lines: [] };
  const r = current(s);
  if (!rd.weak) {
    // その言葉ごとのやりとり（decoys.ts。12/23 本人「ハズレ回答は面白いやり取り」）。無ければ、討論ごとの決まった返事を順に
    const decoy = debateOf(s).decoy ?? DECOY;
    lines.push(...(DECOY_REPLY[rd.id] ?? decoy[s.logs[s.round].misses % decoy.length]));
    miss(s, lines);
  } else if (r.mode === 'self') {
    // 練習の討論: やにかわ（プレイヤー）が、自分の手がかりで気づく
    clear(s, lines, 'hand');
  } else if (r.mode === 'himuro') {
    // 赤い糸が飛んできて、セリフに巻きつく（ほどけるのは、氷室が正しいものを渡したとき）。
    // このあとすぐ氷室が話すので、巻きつくあいだから、カメラは氷室に向けておく（12/21 本人: 「すぐに氷室にカメラが飛ばないの違和感」）。
    // 練習の討論は、やにかわが先に話すので、やにかわへ（12/22 本人）。どちらも、ヒントの最初に話す人
    lines.push({ who: r.lead?.[0]?.who ?? '氷室', kind: 'bind', text: '' }, ...(r.lead ?? []));
    s.awaiting = true;
  } else {
    const used = r.answers.find((c) => r.by !== 'yanikawa' && s.held[r.by].includes(c))!;
    clear(s, lines, 'hand', used);
  }
  return { s, lines };
}

/** 氷室の論点で、手持ちを1つ渡す */
export function give(s0: GState, card: string): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  if (s.result || !s.awaiting || !s.hand.includes(card)) return { s, lines };
  const r = current(s);
  tick(s, COST.give);
  const ok = r.answers.includes(card);
  lines.push({ who: '氷室', text: r.giveLine ?? `${NAME[r.by]}${r.by === 'kamishiro' ? 'くん' : 'さん'}。これを` });
  if (ok && r.given) lines.push(...r.given);
  else lines.push({ who: '', kind: 'sys', text: `（${CARDS[card].title}）` });
  if (ok) {
    clear(s, lines, 'hand', card);
  } else {
    const w = r.wrong?.[card] ?? debateOf(s).wrong[card] ?? [{ who: NAME[r.by], text: '……いえ。これでは、ない気がします' }];
    lines.push(...w);
    if (!w.some((l) => l.who === 'やにかわ')) lines.push(YANI_WIN[s.logs[s.round].misses % YANI_WIN.length]);
    miss(s, lines);
  }
  return { s, lines };
}

/**
 * 会話が1周したのに、だれも気づかなかった（時間が進む。氷室の心の声を押すと、もう一度）。
 * 渡せていない論点（isLost）は、もう一度はない: 氷室が自分で言ってしまって（3回まちがえたときと同じ失敗の流れ）、次の論点へ
 */
export function lapEnd(s0: GState): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  if (s.result) return { s, lines };
  // 押すところのない語り（最後の討論で、氷室がぜんぶ話す）: 1周したら、次へ（全部おわったら、討論の end）
  if (current(s).mode === 'speech') {
    s.logs[s.round] = { ...s.logs[s.round], via: 'hand' };
    if (current(s).op) shift(s, current(s).op!);
    lines.push(...current(s).after);
    s.round++;
    if (s.round < roundsOf(s).length) lines.push(...introOf(s));
    else {
      s.result = 'win';
      lines.push(...(debateOf(s).end ?? []));
    }
    return { s, lines };
  }
  tick(s, COST.lap);
  shift(s, { kuroda: 2, unsure: -1, evidence: -1 });
  if (isLost(s)) {
    lines.push(...current(s).forced);
    clear(s, lines, 'told');
  }
  return { s, lines };
}

/** 1周したときの、氷室の心の声（チャットの窓に出す） */
export const RETRY_TEXT = ['まずい……。だれも、気づいていない', 'もう一度、話してもらおう'];
