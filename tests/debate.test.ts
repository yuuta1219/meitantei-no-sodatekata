/** 討論パートの試作（src/debate/rounds.ts）の決まりを確かめる */
import { describe, expect, it } from 'vitest';
import { CARDS, DETS } from '../src/debate/data';
import { COST, DEADLINE, MAX_MISS, ROUNDS, canSpeakUp, lap, liveComments, newGame, ownRounds, pick, point, present, stage, type GState } from '../src/debate/rounds';

const start = () => newGame().s;
const weakOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red?.weak)!.red!.id;
const decoyOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red && !x.red.weak)!.red!.id;
/** いまの論点の、正しい答えの1つめ */
const solve = (s: GState) => {
  const a = ROUNDS[s.round].answers[0];
  return present(s, weakOf(s), a.cards, a.to).s;
};

describe('論点を崩していく', () => {
  it('5つの論点を、正しい言葉・正しいアイテム・正しい人で崩すと、1時より前に成功', () => {
    let s = start();
    for (let i = 0; i < ROUNDS.length; i++) s = solve(s);
    expect(s.result).toBe('win');
    expect(s.t).toBeLessThan(DEADLINE);
    expect(ownRounds(s)).toBe(5);
  });

  it('前の論点で出た推理は、次の論点でわたせる（推理リレー）', () => {
    let s = solve(start()); // 霧生の推理 N1 が手に入る
    expect(s.hand).toContain('N1');
    s = present(s, weakOf(s), ['N1'], 'kamishiro').s;
    expect(s.got.i2?.via).toBe('relay');
    expect(s.round).toBe(2);
  });

  it('正しいアイテムでも、得意でない人にわたすと、まちがい', () => {
    const s = present(start(), weakOf(start()), ['E1'], 'tsukishiro').s;
    expect(s.misses).toBe(1);
    expect(s.round).toBe(0);
  });

  it('はずれの赤い言葉に、何をわたしても、まちがい', () => {
    const s0 = start();
    const s = present(s0, decoyOf(s0), ['E1'], 'kiryu').s;
    expect(s.misses).toBe(1);
    expect(s.flow.at(-1)?.text).toContain('本当のこと');
  });

  it('指摘だけは、時間がへるが、やりなおしの回数はへらない', () => {
    const s0 = start();
    const s = point(s0, weakOf(s0)).s;
    expect(s.t).toBe(s0.t + COST.point);
    expect(s.misses).toBe(0);
  });

  it('2つを関連づける論点で、1つだけわたすと、おしいまちがいになる', () => {
    let s = start();
    for (let i = 0; i < 4; i++) s = solve(s);
    expect(s.round).toBe(4);
    s = present(s, weakOf(s), ['E5'], 'tsukishiro').s;
    expect(s.misses).toBe(1);
    expect(s.flow.at(-1)?.text).toContain('もう1つ');
    s = present(s, weakOf(s), ['E5', 'E8'], 'tsukishiro').s;
    expect(s.result).toBe('win');
  });

  it('育った探偵は、答えがもう場に出ていれば、2周したところで自分から言う', () => {
    let s = start();
    s = solve(s); // 1 霧生
    s = solve(s); // 2 雨宮（2階のカメラ）。N2 も場に出る
    s = solve(s); // 3 霧生
    expect(s.round).toBe(3);
    expect(stage(s, 'kamishiro')).toBe(1);
    expect(canSpeakUp(s, 'kamishiro')).toBe(true); // E2 も N2 も、もう場にある
    s = lap(s).s;
    expect(s.round).toBe(3);
    s = lap(s).s;
    expect(s.got.i4?.via).toBe('self');
    expect(s.round).toBe(4);
  });

  it('コメント（スーパーチャット）を拾って、わたすこともできる', () => {
    let s = start();
    expect(liveComments(s)).not.toContain('Q1');
    s = lap(s).s;
    expect(liveComments(s)).toContain('Q1');
    s = pick(s, 'Q1');
    s = present(s, weakOf(s), ['Q1'], 'kiryu').s;
    expect(s.got.i1?.via).toBe('comment');
  });
});

describe('失敗', () => {
  it('1つの論点で3回まちがえると、氷室が言ってしまい、次の論点へ進む（探偵は育たない）', () => {
    let s = start();
    for (let i = 0; i < MAX_MISS; i++) s = present(s, weakOf(s), ['E7'], 'tsukishiro').s;
    expect(s.round).toBe(1);
    expect(s.got.i1?.via).toBe('told');
    expect(stage(s, 'kiryu')).toBe(0);
    expect(s.op.himuro).toBeGreaterThan(start().op.himuro);
  });

  it('3つの論点で氷室が言ってしまうと、説はくずれても失敗', () => {
    let s = start();
    for (let r = 0; r < ROUNDS.length && !s.result; r++) {
      if (r < 3) for (let i = 0; i < MAX_MISS; i++) s = present(s, weakOf(s), ['E7'], 'kiryu').s;
      else s = solve(s);
    }
    expect(s.result === 'weak' || s.result === 'time').toBe(true);
  });

  it('時間が1時をこえると、失敗', () => {
    let s = start();
    for (let i = 0; i < 80 && !s.result; i++) s = point(s, decoyOf(s)).s;
    expect(s.result).toBe('time');
  });

  it('でたらめに選ぶと、ほとんど成功しない', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const choice = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
    let wins = 0;
    const N = 2000;
    for (let n = 0; n < N; n++) {
      let s = start();
      for (let k = 0; k < 80 && !s.result; k++) {
        const reds = ROUNDS[s.round].loop.filter((x) => x.red).map((x) => x.red!.id);
        if (rnd() < 0.2) {
          s = lap(s).s;
          continue;
        }
        const hand = s.hand.filter((c) => CARDS[c]);
        const cards = rnd() < 0.8 ? [choice(hand)] : [choice(hand), choice(hand)].filter((v, i, a) => a.indexOf(v) === i);
        s = present(s, choice(reds), cards, choice(DETS)).s;
      }
      if (s.result === 'win') wins++;
    }
    // eslint-disable-next-line no-console
    console.log(`でたらめ: ${wins}/${N} 成功`);
    expect(wins / N).toBeLessThan(0.05);
  });
});
