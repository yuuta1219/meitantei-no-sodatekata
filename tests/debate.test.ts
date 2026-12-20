/** 討論パートの試作（src/debate/engine.ts）の決まりを確かめる */
import { describe, expect, it } from 'vitest';
import { CARDS, DETS, PEOPLE, RECORDS, type Who } from '../src/debate/data';
import { DEADLINE, give, liveComments, newDebate, ownCount, pick, pin, play, stage, watch, wantsToSpeak, type DState } from '../src/debate/engine';

const start = () => newDebate().s;
const run = (s: DState, ...steps: ((s: DState) => DState)[]) => steps.reduce((acc, f) => f(acc), s);
const G = (cards: string[], to: Who) => (s: DState) => give(s, cards, to).s;
const P = (id: string) => (s: DState) => play(s, id).s;

describe('説を崩す流れ', () => {
  it('証拠を見せていく最短の流れで、1時までに崩せる', () => {
    const s = run(
      start(),
      P('E1'),
      G(['E1'], 'kiryu'), // 霧生: 20:05 の予約
      G(['N1'], 'kamishiro'), // 雨宮: 引き継いで、黒田は部屋の中
      G([], 'kiryu'), // 霧生: 上の床の血
      G([], 'kamishiro'), // 雨宮: 20:52 からリビング
      P('E8'),
      G(['E5', 'E8'], 'tsukishiro'), // 月城: 2つを関連づけて
    );
    expect(s.result).toBe('win');
    expect(s.t).toBeLessThan(DEADLINE);
  });

  it('前の推理が出ていないと、正しい人に見せても気づけない（推理リレー）', () => {
    const s = run(start(), P('E2'), G(['E2'], 'kamishiro'));
    expect(s.got.o2).toBeTruthy(); // 気づき止まり
    expect(s.got.i2).toBeFalsy();
    expect(s.phase).toBe('A');
  });

  it('気づきを持った雨宮は、霧生の推理が出たあと、見守れば自分から言う', () => {
    let s = run(start(), P('E2'), G(['E2'], 'kamishiro'), P('E1'), G(['E1'], 'kiryu'));
    expect(s.phase).toBe('B');
    expect(wantsToSpeak(s, 'kamishiro')).toBe(true);
    s = watch(s).s;
    expect(s.got.i2?.via).toBe('self');
    expect(s.phase).toBe('C');
  });

  it('育てた霧生は、アーカイブを流すだけで、自分から気づく（氷室が見せなくてよい）', () => {
    let s = run(start(), P('E6'), G(['E6'], 'kiryu'));
    expect(stage(s, 'kiryu')).toBe(1);
    s = play(s, 'E1').s;
    expect(s.got.i1?.via).toBe('self');
  });

  it('コメント・質問・見守るだけでも崩せる。そのときは「自分の推理」が多い', () => {
    let s = start();
    s = watch(s).s; // A: やにかわの話が進む
    s = watch(s).s;
    expect(liveComments(s)).toContain('Q1');
    s = pick(s, 'Q1');
    s = give(s, ['Q1'], 'kiryu').s; // コメントから、霧生が予約に気づく
    expect(s.got.i1?.via).toBe('comment');
    s = give(s, [], 'kamishiro').s; // 質問
    expect(s.phase).toBe('C');
    s = watch(s).s; // 霧生が自分から
    s = watch(s).s; // 雨宮が自分から
    expect(s.phase).toBe('D');
    s = give(s, ['E5'], 'tsukishiro').s; // まだ足りない
    expect(s.result).toBeNull();
    s = play(s, 'E8').s; // 月城は E5 で気づきを持っていないので、自分からは言わない
    s = give(s, [], 'tsukishiro').s;
    expect(s.result).toBe('win');
    expect(ownCount(s)).toBeGreaterThanOrEqual(3);
  });
});

describe('失敗', () => {
  it('見守るだけだと、うなずきが広がって失敗する', () => {
    let s = start();
    for (let i = 0; i < 12 && !s.result; i++) s = watch(s).s;
    expect(s.result === 'sway' || s.result === 'time').toBe(true);
  });

  it('切り抜き動画を月城に見せると、黒田説が強くなり、月城がうなずきかける', () => {
    const s0 = start();
    const s = give(s0, ['E7'], 'tsukishiro').s;
    expect(s.op.kuroda).toBeGreaterThan(s0.op.kuroda);
    expect(s.sway.tsukishiro).toBe(1);
    expect(s.flow.at(-1)?.tone).toBe('bad');
  });

  it('根拠を持たない人に、やにかわの発言だけを確かめさせると、うなずく', () => {
    const s = run(start(), (x) => pin(x, 'S1'), G(['S1'], 'kamishiro'));
    expect(s.sway.kamishiro).toBe(1);
  });

  it('世論は勝ち負けを決めない（黒田説の声が強いままでも、論理がそろえば崩れる）', () => {
    let s = run(start(), P('E1'), G(['E1'], 'kiryu'), G(['N1'], 'kamishiro'), G([], 'kiryu'), G([], 'kamishiro'), P('E8'));
    s = { ...s, op: { kuroda: 80, fan: 10, unsure: 5, evidence: 3, himuro: 2 } };
    s = give(s, ['E5', 'E8'], 'tsukishiro').s;
    expect(s.result).toBe('win');
  });
});

describe('総当たりでは、まず崩せない', () => {
  it('でたらめに手を選ぶと、ほとんど失敗する', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const choice = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
    let wins = 0;
    const N = 2000;
    for (let n = 0; n < N; n++) {
      let s = start();
      for (let k = 0; k < 40 && !s.result; k++) {
        const r = rnd();
        if (r < 0.15) s = watch(s).s;
        else if (r < 0.3) s = play(s, choice(RECORDS)).s;
        else if (r < 0.4) {
          const c = liveComments(s);
          if (c.length) s = pick(s, choice(c));
        } else {
          const hand = s.hand.filter((c) => CARDS[c]);
          const cards = r < 0.5 ? [] : r < 0.85 || hand.length < 2 ? [choice(hand)] : [choice(hand), choice(hand)].filter((v, i, a) => a.indexOf(v) === i);
          s = give(s, cards, choice(PEOPLE)).s;
        }
      }
      if (s.result === 'win') wins++;
    }
    // eslint-disable-next-line no-console
    console.log(`でたらめ: ${wins}/${N} 勝ち`);
    expect(wins / N).toBeLessThan(0.1);
  });

  it('どの探偵も、はじめは自分からは話さない', () => {
    const s = start();
    for (const d of DETS) expect(stage(s, d)).toBe(0);
  });
});
