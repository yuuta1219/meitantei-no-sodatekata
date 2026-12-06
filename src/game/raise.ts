/**
 * 育てるパートの決まり。midplot のビート8「お楽しみ」・12「心の暗闇」・14「フィナーレ」に書いてあるものを、そのまま形にした。
 * 画面（src/ui/Hub.tsx）とは別にしてあるので、テスト（tests/raise.test.ts）だけで確かめられる。
 *
 * ■ 前半戦（ミッドポイントの前）
 * - ターンは9つ（22:00 から 朝7:00 まで。1ターン＝1時間）
 * - 1ターンに、手がかりを1つ、だれか1人に渡す。当たっても外れても、手がかりは手もとにもどる（減るのはターンだけ）
 * - 同じ手がかりを、同じ人にもう一度渡すことはできない
 * - やにかわに渡すと、全員での会話になる（ターンを1つ使う。当たりにはならない）
 * - はじめは1段階目の3つ。どれか1つでも当たれば、2段階目の3つがふえる
 * - 3ターンのうちに1つも当たらなければ、バッドエンド
 * - 同じ人に、その人の手がかり2つを両方渡せたら（そろったら）、ミッドポイントへ進む選択肢が出る
 * - 8ターン目までに1人もそろわなければ、バッドエンド
 *
 * ■ 後半戦（ミッドポイントのあと。mid = true）
 * - 決定的な手がかり3つ（3段階目）が、まとめてふえる。残ったターンで渡す。前半の手がかり6つも、そのまま渡せる
 * - 決定的な手がかりは、「初期の手がかり2つがそろっている人」に、得意が合えば当たる（その人が、真の探偵になる）
 * - 得意は合うが、そろっていない人に渡すと、いいところまで言うが確信が持てない。ターンを使うだけ
 *   （このときは「渡した」に数えない。そろえたあとで、もう一度渡せる。ここは、みこが決めた）
 * - 真の探偵が1人以上いれば、「だれに真実をまかせる？」へ進める（ターンが残っていても進める。ターンが尽きたら強制）
 *   1人ならその人、2人ならどちらか1人、3人なら「3人全員」か1人
 * - ターンが尽きて、真の探偵がいなければ、バッドエンド
 */
export type Kind = 'how' | 'who' | 'why';

/** 3人の本当の得意。やにかわは、どれでもない */
export const TYPE_OF: Record<string, Kind | undefined> = { kiryu: 'how', kamishiro: 'who', tsukishiro: 'why', yanikawa: undefined };

export interface Clue {
  id: string;
  kind: Kind;
  /** 1 = 1段階目、2 = 2段階目（初期の手がかり）、3 = 決定的な手がかり（後半戦） */
  stage: 1 | 2 | 3;
}

export const TURNS = 9;

export interface RaiseState {
  /** 使ったターン（0〜9） */
  turn: number;
  /** 手がかりの id → 渡した相手の id */
  given: Record<string, string[]>;
  /** 相手の id → 当たった初期の手がかりの id（決定的な手がかりは、ここに入れない） */
  hits: Record<string, string[]>;
  /** 真の探偵（決定的な手がかりが当たった人）。当たった順 */
  finals: string[];
  /** バッドエンドになった */
  over: boolean;
  /** ミッドポイントを見た（ここから後半戦） */
  mid: boolean;
  /** 後半戦の入りのセリフを見た */
  intro2: boolean;
}

/**
 * hit = 当たり（初期の手がかり）／miss = 外れ／all = やにかわに渡した（全員での会話）
 * final = 決定的な手がかりが当たった（真の探偵になった）／near = 得意は合うが、まだそろっていない人に、決定的な手がかりを渡した
 */
export type GiveResult = 'hit' | 'miss' | 'all' | 'final' | 'near';

/** だれに真実をまかせるか。all = 3人全員（真エンド）、bad = だれもいない（バッドエンド） */
export type Truth = 'kiryu' | 'kamishiro' | 'tsukishiro' | 'all' | 'bad';

export const newRaise = (): RaiseState => ({ turn: 0, given: {}, hits: {}, finals: [], over: false, mid: false, intro2: false });

export const anyHit = (s: RaiseState): boolean => Object.values(s.hits).some((a) => a.length > 0);

/** いま手もとにある手がかり（1段階目は、はじめから。2段階目は、どれか1つ当たったあと。決定的な手がかりは、後半戦から） */
export const hand = <T extends Clue>(s: RaiseState, clues: T[]): T[] => clues.filter((c) => c.stage === 1 || (c.stage === 2 && anyHit(s)) || (c.stage === 3 && s.mid));

/** この手がかりを、この人に渡せるか */
export const canGive = (s: RaiseState, clueId: string, person: string): boolean => !s.over && s.turn < TURNS && !(s.given[clueId] ?? []).includes(person);

/** そろった人（その人の初期の手がかり2つが、両方当たった） */
export const ready = (s: RaiseState): string[] => Object.keys(s.hits).filter((p) => s.hits[p].length >= 2);

/** 「だれに真実をまかせる？」へ進めるか（後半戦で、真の探偵が1人以上いる） */
export const canEnd = (s: RaiseState): boolean => s.mid && s.finals.length > 0;

/** ターンが尽きた。真の探偵がいれば、まかせる相手をえらぶしかない */
export const mustEnd = (s: RaiseState): boolean => canEnd(s) && s.turn >= TURNS;

/** まかせられる相手。3人ともそろっていれば、先頭に「3人全員」 */
export const truthChoices = (s: RaiseState): Truth[] => (canEnd(s) ? [...(s.finals.length >= 3 ? (['all'] as Truth[]) : []), ...(s.finals as Truth[])] : []);

/** 画面に出す時刻（22:00 → 23:00 → 0:00 → … → 7:00） */
export const clock = (turn: number): string => `${(22 + turn) % 24}:00`;

/** 手がかりを渡す。ターンを1つ使う */
export function give(s: RaiseState, clue: Clue, person: string): { state: RaiseState; result: GiveResult } {
  const type = TYPE_OF[person];
  const result: GiveResult =
    type === undefined ? 'all' : type !== clue.kind ? 'miss' : clue.stage !== 3 ? 'hit' : ready(s).includes(person) ? 'final' : 'near';
  const state: RaiseState = {
    ...s,
    turn: s.turn + 1,
    // near（まだそろっていない人に、決定的な手がかりを渡した）は、「渡した」に数えない。そろえたあとで、もう一度渡せる
    given: result === 'near' ? s.given : { ...s.given, [clue.id]: [...(s.given[clue.id] ?? []), person] },
    hits: result === 'hit' ? { ...s.hits, [person]: [...(s.hits[person] ?? []), clue.id] } : s.hits,
    finals: result === 'final' ? [...s.finals, person] : s.finals,
  };
  state.over = s.mid
    ? // 後半戦: ターンが尽きて、真の探偵がいない
      state.turn >= TURNS && state.finals.length === 0
    : // 前半戦: 3ターンのうちに1つも当たらない／8ターン目までに1人もそろわない
      (state.turn >= 3 && !anyHit(state)) || (state.turn >= 8 && ready(state).length === 0);
  return { state, result };
}
