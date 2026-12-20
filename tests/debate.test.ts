/** 討論パートの試作（src/debate/rounds.ts）の決まりを確かめる */
import { FACES, FACE_TABLE, KIME, faceOf } from '../src/debate/faces';
import { describe, expect, it } from 'vitest';
import { CARDS, INSIGHTS } from '../src/debate/data';
import { DEADLINE, HAND, HELD, MAX_MISS, ROUNDS, clickRed, give, lapEnd, newGame, solvedBy, type GState } from '../src/debate/rounds';

const start = (lack: string[] = []) => newGame(lack).s;
const weakOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red?.weak)!.red!.id;
const decoyOf = (s: GState) => ROUNDS[s.round].loop.find((x) => x.red && !x.red.weak)!.red!.id;
/** いまの論点を、正しく崩す */
const solve = (s: GState) => {
  const r = ROUNDS[s.round];
  const a = clickRed(s, weakOf(s)).s;
  return r.mode === 'himuro' ? give(a, r.answers[0]).s : a;
};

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
  it('答えは、ある推理・アイテムだけを使う。探偵の論点の答えは、討論の前に渡す予定のもの', () => {
    const ids = new Set(INSIGHTS.map((x) => x.id));
    for (const r of ROUNDS) {
      expect(ids.has(r.insight)).toBe(true);
      for (const a of r.answers) expect(CARDS[a]).toBeTruthy();
      if (r.mode === 'held') expect(r.answers.some((a) => HELD[r.by].includes(a))).toBe(true);
      else expect(r.answers.every((a) => HAND.includes(a))).toBe(true);
    }
  });
});

describe('論点を崩していく', () => {
  it('5つの論点を正しく崩すと、1時より前に成功', () => {
    let s = start();
    for (let i = 0; i < ROUNDS.length; i++) s = solve(s);
    expect(s.result).toBe('win');
    expect(s.t).toBeLessThan(DEADLINE);
    expect(solvedBy(s)).toBe(5);
  });

  it('論点1（氷室の論点）: 正しい言葉を押すと、探偵が詰まって、渡すものを選ぶところになる', () => {
    const a = clickRed(start(), weakOf(start()));
    expect(a.s.awaiting).toBe(true);
    expect(a.lines.some((l) => l.who === '氷室')).toBe(true);
    const b = give(a.s, 'E1');
    expect(b.lines[2]?.kind === 'cutin' || b.lines.some((l) => l.kind === 'cutin')).toBe(true);
    expect(b.lines.some((l) => l.text.includes('ありがとうございます、氷室さん'))).toBe(true);
    expect(b.s.hand).not.toContain('E1'); // 使ったものは消える
    expect(b.s.round).toBe(1);
  });

  it('論点1で、ちがうものを渡すと、まちがい。そのまま選びなおせる', () => {
    const a = clickRed(start(), weakOf(start())).s;
    const b = give(a, 'E7').s;
    expect(b.misses).toBe(1);
    expect(b.awaiting).toBe(true);
  });

  it('論点2から: 正しい言葉を押すだけで、持っている探偵がカットインで気づく。使ったアイテムは消える', () => {
    let s = solve(start());
    const a = clickRed(s, weakOf(s));
    expect(a.lines.some((l) => l.kind === 'cutin' && l.who === '雨宮')).toBe(true);
    s = a.s;
    expect(s.round).toBe(2);
    expect(s.held.kamishiro).not.toContain('E2');
  });

  it('討論の前にアイテムを渡せていなかったら、正しい言葉を押しても、何も起きない', () => {
    const s = solve(start(['E2']));
    const a = clickRed(s, weakOf(s));
    expect(a.s).toBe(s);
    expect(a.lines).toHaveLength(0);
  });

  it('はずれの赤い言葉を押すと、まちがい', () => {
    const s0 = start();
    const s = clickRed(s0, decoyOf(s0)).s;
    expect(s.misses).toBe(1);
    expect(s.round).toBe(0);
  });
});

describe('失敗', () => {
  it('1つの論点で3回まちがえると、氷室が言ってしまい、次の論点へ', () => {
    let s = start();
    for (let i = 0; i < MAX_MISS; i++) s = clickRed(s, decoyOf(s)).s;
    expect(s.round).toBe(1);
    expect(s.got.i1?.via).toBe('told');
    expect(s.op.himuro).toBeGreaterThan(start().op.himuro);
  });

  it('3つの論点で氷室が言ってしまうと、説はくずれても失敗', () => {
    let s = start();
    for (let r = 0; r < ROUNDS.length && !s.result; r++) {
      if (r < 3) for (let i = 0; i < MAX_MISS; i++) s = clickRed(s, decoyOf(s)).s;
      else s = solve(s);
    }
    expect(s.result === 'weak' || s.result === 'time').toBe(true);
  });

  it('会話を何周もして1時をこえると、失敗', () => {
    let s = start();
    for (let i = 0; i < 80 && !s.result; i++) s = lapEnd(s).s;
    expect(s.result).toBe('time');
  });

  it('立ち絵の差分は、その人の絵があるものだけ。カットインは決め台詞', () => {
    const ID: Record<string, keyof typeof FACES> = { 氷室: 'himuro', 霧生: 'kiryu', 雨宮: 'kamishiro', 月城: 'tsukishiro', やにかわ: 'yanikawa' };
    for (const [who, rows] of Object.entries(FACE_TABLE)) for (const f of Object.values(rows)) expect(FACES[ID[who]]).toContain(f);
    for (const r of ROUNDS) expect(Object.values(KIME)).toContain(r.cutin);
    expect(faceOf('氷室', '朝の7時に、船が来る', { kind: 'inner' })).toBe('tense');
    expect(faceOf('氷室', '20時半。あの人は、生きていた', { kind: 'inner' })).toBe('think');
    expect(faceOf('やにかわ', 'ふう……。予約、ね')).toBe('sigh');
  });
});
