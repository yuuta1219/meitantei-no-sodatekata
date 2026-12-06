/**
 * 育てるパート（前半戦）の決まり。midplot のビート8「お楽しみ」に書いてあるものを、そのまま形にした。
 * 画面（src/ui/Hub.tsx）とは別にしてあるので、テスト（tests/raise.test.ts）だけで確かめられる。
 *
 * - ターンは9つ（22:00 から 朝7:00 まで。1ターン＝1時間）
 * - 1ターンに、手がかりを1つ、だれか1人に渡す。当たっても外れても、手がかりは手もとにもどる（減るのはターンだけ）
 * - 同じ手がかりを、同じ人にもう一度渡すことはできない
 * - やにかわに渡すと、全員での会話になる（ターンを1つ使う。当たりにはならない）
 * - はじめは1段階目の3つ。どれか1つでも当たれば、2段階目の3つがふえる
 * - 3ターンのうちに1つも当たらなければ、バッドエンド
 * - 同じ人に、その人の手がかり2つを両方渡せたら（そろったら）、ミッドポイントへ進む選択肢が出る
 * - 8ターン目までに1人もそろわなければ、バッドエンド
 */
export type Kind = 'how' | 'who' | 'why';

/** 3人の本当の得意。やにかわは、どれでもない */
export const TYPE_OF: Record<string, Kind | undefined> = { kiryu: 'how', kamishiro: 'who', tsukishiro: 'why', yanikawa: undefined };

export interface Clue {
  id: string;
  kind: Kind;
  stage: 1 | 2;
}

export const TURNS = 9;

export interface RaiseState {
  /** 使ったターン（0〜9） */
  turn: number;
  /** 手がかりの id → 渡した相手の id */
  given: Record<string, string[]>;
  /** 相手の id → 当たった手がかりの id */
  hits: Record<string, string[]>;
  /** バッドエンドになった */
  over: boolean;
  /** ミッドポイントを見た（ここから先の後半戦は、まだ作っていない） */
  mid: boolean;
}

/** hit = 当たり／miss = 外れ／all = やにかわに渡した（全員での会話） */
export type GiveResult = 'hit' | 'miss' | 'all';

export const newRaise = (): RaiseState => ({ turn: 0, given: {}, hits: {}, over: false, mid: false });

export const anyHit = (s: RaiseState): boolean => Object.values(s.hits).some((a) => a.length > 0);

/** いま手もとにある手がかり（1段階目は、はじめから。2段階目は、どれか1つ当たったあと） */
export const hand = <T extends Clue>(s: RaiseState, clues: T[]): T[] => clues.filter((c) => c.stage === 1 || anyHit(s));

/** この手がかりを、この人に渡せるか */
export const canGive = (s: RaiseState, clueId: string, person: string): boolean => !s.over && !s.mid && s.turn < TURNS && !(s.given[clueId] ?? []).includes(person);

/** そろった人（その人の手がかり2つが、両方当たった） */
export const ready = (s: RaiseState): string[] => Object.keys(s.hits).filter((p) => s.hits[p].length >= 2);

/** 画面に出す時刻（22:00 → 23:00 → 0:00 → … → 7:00） */
export const clock = (turn: number): string => `${(22 + turn) % 24}:00`;

/** 手がかりを渡す。ターンを1つ使う */
export function give(s: RaiseState, clue: Clue, person: string): { state: RaiseState; result: GiveResult } {
  const type = TYPE_OF[person];
  const result: GiveResult = type === undefined ? 'all' : type === clue.kind ? 'hit' : 'miss';
  const state: RaiseState = {
    ...s,
    turn: s.turn + 1,
    given: { ...s.given, [clue.id]: [...(s.given[clue.id] ?? []), person] },
    hits: result === 'hit' ? { ...s.hits, [person]: [...(s.hits[person] ?? []), clue.id] } : s.hits,
  };
  // 3ターンのうちに1つも当たらない／8ターン目までに1人もそろわない → バッドエンド
  state.over = (state.turn >= 3 && !anyHit(state)) || (state.turn >= 8 && ready(state).length === 0);
  return { state, result };
}
