/** 討論パートの試作（src/debate/rounds.ts）の決まりを確かめる */
import { describe, expect, it } from 'vitest';
import { CARDS, INSIGHTS } from '../src/debate/data';
import { COST, DEADLINE, HAND, MAX_MISS, ROUNDS, WRONG, lap, newGame, point, show, solvedBy, type GState } from '../src/debate/rounds';

const start = () => newGame().s;
const weakOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red?.weak)!.red!.id;
const decoyOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red && !x.red.weak)!.red!.id;
const solve = (s: GState) => show(s, weakOf(s), ROUNDS[s.round].answers[0]).s;
/** いまの論点で、まちがいになる手持ち */
const wrongOf = (s: GState) => s.hand.find((c) => !ROUNDS[s.round].answers.includes(c))!;

describe('会話', () => {
  it('どの論点も、4人がそろって話す。赤い言葉は、本当の矛盾が1つと、はずれが2つ以上', () => {
    for (const r of ROUNDS) {
      expect(r.loop.length).toBeGreaterThanOrEqual(10);
      expect(new Set(r.loop.map((x) => x.who))).toEqual(new Set(['やにかわ', '霧生', '雨宮', '月城']));
      expect(r.loop.filter((x) => x.red?.weak)).toHaveLength(1);
      expect(r.loop.filter((x) => x.red && !x.red.weak).length).toBeGreaterThanOrEqual(2);
      for (const x of r.loop) if (x.red) expect(x.text).toContain(x.red.phrase);
    }
  });
  it('答えと、まちがえたときの文は、ある手持ち・推理だけを使う', () => {
    const ids = new Set(INSIGHTS.map((x) => x.id));
    for (const r of ROUNDS) {
      expect(ids.has(r.insight)).toBe(true);
      for (const a of r.answers) expect(CARDS[a]).toBeTruthy();
    }
    for (const c of HAND) expect(WRONG[c]).toBeTruthy();
  });
});

describe('論点を崩していく', () => {
  it('5つの論点を、正しい言葉に正しいものを見せて崩すと、1時より前に成功', () => {
    let s = start();
    for (let i = 0; i < ROUNDS.length; i++) s = solve(s);
    expect(s.result).toBe('win');
    expect(s.t).toBeLessThan(DEADLINE);
    expect(solvedBy(s)).toBe(5);
  });

  it('探偵が言った推理は手持ちにふえて、次の論点で見せられる（推理のリレー）', () => {
    let s = solve(start());
    expect(s.hand).toContain('N1');
    s = show(s, weakOf(s), 'N1').s;
    expect(s.got.i2?.via).toBe('relay');
    expect(s.round).toBe(2);
  });

  it('関係ないものを見せると、まちがい', () => {
    const s0 = start();
    const s = show(s0, weakOf(s0), 'E7').s;
    expect(s.misses).toBe(1);
    expect(s.round).toBe(0);
    expect(s.op.kuroda).toBeGreaterThan(s0.op.kuroda);
  });

  it('はずれの赤い言葉に、正しいものを見せても、まちがい', () => {
    const s0 = start();
    const s = show(s0, decoyOf(s0), 'E1').s;
    expect(s.misses).toBe(1);
  });

  it('指摘だけは、時間がへるが、まちがいには数えない', () => {
    const s0 = start();
    const s = point(s0, weakOf(s0)).s;
    expect(s.t).toBe(s0.t + COST.point);
    expect(s.misses).toBe(0);
  });
});

describe('失敗', () => {
  it('1つの論点で3回まちがえると、氷室が言ってしまい、次の論点へ（推理は手持ちにふえない）', () => {
    let s = start();
    for (let i = 0; i < MAX_MISS; i++) s = show(s, weakOf(s), wrongOf(s)).s;
    expect(s.round).toBe(1);
    expect(s.got.i1?.via).toBe('told');
    expect(s.hand).not.toContain('N1');
    expect(s.op.himuro).toBeGreaterThan(start().op.himuro);
  });

  it('3つの論点で氷室が言ってしまうと、説はくずれても失敗', () => {
    let s = start();
    for (let r = 0; r < ROUNDS.length && !s.result; r++) {
      if (r < 3) for (let i = 0; i < MAX_MISS; i++) s = show(s, weakOf(s), wrongOf(s)).s;
      else s = solve(s);
    }
    expect(s.result === 'weak' || s.result === 'time').toBe(true);
  });

  it('1時をこえると、失敗', () => {
    let s = start();
    for (let i = 0; i < 80 && !s.result; i++) s = lap(s).s;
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
        if (rnd() < 0.15) s = lap(s).s;
        else s = show(s, choice(ROUNDS[s.round].loop.filter((x) => x.red).map((x) => x.red!.id)), choice(s.hand)).s;
      }
      if (s.result === 'win') wins++;
    }
    // eslint-disable-next-line no-console
    console.log(`でたらめ: ${wins}/${N} 成功`);
    expect(wins / N).toBeLessThan(0.1);
  });
});
