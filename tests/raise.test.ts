/** 育てるパート（前半戦）の決まり（src/game/raise.ts）を確かめる。決まりのもとは、midplot のビート8 */
import { describe, expect, it } from 'vitest';
import { HUB_ITEMS, HUB_PEOPLE, HUB_HIT, HUB_MISS } from '../src/game/hub';
import { TYPE_OF, canGive, clock, give, hand, newRaise, ready, type Clue } from '../src/game/raise';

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

describe('リビングの画面のデータ', () => {
  it('手がかりは6つ。ハウ・フー・ホワイに、1段階目と2段階目が1つずつ', () => {
    expect(HUB_ITEMS.map((c) => `${c.kind}${c.stage}`).sort()).toEqual(['how1', 'how2', 'who1', 'who2', 'why1', 'why2']);
  });
  it('当たりの会話は、手がかり6つぶん。外れの会話は、3人ぶん', () => {
    expect(Object.keys(HUB_HIT).sort()).toEqual(HUB_ITEMS.map((c) => c.id).sort());
    expect(Object.keys(HUB_MISS).sort()).toEqual(HUB_PEOPLE.filter((p) => TYPE_OF[p.id]).map((p) => p.id).sort());
  });
});
