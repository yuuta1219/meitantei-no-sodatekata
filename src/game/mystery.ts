/**
 * 調査パートのルール（画面から切り離して、テストできるようにしてある）。
 * - 1ターン = 1時間。全部で9ターン（22:30〜6:30）
 * - 誘導: 1人を手がかりへ連れていく。得意分野と合えば正しい推理、合わなければズレ（2回で脱落）
 * - 会話: 手がかりを話題にして3人の反応を見る。その手がかりはもう証拠にならない
 * - 自分の分野の手がかりを3つ正しく集めた人が「真の探偵」。3人ともなら真エンド
 */
import { CLUES, PEOPLE, type Clue, type Person } from './content';

export const TURNS = 9;
export const NEED = 3;
export const DRIFT_OUT = 2;
export const HOURS = ['22:30', '23:30', '0:30', '1:30', '2:30', '3:30', '4:30', '5:30', '6:30'];

export type Ending = 'kamishiro' | 'kiryu' | 'tsukishiro' | 'true' | 'bad';

export interface PersonState {
  correct: string[];
  drift: string[];
  memo: { ok: boolean; text: string }[];
  lost: boolean;
}

export interface GameState {
  turn: number;
  /** 手がかり → 'talk'（話題にした）か、調べた人の id */
  used: Record<string, string>;
  people: Record<Person['id'], PersonState>;
  /** 3つそろった順 */
  completed: Person['id'][];
  over: boolean;
}

export function newGame(): GameState {
  const people = {} as GameState['people'];
  for (const p of PEOPLE) people[p.id] = { correct: [], drift: [], memo: [], lost: false };
  return { turn: 0, used: {}, people, completed: [], over: false };
}

export const person = (id: string) => PEOPLE.find((p) => p.id === id)!;
export const clue = (id: string) => CLUES.find((c) => c.id === id)!;
export const canUse = (g: GameState, clueId: string) => !g.used[clueId];
export const canGuide = (g: GameState, personId: Person['id']) => !g.people[personId].lost;

/** 会話ターン。3人の反応を返す */
export function talk(g: GameState, clueId: string): { who: Person; text: string }[] {
  if (g.over || !canUse(g, clueId)) throw new Error('使えない手がかり');
  const c = clue(clueId);
  g.used[clueId] = 'talk';
  const out = PEOPLE.map((p) => ({
    who: p,
    text: g.people[p.id].lost ? '（黒田さんのことで頭がいっぱいで、聞いていない）' : c.react[p.id],
  }));
  endTurn(g);
  return out;
}

/** 誘導ターン。1人を1つの手がかりへ */
export function guide(g: GameState, personId: Person['id'], clueId: string): { ok: boolean; memo: string; lost: boolean; clue: Clue } {
  if (g.over || !canUse(g, clueId) || !canGuide(g, personId)) throw new Error('連れていけない');
  const p = person(personId);
  const st = g.people[personId];
  const c = clue(clueId);
  g.used[clueId] = personId;
  const ok = c.kind === p.kind;
  const memo = ok ? c.memo : p.drift(c.name);
  st.memo.push({ ok, text: memo });
  if (ok) {
    st.correct.push(clueId);
    if (st.correct.length === NEED) g.completed.push(personId);
  } else {
    st.drift.push(clueId);
    if (st.drift.length >= DRIFT_OUT) st.lost = true;
  }
  endTurn(g);
  return { ok, memo, lost: st.lost, clue: c };
}

function endTurn(g: GameState) {
  g.turn++;
  const allLost = PEOPLE.every((p) => g.people[p.id].lost);
  if (g.turn >= TURNS || allLost) g.over = true;
}

/** 7時の時点でどのエンディングか */
export function ending(g: GameState): Ending {
  const done = g.completed.filter((id) => !g.people[id].lost);
  if (done.length === PEOPLE.length) return 'true';
  if (done.length) return done[0];
  return 'bad';
}

/** エンディングと endings.txt のチャプター番号 */
export const ENDING_CHAPTER: Record<Ending, number> = { kamishiro: 1, kiryu: 2, tsukishiro: 3, true: 4, bad: 5 };
