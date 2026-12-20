/**
 * 討論パートの試作（/debate/）の決まり。画面（main.tsx）とは別にしてあるので、テスト（tests/debate.test.ts）だけで確かめられる。
 *
 * ■ 目的: 朝1時（やにかわの「まとめの配信」）までに、やにかわの黒田犯人説を、正しい理由で崩す
 *   説は3段がまえ。1つ崩すと、次の言いのがれが出てくる。
 *   A「撮影のときに、殺された」→（霧生が 20:05 の予約に気づく）→ B「ミナトくんの指で予約した」
 *   →（雨宮が、黒田は 20:00〜20:52 部屋の中だと言う）→ C「落ちたときに、死んだ」
 *   →（霧生: 落ちる前に上で殴られた ＋ 雨宮: 20:52 からはずっとリビング）→ D「黒田くんは、下ろす係」
 *   →（月城: カメラの前で押して「起きたか」と聞いた。ドッキリだと信じていた）→ 崩れる
 *
 * ■ 氷室ができること（どれも時間を使う）
 *   - カードを人に見せる（10分）。2枚までいっしょに見せられる（関連づける）。やにかわの発言カードといっしょなら「矛盾を見せる」
 *   - 何も持たずに人を押す＝質問（5分）。コメントを取り上げる（5分）。アーカイブを流す（5分）。見守る（10分）
 *
 * ■ 推理は「だれが・何をきっかけに・何がそろっていれば」気づくか（data.ts の INSIGHTS）。
 *   得意分野だけでは決まらない。前の推理が場に出ていないと、正しい人に見せても気づけない（推理リレー）。
 *   得意でない人に見せると、ズレたことを言い、やにかわに黒田説の材料にされる。
 *
 * ■ 探偵の育ち = 自分で持っている推理・気づきの数
 *   0: 聞かれないと話さない ／ 1: 見守っていれば、自分から言う ／ 2: 氷室が何かしたあとでも、自分から割って入る
 *   雨宮は、黒田説の空気（視聴者の「黒田が犯人」）が強いと、1段下がる（言い出せない）。
 *
 * ■ 世論は、勝ち負けを決めない。論理（説が崩れたか）と、探偵の育ちとは、別に数える。
 *   根拠を持たない探偵に、やにかわの言葉を確かめさせたり、何もないまま見守ったりすると、うなずいてしまう（2回で、黒田説に染まる）。
 *   3人とも染まったら、失敗。
 */
import {
  ASKS,
  BACK,
  CARDS,
  COMMENT_CARDS,
  COMMENT_FX,
  DETS,
  GENERIC,
  HURRY,
  INSIGHTS,
  LOSE_SWAY,
  LOSE_TIME,
  MISREAD,
  NAME,
  CALL,
  NOD,
  PHASE_IN,
  PUSHES,
  RESIST,
  SHY_LINE,
  SPEAK_UP,
  START_HAND,
  SWAYED,
  TWIST,
  TWIST_AGAIN,
  TWIST_FIRST,
  WIN_BASE,
  WIN_LED,
  WIN_OWN,
  type Ctx,
  type Det,
  type Insight,
  type Line,
  type Op,
  type Phase,
  type Via,
  type Who,
} from './data';

export const DEADLINE = 120; // 23:00 から 1:00 まで（分）
export const COST = { hand: 10, ask: 5, comment: 5, record: 5, watch: 10 } as const;
/** 雨宮が言い出せなくなる「黒田が犯人」の割合 */
export const SHY_AT = 65;
/** やにかわが、まとめを早める割合 */
export const HURRY_AT = 85;
/** 何もないまま見守ると、うなずきはじめる割合 */
export const NOD_AT = 55;

export type Result = 'win' | 'time' | 'sway';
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
export interface DState {
  /** 23:00 からの分 */
  t: number;
  deadline: number;
  phase: Phase;
  result: Result | null;
  hand: string[];
  /** 場に出ているもの（みんなが見た・聞いた） */
  table: string[];
  got: Record<string, Got>;
  sway: Record<Det, number>;
  op: Op;
  /** 氷室が、自分で見せた回数（視聴者に見られている） */
  marks: number;
  /** いまの段で、やにかわが話を進めた回数 */
  pushes: number;
  phaseAt: number;
  used: string[];
  flow: Flow[];
  hurried: boolean;
  twists: number;
}
export interface Step {
  s: DState;
  lines: Line[];
}

const INS: Record<string, Insight> = Object.fromEntries(INSIGHTS.map((x) => [x.id, x]));
export const insight = (id: string): Insight | undefined => INS[id];

const clone = (s: DState): DState => structuredClone(s);

/** これより下がらない（何があっても黒田だと言いつづける人・やにかわが好きな人はいる） */
const OP_FLOOR: Partial<Op> = { kuroda: 12, fan: 4 };

/** 足して、下限で切って、合計 100 にそろえる */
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

export function newDebate(): Step {
  const s: DState = {
    t: 0,
    deadline: DEADLINE,
    phase: 'A',
    result: null,
    hand: [...START_HAND],
    table: [],
    got: {},
    sway: { kiryu: 0, kamishiro: 0, tsukishiro: 0 },
    op: { kuroda: 56, fan: 16, unsure: 16, evidence: 8, himuro: 4 },
    marks: 0,
    pushes: 0,
    phaseAt: 0,
    used: [],
    flow: [],
    hurried: false,
    twists: 0,
  };
  return { s, lines: [...PHASE_IN.A] };
}

// ---------------------------------------------------------------- 探偵のようす
/** 育ち（自分で持っている推理・気づきの数。2まで） */
export function stage(s: DState, d: Det): number {
  return Math.min(2, Object.entries(s.got).filter(([id, g]) => g.by === d && !INS[id]?.noGrow).length);
}
export const shy = (s: DState, d: Det): boolean => d === 'kamishiro' && s.op.kuroda >= SHY_AT;
export const swayed = (s: DState, d: Det): boolean => s.sway[d] >= 2;
/** いまの、話しだす力（空気と、染まり具合で下がる） */
export function effStage(s: DState, d: Det): number {
  return Math.max(0, stage(s, d) - (shy(s, d) ? 1 : 0) - (swayed(s, d) ? 1 : 0));
}

const has = (s: DState, need: string, offered: string[]): boolean =>
  need.split('|').some((n) => (/^[a-z]/.test(n) ? !!s.got[n] : s.table.includes(n) || offered.includes(n)));
const ready = (s: DState, x: Insight, offered: string[]): boolean =>
  !s.got[x.id] && (!x.phases || x.phases.includes(s.phase)) && !(x.skip ?? []).some((k) => s.got[k]) && (x.needs ?? []).every((n) => has(s, n, offered));

/** 氷室に見せられた・聞かれたときに、出てくる推理 */
function onGive(s: DState, d: Det, offered: string[]): Insight | undefined {
  const asking = offered.length === 0;
  return INSIGHTS.find((x) => x.who === d && ready(s, x, offered) && (asking ? x.triggers.includes('ASK') : x.triggers.some((t) => offered.includes(t))));
}

/** 見守っているとき・アーカイブを流したとき（th = 1）や、氷室が何かしたあと（th = 2）に、自分から言いだす推理 */
export function autoInsight(s: DState, d: Det, th: number): Insight | undefined {
  if (s.result || effStage(s, d) < th) return undefined;
  return INSIGHTS.find((x) => x.who === d && !x.obs && ready(s, x, []) && x.triggers.some((t) => (t === 'ASK' ? th <= 1 : s.table.includes(t))));
}

/** 画面に出す「言いたそう」（見守れば、自分から言う） */
export const wantsToSpeak = (s: DState, d: Det): boolean => !!autoInsight(s, d, 1);
/** 言いたいことはあるのに、空気に飲まれて言い出せない */
export function holdsBack(s: DState, d: Det): boolean {
  if (wantsToSpeak(s, d) || s.result) return false;
  if (stage(s, d) < 1) return false;
  return INSIGHTS.some((x) => x.who === d && !x.obs && ready(s, x, []) && x.triggers.some((t) => t === 'ASK' || s.table.includes(t)));
}

// ---------------------------------------------------------------- 推理が出る
const CHAIN_OP: Partial<Op> = { kuroda: -4, evidence: 3, unsure: 2 };
const OBS_OP: Partial<Op> = { evidence: 2 };

function fire(s: DState, x: Insight, via: Via, offered: string[], claim?: string): Line[] {
  const ctx: Ctx = { table: new Set(s.table), offered, via, phase: s.phase };
  const out: Line[] = [];
  if (via === 'self') out.push(SPEAK_UP[x.who]);
  else if (swayed(s, x.who)) out.push(BACK[x.who]);
  if (claim) {
    const c = CARDS[claim];
    out.push({ who: NAME[x.who], text: `やにかわさんは、${c.title}と言いましたね`, hl: c.title });
  }
  out.push(...x.lines(ctx));
  const stamp: Got = { by: x.who, via, t: s.t };
  s.got[x.id] = stamp;
  for (const a of x.also?.(s.phase) ?? []) if (!s.got[a]) s.got[a] = { ...stamp };
  for (const r of x.reveal ?? []) if (!s.table.includes(r)) s.table.push(r);
  if (x.card) {
    if (!s.hand.includes(x.card)) s.hand.push(x.card);
    if (!s.table.includes(x.card)) s.table.push(x.card);
  }
  const op = typeof x.op === 'function' ? x.op(ctx.phase) : x.op;
  s.op = shiftOp(s.op, op ?? (x.chain || x.also ? CHAIN_OP : OBS_OP));
  if (claim) s.op = shiftOp(s.op, { evidence: 4, kuroda: -4 });
  s.sway[x.who] = 0;
  out.push(...(x.yani?.(ctx, s.got) ?? []));
  const f = x.flow?.(ctx);
  const how = VIA_LABEL[via];
  s.flow.push(f ? { t: s.t, ...f } : { t: s.t, text: `${NAME[x.who]}が気づいた（${how}）: ${x.label}`, tone: x.obs ? 'note' : 'good' });
  return out;
}

// ---------------------------------------------------------------- 氷室の手
function himuroSays(cards: string[], to: Who): Line {
  const call = CALL[to];
  if (cards.length === 0) return { who: '氷室', text: `${call}は、どう見ますか` };
  const kinds = cards.map((c) => CARDS[c].kind);
  if (kinds.every((k) => k === 'comment')) return { who: '氷室', text: `コメントで、こう聞かれています。「${CARDS[cards[0]].title}」` };
  const reason = cards.find((c) => CARDS[c].kind === 'reason');
  if (reason && cards.length === 1) {
    const by = CARDS[reason].by;
    return { who: '氷室', text: `${call}。いまの${by ? CALL[by] : ''}の話、どう思いますか` };
  }
  const claim = cards.find((c) => CARDS[c].kind === 'claim');
  if (claim && cards.length === 1) return { who: '氷室', text: `いまの、${CARDS[claim].title}というのは……。${call}は、どう思いますか` };
  if (claim) return { who: '氷室', text: `${CARDS[claim].title}。……これと、くらべていただけますか` };
  if (cards.length === 2) return { who: '氷室', text: `${call}。この2つを、いっしょに見ていただけますか` };
  return { who: '氷室', text: `${call}。これを、見ていただけますか` };
}

/** カードを見せる（cards が空なら、質問） */
export function give(s0: DState, cards: string[], to: Who): Step {
  const s = clone(s0);
  const lines: Line[] = [];
  if (s.result) return { s, lines };
  const kindOf = (c: string) => CARDS[c]?.kind;
  const comments = cards.filter((c) => kindOf(c) === 'comment');
  /** 証拠を見せた（氷室の手が見える）。推理の引き継ぎ・発言・コメントは、ちがう */
  const direct = cards.some((c) => ['evidence', 'record', 'word'].includes(kindOf(c) ?? ''));
  const relay = !direct && cards.some((c) => kindOf(c) === 'reason');
  const via: Via = direct ? 'hand' : relay ? 'relay' : comments.length ? 'comment' : 'ask';
  s.t += direct ? COST.hand : COST.ask;
  if (direct && to !== 'yanikawa') {
    s.marks++;
    s.op = shiftOp(s.op, { himuro: 2, unsure: -2 });
  }
  for (const c of cards) if (!s.table.includes(c)) s.table.push(c);
  s.hand = s.hand.filter((c) => !comments.includes(c));
  s.used.push(...comments);
  lines.push(himuroSays(cards, to));

  // コメントのほかの影響（話がそれる・氷室に目が向く）
  for (const c of comments) {
    const fx = COMMENT_FX[c];
    if (fx?.op) s.op = shiftOp(s.op, fx.op);
  }

  if (to === 'yanikawa') {
    const own = cards.map((c) => TWIST[c]).find(Boolean);
    lines.push(...(own ?? (s.twists === 0 ? TWIST_FIRST : TWIST_AGAIN)));
    s.twists++;
    s.op = shiftOp(s.op, { kuroda: 4, fan: 2, unsure: -3 });
    s.flow.push({ t: s.t, text: 'やにかわさんに見せた。黒田さんの話に使われた', tone: 'bad' });
    return post(s, lines, 'act');
  }

  const d = to;
  const claim = cards.find((c) => CARDS[c].kind === 'claim' && cards.length > 1);
  const x = onGive(s, d, cards);
  if (x) {
    lines.push(...fire(s, x, via, cards, x.chain || x.also ? claim : undefined));
    return post(s, lines, 'act');
  }

  // ---- 推理にならなかった
  const others = cards.filter((c) => CARDS[c].kind !== 'claim');
  if (cards.length === 0) {
    if (shy(s, d)) {
      lines.push(SHY_LINE);
      s.flow.push({ t: s.t, text: '雨宮くんに聞いたが、黒田説の空気に飲まれて、言い出せなかった', tone: 'bad' });
    } else lines.push(...(ASKS[s.phase][d] ?? [GENERIC[d]]));
  } else if (others.length === 0) {
    // やにかわの発言だけを見せた
    const c = CARDS[cards[0]];
    if (effStage(s, d) === 0) {
      lines.push(NOD[d]);
      s.sway[d]++;
      s.op = shiftOp(s.op, { kuroda: 5, unsure: -3 });
      if (swayed(s, d)) lines.push(SWAYED[d]);
      s.flow.push({ t: s.t, text: `根拠を持っていない${NAME[d]}に、やにかわさんの${c.title}を確かめさせた。うなずいてしまった`, tone: 'bad' });
    } else {
      lines.push(RESIST[d]);
      lines.push(...(ASKS[s.phase][d] ?? []));
    }
  } else {
    const card = others[0];
    const m = MISREAD[card]?.[d];
    if (m) {
      lines.push(...m.lines, ...(m.yani ?? []));
      if (m.op) s.op = shiftOp(s.op, m.op);
      if (m.sway) {
        s.sway[d] += m.sway;
        if (swayed(s, d)) lines.push(SWAYED[d]);
      }
      if (m.why) s.flow.push({ t: s.t, text: `${CARDS[card].title}を${NAME[d]}に → ${m.why}`, tone: m.yani || m.sway ? 'bad' : 'note' });
    } else {
      lines.push(...(ASKS[s.phase][d] ?? [GENERIC[d]]));
    }
  }
  for (const c of comments) {
    const fx = COMMENT_FX[c];
    if (fx?.yani) lines.push(...fx.yani);
    if (fx?.why) s.flow.push({ t: s.t, text: `コメント「${CARDS[c].title}」→ ${fx.why}`, tone: 'bad' });
  }
  return post(s, lines, 'act');
}

/** 見守る（何もしない）。育った探偵は、自分から話す。だれも話さなければ、やにかわの話が進む */
export function watch(s0: DState): Step {
  const s = clone(s0);
  if (s.result) return { s, lines: [] };
  s.t += COST.watch;
  return post(s, [], 'watch');
}

/** アーカイブを流す。みんなが見る（場に出る）。手もとにも入る */
export function play(s0: DState, id: string): Step {
  const s = clone(s0);
  if (s.result) return { s, lines: [] };
  s.t += COST.record;
  if (!s.table.includes(id)) s.table.push(id);
  if (!s.hand.includes(id)) s.hand.push(id);
  const c = CARDS[id];
  return post(s, [{ who: '', kind: 'record', text: c.text, img: c.img, stamp: c.stamp }], 'record');
}

/** やにかわの発言を、手もとにとっておく（時間は使わない） */
export function pin(s0: DState, claim: string): DState {
  if (s0.hand.includes(claim)) return s0;
  return { ...s0, hand: [...s0.hand, claim] };
}

/** 流れてきたコメントを、手もとにとっておく（時間は使わない） */
export function pick(s0: DState, id: string): DState {
  if (s0.hand.includes(id) || s0.used.includes(id)) return s0;
  return { ...s0, hand: [...s0.hand, id] };
}

/** いま流れている、拾えるコメント */
export function liveComments(s: DState): string[] {
  return COMMENT_CARDS.filter((c) => c.phases.includes(s.phase) && s.t - s.phaseAt >= c.delay && !s.used.includes(c.id) && !s.hand.includes(c.id)).map((c) => c.id);
}

// ---------------------------------------------------------------- 手のあと
function transition(s: DState, lines: Line[]): boolean {
  if (s.result) return false;
  const go = (p: Phase, op: Partial<Op>) => {
    s.phase = p;
    s.phaseAt = s.t;
    s.pushes = 0;
    s.op = shiftOp(s.op, op);
    lines.push(...PHASE_IN[p]);
    // 前の段のコメントカードは、もう使えない
    s.hand = s.hand.filter((c) => CARDS[c].kind !== 'comment' || COMMENT_CARDS.find((x) => x.id === c)?.phases.includes(p));
  };
  if (s.phase === 'A' && s.got.i1) {
    go('B', { unsure: 4, kuroda: -4 });
    return true;
  }
  if (s.phase === 'B' && s.got.i2) {
    s.flow.push({ t: s.t, text: 'やにかわの説「撮影のときに、殺された」が、くずれた', tone: 'good' });
    go('C', { kuroda: -8, unsure: 6, evidence: 4, fan: -2 });
    return true;
  }
  if (s.phase === 'C' && s.got.r3 && s.got.i4) {
    s.flow.push({ t: s.t, text: 'やにかわの説「落ちたときに、死んだ」が、くずれた', tone: 'good' });
    go('D', { kuroda: -8, unsure: 5, evidence: 4, himuro: 2 });
    return true;
  }
  if (s.phase === 'D' && s.got.i5) {
    s.flow.push({ t: s.t, text: 'やにかわの説「下ろす係」が、くずれた', tone: 'good' });
    s.result = 'win';
    s.op = shiftOp(s.op, { kuroda: -10, unsure: 8, evidence: 4, himuro: 3 + s.marks });
    lines.push(...WIN_BASE, ...(ownCount(s) >= 3 ? WIN_OWN : WIN_LED));
    return true;
  }
  return false;
}

/** 崩すのに要った推理のうち、氷室が見せずに出たもの（自分から・質問・コメント） */
export const CHAIN = ['i1', 'i2', 'r3', 'i4', 'i5'];
export const ownCount = (s: DState): number => CHAIN.filter((id) => s.got[id] && s.got[id].via !== 'hand').length;

function push(s: DState, lines: Line[]) {
  const list = PUSHES[s.phase];
  lines.push(...list[Math.min(s.pushes, list.length - 1)]);
  s.pushes++;
  s.op = shiftOp(s.op, { kuroda: 5, fan: 1, unsure: -3, evidence: -2 });
  // だれも根拠を持たないまま見守ると、うなずきはじめる（気の弱い順）
  const target = (['kamishiro', 'tsukishiro', 'kiryu'] as Det[]).find((d) => stage(s, d) === 0 && !swayed(s, d));
  if (target && s.op.kuroda >= NOD_AT) {
    s.sway[target]++;
    lines.push(swayed(s, target) ? SWAYED[target] : NOD[target]);
    s.flow.push({ t: s.t, text: `何もないまま見守った。やにかわさんの話だけが進み、${NAME[target]}が${swayed(s, target) ? '黒田説に染まった' : 'うなずきかけた'}`, tone: 'bad' });
  } else {
    s.flow.push({ t: s.t, text: '見守ったが、だれも話さなかった。やにかわさんの話が進んだ', tone: 'note' });
  }
}

function post(s: DState, lines: Line[], mode: 'act' | 'watch' | 'record'): Step {
  // 見守る・アーカイブのときは、育ちが1の探偵も1人だけ話す。そのあと続けて割りこめるのは、育ちが2の探偵だけ
  let th = mode === 'act' ? 2 : 1;
  let spoke = false;
  for (let guard = 0; guard < 8 && !s.result; guard++) {
    if (transition(s, lines)) continue;
    const d = DETS.find((x) => autoInsight(s, x, th));
    if (!d) break;
    lines.push(...fire(s, autoInsight(s, d, th)!, 'self', []));
    spoke = true;
    th = 2;
  }
  if (mode === 'watch' && !spoke && !s.result) push(s, lines);
  if (!s.result && !s.hurried && s.op.kuroda >= HURRY_AT) {
    s.hurried = true;
    s.deadline -= 20;
    lines.push(...HURRY);
    s.flow.push({ t: s.t, text: '「黒田が犯人」の声が強くなりすぎて、やにかわさんが、まとめを20分早めた', tone: 'bad' });
  }
  if (!s.result && s.t >= s.deadline) {
    s.result = 'time';
    lines.push({ who: '', kind: 'sys', text: clockText(s.deadline) }, ...LOSE_TIME);
  } else if (!s.result && DETS.every((d) => swayed(s, d))) {
    s.result = 'sway';
    lines.push(...LOSE_SWAY);
  }
  return { s, lines };
}

// ---------------------------------------------------------------- 表示用
export function clockText(t: number): string {
  const m = 23 * 60 + t;
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
}

/** やにかわの説の柱のようす */
export function pillarState(s: DState): { id: string; claim: string; state: 'hidden' | 'standing' | 'broken' }[] {
  const order: Phase[] = ['A', 'B', 'C', 'D'];
  const at = order.indexOf(s.phase);
  const won = s.result === 'win';
  return [
    { id: 'P1', claim: '撮影のときに、殺された', state: at >= 2 || won ? 'broken' : 'standing' },
    { id: 'P2', claim: '落ちたときに、死んだ', state: at >= 3 || won ? 'broken' : at >= 2 ? 'standing' : 'hidden' },
    { id: 'P3', claim: '黒田くんは、下ろす係', state: won ? 'broken' : at >= 3 ? 'standing' : 'hidden' },
  ];
}

/** いま、やにかわが言っていること */
export function currentClaim(s: DState): string {
  return { A: '撮影のときに、殺された', B: 'ミナトくんの指で、予約した', C: '落ちたときに、死んだ', D: '黒田くんは、下ろす係' }[s.phase];
}

export const STAGE_LABEL = ['聞かれるのを待っている', '見守れば、自分から言う', '自分から割って入る'];
export const VIA_LABEL: Record<Via, string> = { self: '自分から', ask: '氷室に聞かれて', comment: 'コメントから', relay: '推理を引き継いで', hand: '氷室が見せて' };
