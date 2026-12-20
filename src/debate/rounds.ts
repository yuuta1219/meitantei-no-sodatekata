/**
 * 討論パートの試作（/debate/）の決まり（12/21 本人の指示で、論点ごとに進む形に作りなおした）。画面は main.tsx、文とカードは data.ts。
 * テストは tests/debate.test.ts。
 *
 * ■ 流れ
 *   論点（ラウンド）が5つ。どの論点でも、やにかわたちのセリフが、くり返し流れる。
 *   セリフの中の赤い言葉が「押せる言葉」。1つが本当の矛盾（weak）で、ほかは、何もおかしくない言葉（はずれ）。
 *   赤い言葉を押すと、討論が止まる。右のパネルで、
 *     - アイテム（証拠・記録・発言・探偵の推理・拾ったコメント。2つまで）を、だれか1人にわたす
 *     - 指摘だけする（ヒントが聞ける。時間が8分へる。やりなおしの回数は、へらない）
 *   正しい言葉に、正しいアイテムを、正しい人にわたすと、その人が気づいて（推理を言って）、次の論点へ。
 *   まちがえてよいのは、1つの論点につき3回まで。3回まちがえると、氷室が自分で言ってしまい、次の論点へ進む
 *   （探偵は育たない。視聴者は「スタッフがあやしい」と、まちがった理由で疑いはじめる）。
 *
 * ■ 論点（やにかわの説の柱）
 *   1「撮影のときに、殺された」 → 霧生に 予約の記録（20:05）
 *   2「ミナトくんの指で、予約した」 → 雨宮に 2階のカメラ（または 霧生の推理を引き継ぐ）  ……柱1がくずれる
 *   3「落ちたときに、死んだ」 → 霧生に 血のしみ
 *   4「そのあいだに、上の部屋へ行った」 → 雨宮に 4台目のスマホ・2階のカメラ・雨宮の推理  ……柱2がくずれる
 *   5「黒田くんが言ってるだけ」 → 月城に 黒田の言葉＋1階のカメラ（2つを関連づける）  ……柱3がくずれる
 *
 * ■ 探偵の育ち = 自分で出した推理の数（氷室が言ってしまったものは、数えない）
 *   育った探偵（1つ以上）は、答えのアイテムがもう場に出ていれば、同じ論点が2周したところで、自分から言いだす。
 *
 * ■ 時間: 23:00 から、1時（やにかわの「まとめの配信」）まで。セリフが1周するたびに2分、わたすと5分、指摘とまちがいは8分。
 * ■ 世論は、勝ち負けを決めない（論理と、探偵の育ちとは、別に数える）。
 */
import {
  CARDS,
  GENERIC,
  INSIGHTS,
  LOSE_TIME,
  MISREAD,
  NAME,
  SPEAK_UP,
  START_HAND,
  WIN_BASE,
  WIN_LED,
  WIN_OWN,
  type Ctx,
  type Det,
  type Insight,
  type Line,
  type Op,
  type Phase,
} from './data';

export const DEADLINE = 120;
export const MAX_MISS = 3;
export const COST = { lap: 2, present: 5, point: 8, miss: 8 } as const;

export type Via = 'self' | 'comment' | 'relay' | 'hand' | 'told';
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
}
export interface Round {
  id: string;
  phase: Phase;
  title: string;
  intro: Line[];
  loop: Stmt[];
  /** 正しい答え（どれか1つ）。cards は全部そろえる（順番は問わない） */
  answers: { cards: string[]; to: Det }[];
  insight: string;
  /** 本当の矛盾を「指摘だけ」したとき */
  hint: Line[];
  /** 答えのアイテムが1つ足りないとき（2つを関連づける論点） */
  partial?: Record<string, Line[]>;
  /** 3回まちがえて、氷室が言ってしまうとき */
  forced: Line[];
  /** 気づいたあと（説がくずれる・やにかわの返し） */
  after: Line[];
}
export interface Got {
  by: Det;
  via: Via;
  t: number;
}
export interface Flow {
  t: number;
  text: string;
  tone: 'good' | 'bad' | 'note';
}
export interface RoundLog {
  misses: number;
  hints: number;
  by?: Det;
  via?: Via;
}
export interface GState {
  t: number;
  deadline: number;
  round: number;
  misses: number;
  laps: number;
  result: Result | null;
  hand: string[];
  /** 場に出たもの（一度だれかにわたした・推理が出た） */
  table: string[];
  got: Record<string, Got>;
  op: Op;
  marks: number;
  logs: RoundLog[];
  used: string[];
  flow: Flow[];
}
export interface Step {
  s: GState;
  lines: Line[];
}

// ---------------------------------------------------------------- 論点
const red = (id: string, phrase: string, weak = false): Red => ({ id, phrase, weak });

export const ROUNDS: Round[] = [
  {
    id: 'r1',
    phase: 'A',
    title: '撮影のときに、殺された',
    intro: [
      { who: '', kind: 'sys', text: '23:00　リビング' },
      { who: '', kind: 'sys', text: '物置のほうから、もう音はしない。' },
      { who: 'やにかわ', text: 'ふう……。じゃあ、もう一回まとめるね。1時に、まとめの配信をするよ', comments: ['寝ない', 'まとめ待機', '名探偵やにかわ', '1時了解'] },
      { who: '氷室', kind: 'inner', text: '20時半。あの人は、生きていた' },
      { who: '氷室', kind: 'inner', text: 'でも、わたしが言っても、届かない。赤い言葉を押して、気づかせる' },
    ],
    loop: [
      { who: 'やにかわ', text: 'ミナトくんは、19時からの撮影のときに、殺されたんだよ', red: red('r1a', '撮影のときに、殺された', true) },
      { who: 'やにかわ', text: '覆面の背丈は、黒田くんと同じだね。ほかに、だれがいるのかな', red: red('r1b', '覆面の背丈は、黒田くんと同じ') },
      { who: '月城', text: '黒田さんは、ふりをしただけ、と言っていましたけど' },
      { who: 'やにかわ', text: '黒田くんは、殴ったあと、20時に部屋にもどった。カメラに映ってたね', red: red('r1c', '20時に部屋にもどった') },
    ],
    answers: [
      { cards: ['E1'], to: 'kiryu' },
      { cards: ['Q1'], to: 'kiryu' },
    ],
    insight: 'i1',
    hint: [
      { who: '霧生', text: '撮影のときに、ですか。……録画は、流す時刻を、前もって決めておくものです' },
      { who: '霧生', text: 'いつ決めたのか。記録が、どこかに残っているはずですね' },
    ],
    forced: [
      { who: '氷室', text: '……配信は、20時5分に、離れのパソコンで予約されています。ミナトさんの指でしか、ひらかないパソコンです' },
      { who: 'やにかわ', text: '氷室さん、よく知ってるね。スタッフだからかな', comments: ['スタッフくわしすぎ', 'なんで知ってんの', 'スタッフあやしくね'] },
    ],
    after: [],
  },
  {
    id: 'r2',
    phase: 'B',
    title: 'ミナトくんの指で、予約した',
    intro: [{ who: 'やにかわ', text: 'ふう……。予約、ね' }],
    loop: [
      { who: 'やにかわ', text: 'あのパソコンは、指でひらくんだったね。死んだ人の指でも、ひらくよ', red: red('r2a', '死んだ人の指でも、ひらく') },
      { who: 'やにかわ', text: '黒田くんが、ミナトくんの指で、予約したんだね', red: red('r2b', 'ミナトくんの指で、予約した', true) },
      { who: '霧生', text: '予約は、20時5分でした' },
      { who: 'やにかわ', text: 'カメラの時計なんて、5分くらい、ずれるものだね', red: red('r2c', '5分くらい、ずれる') },
    ],
    answers: [
      { cards: ['E2'], to: 'kamishiro' },
      { cards: ['N1'], to: 'kamishiro' },
      { cards: ['Q3'], to: 'kamishiro' },
    ],
    insight: 'i2',
    hint: [
      { who: '雨宮', text: '20時5分に、黒田さんがどこにいたか、ですよね' },
      { who: '雨宮', text: 'やにかわさん、20時のところで、カメラを見るのをやめてました' },
    ],
    forced: [
      { who: '氷室', text: '……黒田さんは、20時から20時52分まで、部屋を出ていません' },
      { who: 'やにかわ', text: '……氷室さん、カメラを見てたんだね', comments: ['スタッフ何者', 'スタッフ、なんでそれ知ってんの'] },
    ],
    after: [
      { who: '', kind: 'crack', text: 'やにかわの説「撮影のときに、殺された」が、くずれた', sfx: 'clank' },
      { who: 'やにかわ', text: '……ふう。じゃあ、ミナトくんは、20時すぎまで生きてたんだね', comments: ['え', 'くずれた？', 'やにかわ押されてる'] },
    ],
  },
  {
    id: 'r3',
    phase: 'C',
    title: '落ちたときに、死んだ',
    intro: [{ who: 'やにかわ', text: 'それなら、話はかんたんだよ' }],
    loop: [
      { who: 'やにかわ', text: 'ミナトくんは、下で死んだふりをする台本だった', red: red('r3a', '死んだふりをする台本') },
      { who: 'やにかわ', text: '黒田くんがボタンを押して、2メートル下へ落とした。落ちたときに、死んだんだよ', red: red('r3b', '落ちたときに、死んだ', true) },
      { who: '雨宮', text: 'ボタンを押したのは、黒田さん本人も認めてます' },
      { who: 'やにかわ', text: '2メートルだよ。頭から落ちたら、ひとたまりもないね', red: red('r3c', '頭から落ちたら、ひとたまりもない') },
    ],
    answers: [
      { cards: ['E3'], to: 'kiryu' },
      { cards: ['Q2'], to: 'kiryu' },
    ],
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
    intro: [{ who: 'やにかわ', text: '上で殴られた、ね。……じゃあ、話は同じだよ' }],
    loop: [
      { who: 'やにかわ', text: '黒田くんが、そのあいだに、上の部屋へ行ったんだね', red: red('r4a', 'そのあいだに、上の部屋へ行った', true) },
      { who: 'やにかわ', text: '中庭の砂は、赤い雨で消えた。足あとは残らないからね', red: red('r4b', '赤い雨で消えた') },
      { who: '霧生', text: '上で殴られたのは、20時5分から、床が開いた21時56分までのあいだです' },
      { who: 'やにかわ', text: '議員は、こっそり動くのが得意なんだよ', red: red('r4c', 'こっそり動くのが得意') },
    ],
    answers: [
      { cards: ['E4'], to: 'kamishiro' },
      { cards: ['E2'], to: 'kamishiro' },
      { cards: ['N2'], to: 'kamishiro' },
      { cards: ['N3'], to: 'kamishiro' },
      { cards: ['Q4'], to: 'kamishiro' },
    ],
    insight: 'i4',
    hint: [{ who: '雨宮', text: 'そのあいだ……。黒田さんは、20時52分から、どこにいましたっけ' }],
    forced: [
      { who: '氷室', text: '……黒田さんは、20時52分からずっと、このリビングにいました' },
      { who: 'やにかわ', text: '氷室さんは、なんでも覚えてるね', comments: ['スタッフこわ', 'スタッフあやしくね'] },
    ],
    after: [
      { who: '', kind: 'crack', text: 'やにかわの説「落ちたときに、死んだ」が、くずれた', sfx: 'clank' },
      { who: '霧生', text: '上で殴られたのは、20時5分から、床が開いた21時56分までのあいだ' },
      { who: '雨宮', text: 'そのあいだ、黒田さんは、部屋か、ここにいました' },
      { who: 'やにかわ', text: '……なるほどね' },
    ],
  },
  {
    id: 'r5',
    phase: 'D',
    title: '黒田くんが言ってるだけ',
    intro: [{ who: 'やにかわ', text: 'じゃあ、2人いたんだよ' }],
    loop: [
      { who: 'やにかわ', text: '上で殴る人と、ボタンで下ろす人。黒田くんは、下ろす係だったんだね', red: red('r5a', '上で殴る人と、ボタンで下ろす人') },
      { who: 'やにかわ', text: 'ドッキリなんて、黒田くんが言ってるだけだよ', red: red('r5b', '黒田くんが言ってるだけ', true) },
      { who: '月城', text: '黒田さんは、ボタンを押したあと、何と言っていましたっけ' },
      { who: 'やにかわ', text: '組んでる人は、たいてい、相手をかばうんだよ', red: red('r5c', '相手をかばう') },
    ],
    answers: [
      { cards: ['E5', 'E8'], to: 'tsukishiro' },
      { cards: ['E5', 'Q5'], to: 'tsukishiro' },
    ],
    insight: 'i5',
    hint: [
      { who: '月城', text: '黒田さんが、どういうつもりでボタンを押したのか' },
      { who: '月城', text: '押したときの様子と、あとで物置で言ったこと。……2つを、いっしょに見られたら' },
    ],
    partial: {
      E5: [
        { who: '月城', text: '黒田さんは「起きたか」と聞きました。殺した人なら、起きないことを知っているはずです' },
        { who: '月城', text: 'でも、これだけでは……。押したときの黒田さんも、見られたら' },
      ],
      E8: [
        { who: '月城', text: '黒田さんは、カメラがあると知っている廊下で、ボタンを押しています' },
        { who: '月城', text: 'でも、これだけでは……。あとで黒田さんが何を言ったかも、いっしょに' },
      ],
      Q5: [{ who: '月城', text: '……押しませんね。でも、黒田さんの気持ちまでは。あとで何を言ったかがわかれば' }],
    },
    forced: [
      { who: '氷室', text: '……黒田さんは、カメラの前で押して、あとで「起きたか」と聞きました。ドッキリだと、信じていたんです' },
      { who: 'やにかわ', text: '……氷室さんは、黒田くんの味方なんだね', comments: ['スタッフ黒田の味方？', 'スタッフあやしくね', 'かばってる？'] },
    ],
    after: [],
  },
];

/** 拾えるコメント（論点ごと。何周かすると流れはじめる） */
export const ROUND_COMMENTS: Record<string, { id: string; laps: number }[]> = {
  r1: [
    { id: 'QN2', laps: 0 },
    { id: 'Q1', laps: 1 },
    { id: 'QN1', laps: 1 },
  ],
  r2: [
    { id: 'Q3', laps: 1 },
    { id: 'QN1', laps: 0 },
  ],
  r3: [
    { id: 'Q2', laps: 1 },
    { id: 'QN3', laps: 0 },
  ],
  r4: [
    { id: 'Q4', laps: 1 },
    { id: 'QN2', laps: 0 },
  ],
  r5: [
    { id: 'Q5', laps: 1 },
    { id: 'QN3', laps: 0 },
  ],
};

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
    laps: 0,
    result: null,
    hand: [...START_HAND, 'E1', 'E2', 'E6', 'E8'],
    table: [],
    got: {},
    op: { kuroda: 56, fan: 16, unsure: 16, evidence: 8, himuro: 4 },
    marks: 0,
    logs: ROUNDS.map(() => ({ misses: 0, hints: 0 })),
    used: [],
    flow: [],
  };
  return { s, lines: [...ROUNDS[0].intro] };
}

export const current = (s: GState): Round => ROUNDS[Math.min(s.round, ROUNDS.length - 1)];
export const loopOf = (s: GState): Stmt[] => current(s).loop;
export const redOf = (s: GState, id: string): Red | undefined => current(s).loop.find((x) => x.red?.id === id)?.red;

/** 育ち（自分で出した推理の数。氷室が言ってしまったものは数えない。2まで） */
export function stage(s: GState, d: Det): number {
  return Math.min(2, Object.entries(s.got).filter(([id, g]) => g.by === d && g.via !== 'told' && !INS[id]?.noGrow).length);
}
export const STAGE_LABEL = ['聞かれるのを待っている', '見守れば、自分から言う', '自分から割って入る'];
export const VIA_LABEL: Record<Via, string> = { self: '自分から', comment: 'コメントから', relay: '推理を引き継いで', hand: '氷室がわたして', told: '氷室が言ってしまった' };

/** 自分から言いだせる（育っていて、答えのアイテムがもう場に出ている） */
export function canSpeakUp(s: GState, d: Det): boolean {
  if (s.result || stage(s, d) < 1) return false;
  return current(s).answers.some((a) => a.to === d && a.cards.every((c) => s.table.includes(c)));
}

export function liveComments(s: GState): string[] {
  return (ROUND_COMMENTS[current(s).id] ?? []).filter((c) => s.laps >= c.laps && !s.used.includes(c.id) && !s.hand.includes(c.id)).map((c) => c.id);
}

export function pick(s0: GState, id: string): GState {
  if (s0.hand.includes(id) || s0.used.includes(id)) return s0;
  return { ...s0, hand: [...s0.hand, id] };
}

export const clockText = (t: number): string => {
  const m = 23 * 60 + t;
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
};

// ---------------------------------------------------------------- 気づく
function ctxOf(s: GState, offered: string[], via: Via): Ctx {
  return { table: new Set(s.table), offered, via: via === 'told' ? 'hand' : via, phase: current(s).phase };
}

/** 論点をこえる。気づいた人の推理を言わせて（または氷室が言ってしまって）、次の論点へ */
function clear(s: GState, lines: Line[], by: Det, via: Via, offered: string[]) {
  const r = current(s);
  const x = INS[r.insight];
  if (via !== 'told') {
    const ctx = ctxOf(s, offered, via);
    if (via === 'self') lines.push(SPEAK_UP[by]);
    lines.push(...x.lines(ctx));
  }
  const stamp: Got = { by, via, t: s.t };
  s.got[x.id] = stamp;
  for (const a of x.also?.(r.phase) ?? []) if (!s.got[a]) s.got[a] = { ...stamp };
  for (const c of x.reveal ?? []) if (!s.table.includes(c)) s.table.push(c);
  if (x.card) {
    if (!s.hand.includes(x.card)) s.hand.push(x.card);
    if (!s.table.includes(x.card)) s.table.push(x.card);
  }
  s.logs[s.round] = { ...s.logs[s.round], by, via };
  if (via === 'told') {
    s.op = shiftOp(s.op, { himuro: 8, kuroda: -2, unsure: -2 });
    s.flow.push({ t: s.t, text: `3回まちがえて、氷室が自分で言ってしまった（${NAME[by]}は育たない）: ${x.label}`, tone: 'bad' });
  } else {
    s.op = shiftOp(s.op, { kuroda: -6, evidence: 4, unsure: 3 });
    s.flow.push({ t: s.t, text: `${NAME[by]}が気づいた（${VIA_LABEL[via]}）: ${x.label}`, tone: 'good' });
  }
  lines.push(...r.after);
  if (r.after.some((l) => l.kind === 'crack')) s.op = shiftOp(s.op, { kuroda: -8, unsure: 5, evidence: 4 });
  s.round++;
  s.misses = 0;
  s.laps = 0;
  // 前の論点のコメントは、もう使えない
  s.hand = s.hand.filter((c) => CARDS[c].kind !== 'comment');
  if (s.round >= ROUNDS.length) {
    const forced = s.logs.filter((l) => l.via === 'told').length;
    s.result = forced >= 3 ? 'weak' : 'win';
    if (s.result === 'win') {
      s.op = shiftOp(s.op, { kuroda: -8, unsure: 6, evidence: 4, himuro: 3 + s.marks });
      lines.push(...WIN_BASE, ...(forced === 0 ? WIN_OWN : WIN_LED));
      s.flow.push({ t: s.t, text: 'やにかわの説「黒田くんは、下ろす係」が、くずれた', tone: 'good' });
    } else {
      lines.push(
        { who: '', kind: 'crack', text: 'やにかわの説は、くずれた。でも……', sfx: 'clank' },
        { who: 'やにかわ', text: 'ふう……。ぜんぶ、氷室さんの推理だね' },
        { who: 'やにかわ', text: 'スタッフさんが言うことなら、ぼくは、信じないよ', comments: ['スタッフの自作自演？', 'スタッフあやしすぎ', '黒田かばってる？'] },
        { who: '氷室', kind: 'inner', text: '3人とも、わたしを見ていた。自分の目では、何も見ていなかった' },
      );
    }
  } else {
    lines.push(...ROUNDS[s.round].intro);
  }
}

function endCheck(s: GState, lines: Line[]) {
  if (!s.result && s.t >= s.deadline) {
    s.result = 'time';
    lines.push({ who: '', kind: 'sys', text: clockText(s.deadline) }, ...LOSE_TIME);
  }
}

function miss(s: GState, lines: Line[], why: string) {
  s.misses++;
  s.logs[s.round] = { ...s.logs[s.round], misses: s.logs[s.round].misses + 1 };
  s.t += COST.miss;
  s.op = shiftOp(s.op, { kuroda: 4, fan: 1, unsure: -3, evidence: -2 });
  s.flow.push({ t: s.t, text: why, tone: 'bad' });
  if (s.misses >= MAX_MISS) {
    const r = current(s);
    lines.push({ who: '', kind: 'sys', text: 'もう、やりなおせない。' }, ...r.forced);
    clear(s, lines, r.answers[0].to, 'told', []);
  }
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** 赤い言葉に、アイテムをわたす（cards は1〜2枚、to は探偵） */
export function present(s0: GState, redId: string, cards: string[], to: Det): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  const rd = redOf(s, redId);
  if (s.result || !rd || cards.length === 0) return { s, lines };
  const r = current(s);
  const kinds = cards.map((c) => CARDS[c]?.kind);
  const via: Via = kinds.some((k) => k === 'evidence' || k === 'record' || k === 'word') ? 'hand' : kinds.some((k) => k === 'reason') ? 'relay' : 'comment';
  s.t += COST.present;
  if (via === 'hand') {
    s.marks++;
    s.op = shiftOp(s.op, { himuro: 2, unsure: -2 });
  }
  for (const c of cards) if (!s.table.includes(c)) s.table.push(c);
  const comments = cards.filter((c) => CARDS[c].kind === 'comment');
  s.hand = s.hand.filter((c) => !comments.includes(c));
  s.used.push(...comments);
  const titles = cards.map((c) => `「${CARDS[c].title}」`).join('と');
  lines.push({ who: '氷室', text: `${NAME[to]}${to === 'kamishiro' ? 'くん' : 'さん'}。「${rd.phrase}」……${cards.length > 1 ? 'この2つを' : 'これを'}、見ていただけますか` });

  if (rd.weak && r.answers.some((a) => a.to === to && same(a.cards, cards))) {
    clear(s, lines, to, via, cards);
    endCheck(s, lines);
    return { s, lines };
  }

  // ---- まちがい
  if (!rd.weak) {
    lines.push({ who: NAME[to], text: '……いまの言葉に、おかしなところは、ないと思います' }, { who: 'やにかわ', text: 'そうだね。本当のことだからね' });
    miss(s, lines, `「${rd.phrase}」は、本当のことだった（はずれの赤い言葉）`);
  } else {
    const part = r.partial && r.answers.some((a) => a.to === to && cards.every((c) => a.cards.includes(c))) ? r.partial[cards[0]] : undefined;
    if (part) {
      lines.push(...part);
      miss(s, lines, `${titles}を${NAME[to]}に → いいところまで行ったが、もう1つ、つながるものが足りなかった`);
    } else {
      const right = r.answers.some((a) => a.to === to);
      const m = MISREAD[cards.find((c) => MISREAD[c]?.[to]) ?? '']?.[to];
      if (m && !right) {
        lines.push(...m.lines, ...(m.yani ?? []));
        miss(s, lines, `${titles}を${NAME[to]}に → ${m.why ?? 'いまの話とは、つながらなかった'}`);
      } else if (right) {
        lines.push({ who: NAME[to], text: '……それでは、いまの話は崩せない気がします' }, { who: 'やにかわ', text: 'ほらね。黒田くんで、合ってるんだよ' });
        miss(s, lines, `${titles}を${NAME[to]}に → 気づける人だったが、わたしたものがちがった`);
      } else {
        lines.push(GENERIC[to], { who: 'やにかわ', text: 'それも、黒田くんだね' });
        miss(s, lines, `${titles}を${NAME[to]}に → ${NAME[to]}の得意なことでは、なかった`);
      }
    }
  }
  endCheck(s, lines);
  return { s, lines };
}

/** 赤い言葉を、指摘だけする（ヒント。時間が8分へる。やりなおしの回数は、へらない） */
export function point(s0: GState, redId: string): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  const rd = redOf(s, redId);
  if (s.result || !rd) return { s, lines };
  s.t += COST.point;
  s.logs[s.round] = { ...s.logs[s.round], hints: s.logs[s.round].hints + 1 };
  lines.push({ who: '氷室', text: `……いまの「${rd.phrase}」というのは、本当でしょうか` });
  if (rd.weak) {
    lines.push(...current(s).hint);
    s.flow.push({ t: s.t, text: `「${rd.phrase}」を指摘した（ヒント）`, tone: 'note' });
  } else {
    lines.push({ who: '霧生', text: 'それは、本当のことだと思いますよ' }, { who: 'やにかわ', text: 'そうだよ。ぼくは、本当のことしか言わないからね' });
    s.flow.push({ t: s.t, text: `「${rd.phrase}」を指摘した。本当のことだった（はずれ）`, tone: 'note' });
  }
  endCheck(s, lines);
  return { s, lines };
}

/** セリフが1周した。時間が進む。育った探偵は、自分から言いだすことがある */
export function lap(s0: GState): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  if (s.result) return { s, lines };
  s.laps++;
  s.t += COST.lap;
  s.op = shiftOp(s.op, { kuroda: 2, unsure: -1, evidence: -1 });
  const r = current(s);
  if (s.laps >= 2) {
    const a = r.answers.find((x) => canSpeakUp(s, x.to) && x.cards.every((c) => s.table.includes(c)));
    if (a) clear(s, lines, a.to, 'self', a.cards);
  }
  endCheck(s, lines);
  return { s, lines };
}

export const ownRounds = (s: GState): number => s.logs.filter((l) => l.via && l.via !== 'told').length;

/** やにかわの説の柱 */
export function pillarState(s: GState): { id: string; claim: string; state: 'hidden' | 'standing' | 'broken' }[] {
  const r = s.round;
  return [
    { id: 'P1', claim: '撮影のときに、殺された', state: r >= 2 ? 'broken' : 'standing' },
    { id: 'P2', claim: '落ちたときに、死んだ', state: r >= 4 ? 'broken' : r >= 2 ? 'standing' : 'hidden' },
    { id: 'P3', claim: '黒田くんは、下ろす係', state: r >= 5 ? 'broken' : r >= 4 ? 'standing' : 'hidden' },
  ];
}

