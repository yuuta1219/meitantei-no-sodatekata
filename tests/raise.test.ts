/** 育てるパート（前半戦）の決まり（src/game/raise.ts）を確かめる。決まりのもとは、midplot のビート8 */
import { describe, expect, it } from 'vitest';
import { HUB_FINAL, HUB_HIT, HUB_ITEMS, HUB_MISS, HUB_NEAR, HUB_PEOPLE } from '../src/game/hub';
import { TYPE_OF, canEnd, canGive, clock, give, hand, mustEnd, newRaise, ready, truthChoices, type Clue, type RaiseState } from '../src/game/raise';

const clue = (id: string): Clue => HUB_ITEMS.find((c) => c.id === id)!;

describe('手がかりを渡す', () => {
  it('はじめの手持ちは、1段階目の3つ（ハウ・フー・ホワイに1つずつ）', () => {
    const h = hand(newRaise(), HUB_ITEMS);
    expect(h.map((c) => c.kind).sort()).toEqual(['how', 'who', 'why']);
    expect(h.every((c) => c.stage === 1)).toBe(true);
  });
  it('得意な人に渡すと当たり。2段階目の3つがふえる。手がかりは手もとに残る', () => {
    const { state, result } = give(newRaise(), clue('doors'), 'kiryu');
    expect(result).toBe('hit');
    expect(state.turn).toBe(1);
    expect(hand(state, HUB_ITEMS)).toHaveLength(6);
  });
  it('得意でない人に渡すと外れ。ターンだけ減る。同じ人には、もう渡せない', () => {
    const { state, result } = give(newRaise(), clue('doors'), 'tsukishiro');
    expect(result).toBe('miss');
    expect(state.turn).toBe(1);
    expect(hand(state, HUB_ITEMS)).toHaveLength(3);
    expect(canGive(state, 'doors', 'tsukishiro')).toBe(false);
    expect(canGive(state, 'doors', 'kiryu')).toBe(true);
  });
  it('やにかわに渡すと、全員での会話（当たりにならない。ターンは使う）', () => {
    const { state, result } = give(newRaise(), clue('doors'), 'yanikawa');
    expect(result).toBe('all');
    expect(state.turn).toBe(1);
    expect(hand(state, HUB_ITEMS)).toHaveLength(3);
  });
  it('3ターンのうちに1つも当たらなければ、バッドエンド', () => {
    let s = newRaise();
    s = give(s, clue('doors'), 'tsukishiro').state;
    s = give(s, clue('doors'), 'kamishiro').state;
    expect(s.over).toBe(false);
    s = give(s, clue('clip'), 'kiryu').state;
    expect(s.over).toBe(true);
  });
  it('同じ人に、その人の手がかり2つを両方渡すと、そろう', () => {
    let s = newRaise();
    s = give(s, clue('doors'), 'kiryu').state;
    expect(ready(s)).toEqual([]);
    s = give(s, clue('blood'), 'kiryu').state;
    expect(ready(s)).toEqual(['kiryu']);
    expect(s.over).toBe(false);
  });
  it('8ターン目までに1人もそろわなければ、バッドエンド', () => {
    let s = newRaise();
    s = give(s, clue('doors'), 'kiryu').state; // 1つ当てる（そろえない）
    for (const [c, p] of [['doors', 'tsukishiro'], ['doors', 'kamishiro'], ['doors', 'yanikawa'], ['clip', 'kiryu'], ['clip', 'kamishiro'], ['clip', 'yanikawa']] as const) s = give(s, clue(c), p).state;
    expect(s.turn).toBe(7);
    expect(s.over).toBe(false);
    s = give(s, clue('kitchen-cam'), 'kiryu').state;
    expect(s.turn).toBe(8);
    expect(s.over).toBe(true);
  });
  it('時刻は 22:00 から、1ターンで1時間すすむ', () => {
    expect([0, 1, 2, 9].map(clock)).toEqual(['22:00', '23:00', '0:00', '7:00']);
  });
});

/** 前半戦で、この人たちの初期の手がかり2つをそろえて、ミッドポイントを見たところまで進める */
const afterMid = (people: string[]): RaiseState => {
  const pair: Record<string, [string, string]> = { kiryu: ['doors', 'blood'], kamishiro: ['kitchen-cam', 'shoes'], tsukishiro: ['clip', 'note'] };
  let s = newRaise();
  for (const p of people) for (const c of pair[p]) s = give(s, clue(c), p).state;
  return { ...s, mid: true };
};

describe('後半戦（ミッドポイントのあと）', () => {
  it('決定的な手がかり3つがふえる（前半の6つも、手もとに残る）', () => {
    const s = afterMid(['kiryu']);
    expect(hand({ ...s, mid: false }, HUB_ITEMS)).toHaveLength(6);
    expect(hand(s, HUB_ITEMS).filter((c) => c.stage === 3).map((c) => c.kind).sort()).toEqual(['how', 'who', 'why']);
    expect(hand(s, HUB_ITEMS)).toHaveLength(9);
  });
  it('そろっている人に、得意の合う決定的な手がかりを渡すと、真の探偵になる', () => {
    const { state, result } = give(afterMid(['kiryu']), clue('reserve'), 'kiryu');
    expect(result).toBe('final');
    expect(state.finals).toEqual(['kiryu']);
    expect(canEnd(state)).toBe(true);
    expect(truthChoices(state)).toEqual(['kiryu']);
    expect(state.over).toBe(false);
  });
  it('得意は合うが、そろっていない人に渡すと、ターンを使うだけ。そろえたあとで、もう一度渡せる', () => {
    let s = afterMid(['kiryu']);
    const r = give(s, clue('room-cam'), 'kamishiro');
    expect(r.result).toBe('near');
    expect(r.state.turn).toBe(s.turn + 1);
    expect(r.state.finals).toEqual([]);
    expect(canGive(r.state, 'room-cam', 'kamishiro')).toBe(true);
    // 後半戦でも、前半の手がかりで、ほかの人をそろえられる
    s = give(r.state, clue('kitchen-cam'), 'kamishiro').state;
    s = give(s, clue('shoes'), 'kamishiro').state;
    expect(ready(s).sort()).toEqual(['kamishiro', 'kiryu']);
    expect(give(s, clue('room-cam'), 'kamishiro').result).toBe('final');
  });
  it('得意のちがう人に渡すと外れ。やにかわに渡すと、全員での会話', () => {
    const s = afterMid(['kiryu']);
    expect(give(s, clue('reserve'), 'tsukishiro').result).toBe('miss');
    expect(give(s, clue('reserve'), 'yanikawa').result).toBe('all');
  });
  it('真の探偵が2人なら、どちらか1人。3人なら、「3人全員」もえらべる', () => {
    let s = afterMid(['kiryu', 'kamishiro']);
    s = give(s, clue('reserve'), 'kiryu').state;
    s = give(s, clue('room-cam'), 'kamishiro').state;
    expect(truthChoices(s)).toEqual(['kiryu', 'kamishiro']);
    // 9ターン全部を当てたときだけ、3人そろう（真エンド）
    let all = afterMid(['kiryu', 'kamishiro', 'tsukishiro']);
    for (const [c, p] of [['reserve', 'kiryu'], ['room-cam', 'kamishiro'], ['resume', 'tsukishiro']] as const) all = give(all, clue(c), p).state;
    expect(all.turn).toBe(9);
    expect(truthChoices(all)).toEqual(['all', 'kiryu', 'kamishiro', 'tsukishiro']);
    expect(mustEnd(all)).toBe(true);
    expect(all.over).toBe(false);
  });
  it('ターンが尽きて、真の探偵がいなければ、バッドエンド。いれば、まかせる相手をえらぶしかない', () => {
    let s = afterMid(['kiryu']); // 2ターン使っている
    for (const [c, p] of [['reserve', 'tsukishiro'], ['reserve', 'kamishiro'], ['reserve', 'yanikawa'], ['room-cam', 'kiryu'], ['room-cam', 'tsukishiro'], ['room-cam', 'yanikawa']] as const) s = give(s, clue(c), p).state;
    expect(s.turn).toBe(8);
    expect(s.over).toBe(false);
    const bad = give(s, clue('resume'), 'kiryu').state;
    expect(bad.turn).toBe(9);
    expect(bad.over).toBe(true);
    expect(canEnd(bad)).toBe(false);
    const good = give(s, clue('reserve'), 'kiryu').state;
    expect(good.over).toBe(false);
    expect(mustEnd(good)).toBe(true);
  });
  it('前半戦のあいだは、決定的な手がかりを持っていない。真実も、まかせられない', () => {
    const s = give(give(newRaise(), clue('doors'), 'kiryu').state, clue('blood'), 'kiryu').state;
    expect(hand(s, HUB_ITEMS).some((c) => c.stage === 3)).toBe(false);
    expect(canEnd(s)).toBe(false);
  });
});

describe('リビングの画面のデータ', () => {
  it('手がかりは9つ。ハウ・フー・ホワイに、1段階目・2段階目・決定的な手がかりが1つずつ', () => {
    expect(HUB_ITEMS.map((c) => `${c.kind}${c.stage}`).sort()).toEqual(['how1', 'how2', 'how3', 'who1', 'who2', 'who3', 'why1', 'why2', 'why3']);
  });
  it('当たりの会話は、初期の手がかり6つぶん。決定的な手がかりの当たりは3つぶん。外れと「あと少し」の会話は、3人ぶん', () => {
    expect(Object.keys(HUB_HIT).sort()).toEqual(HUB_ITEMS.filter((c) => c.stage !== 3).map((c) => c.id).sort());
    expect(Object.keys(HUB_FINAL).sort()).toEqual(HUB_ITEMS.filter((c) => c.stage === 3).map((c) => c.id).sort());
    expect(Object.keys(HUB_NEAR).sort()).toEqual(HUB_PEOPLE.filter((p) => TYPE_OF[p.id]).map((p) => p.id).sort());
    expect(Object.keys(HUB_MISS).sort()).toEqual(HUB_PEOPLE.filter((p) => TYPE_OF[p.id]).map((p) => p.id).sort());
  });
});
