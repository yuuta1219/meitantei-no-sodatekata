/** 討論パートの試作（src/debate/rounds.ts）の決まりを確かめる */
import { FACES, FACE_TABLE, KIME, faceOf } from '../src/debate/faces';
import { describe, expect, it } from 'vitest';
import { CARDS, INSIGHTS, type Det } from '../src/debate/data';
import { D1_END } from '../src/debate/debate1';
import { DECOY_REPLY } from '../src/debate/decoys';
import { DEADLINE, DEBATES, HAND, HELD, LOST_OPEN, MAX_MISS, ROUNDS, clickRed, current, give, isLost, lapEnd, newGame, solvedBy, toldDets, type GState } from '../src/debate/rounds';

const start = (lack: string[] = []) => newGame(lack).s;
const weakOf = (s: GState) => current(s).loop.find((x) => x.red?.weak)!.red!.id;
const decoyOf = (s: GState) => current(s).loop.find((x) => x.red && !x.red.weak)!.red!.id;
/** いまの論点を、正しく崩す */
const solve = (s: GState) => {
  const r = current(s);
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
      if (r.mode === 'held' && r.by !== 'yanikawa') expect(r.answers.some((a) => HELD[r.by as Det].includes(a))).toBe(true);
      else expect(r.answers.every((a) => HAND.includes(a))).toBe(true);
    }
  });
});

describe('論点を崩していく', () => {
  it('5つの論点を正しく崩すと、2時より前に成功（3人とも真の探偵）', () => {
    let s = start();
    for (let i = 0; i < ROUNDS.length; i++) s = solve(s);
    expect(s.result).toBe('win');
    expect(s.t).toBeLessThan(DEADLINE);
    expect(solvedBy(s)).toBe(5);
    expect(s.grown).toEqual(['kiryu', 'kamishiro', 'tsukishiro']);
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

  it('探索で渡せていない論点は、はじめに氷室の特別な演出が入る。赤い言葉は押せない', () => {
    const s0 = start(['E2']);
    const a0 = clickRed(s0, weakOf(s0));
    // 論点1（氷室の論点）を崩すと、論点2の入りのあとに、特別な演出
    const g = give(a0.s, ROUNDS[0].answers[0]);
    expect(g.s.round).toBe(1);
    expect(isLost(g.s)).toBe(true);
    expect(g.lines.slice(-LOST_OPEN.length)).toEqual(LOST_OPEN);
    expect(LOST_OPEN[0].kind).toBe('lost');
    // 正しい言葉も、はずれも、押しても何も起きない（まちがいにもならない）
    for (const id of [weakOf(g.s), decoyOf(g.s)]) {
      const a = clickRed(g.s, id);
      expect(a.s).toBe(g.s);
      expect(a.lines).toHaveLength(0);
    }
  });
  it('渡せていない論点は、1周したら氷室が言ってしまい（失敗の流れ）、次の論点へ。その探偵は真の探偵になれない', () => {
    const s = solve(start(['E2']));
    const l = lapEnd(s);
    expect(l.lines.slice(0, ROUNDS[1].forced.length)).toEqual(ROUNDS[1].forced);
    expect(l.s.round).toBe(2);
    expect(l.s.logs[1].via).toBe('told');
    expect(toldDets(l.s)).toEqual(['kamishiro']);
    expect(isLost(l.s)).toBe(false);
  });
  it('渡せている論点は、1周しても氷室は言わない（もう一度、話してもらう）', () => {
    const s = solve(start());
    const l = lapEnd(s);
    expect(l.s.round).toBe(1);
    expect(l.lines).toHaveLength(0);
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

  it('氷室が言ってしまった論点の探偵は、真の探偵になれない（論点1〜3 → 霧生・雨宮。残るのは月城）', () => {
    let s = start();
    for (let r = 0; r < ROUNDS.length && !s.result; r++) {
      if (r < 3) for (let i = 0; i < MAX_MISS; i++) s = clickRed(s, decoyOf(s)).s;
      else s = solve(s);
    }
    expect(s.result).toBe('win');
    expect(s.grown).toEqual(['tsukishiro']);
  });

  it('真の探偵が1人もいないと、説はくずれても失敗', () => {
    let s = start();
    // 論点1（霧生）・2（雨宮）・5（月城）を氷室が言ってしまう
    for (let r = 0; r < ROUNDS.length && !s.result; r++) {
      if (r === 0 || r === 1 || r === 4) for (let i = 0; i < MAX_MISS; i++) s = clickRed(s, decoyOf(s)).s;
      else s = solve(s);
    }
    expect(s.grown).toEqual([]);
    expect(s.result).toBe('weak');
  });

  it('討論1で言われた・探索で渡せていない探偵（out）は、討論2で全部気づいても、真の探偵になれない', () => {
    let s = newGame([], 'd2', ['kiryu']).s;
    for (let i = 0; i < ROUNDS.length; i++) s = solve(s);
    expect(s.result).toBe('win');
    expect(s.grown).toEqual(['kamishiro', 'tsukishiro']);
  });

  it('会話を何周しても、時間切れにならない（12/24 本人「間違えていい回数で」）。時計は2時の1分前で止まる', () => {
    let s = start();
    for (let i = 0; i < 80 && !s.result; i++) s = lapEnd(s).s;
    expect(s.result).not.toBe('time');
    expect(s.t).toBeLessThan(s.deadline);
  });

  it('立ち絵の差分は、その人の絵があるものだけ。カットインは決め台詞', () => {
    const ID: Record<string, keyof typeof FACES> = { 氷室: 'himuro', 霧生: 'kiryu', 雨宮: 'kamishiro', 月城: 'tsukishiro', やにかわ: 'yanikawa', 黒田: 'kuroda' };
    for (const [who, rows] of Object.entries(FACE_TABLE)) for (const f of Object.values(rows)) expect(FACES[ID[who]]).toContain(f);
    for (const r of ROUNDS) expect(Object.values(KIME)).toContain(r.cutin);
    expect(faceOf('氷室', '朝の7時に、船が来る', { kind: 'inner' })).toBe('tense');
    expect(faceOf('氷室', '20時半。あの人は、生きていた', { kind: 'inner' })).toBe('think');
    expect(faceOf('やにかわ', 'ふう……。予約、ね')).toBe('sigh');
  });
});

describe('練習の討論「やにかわの推理」（1章のまん中）', () => {
  const d0 = () => newGame([], 'd0').s;
  it('論点は3つ。赤い言葉は本当の矛盾が1つと、はずれが2つ以上。論点1・2は氷室が記録を渡す、論点3は押すだけ', () => {
    const rs = DEBATES.d0.rounds;
    expect(rs.map((r) => r.mode)).toEqual(['himuro', 'himuro', 'self']);
    for (const r of rs) {
      expect(r.by).toBe('yanikawa');
      expect(r.loop.filter((x) => x.red?.weak)).toHaveLength(1);
      expect(r.loop.filter((x) => x.red && !x.red.weak).length).toBeGreaterThanOrEqual(2);
      for (const x of r.loop) if (x.red) expect(x.text).toContain(x.red.phrase);
      for (const a of r.answers) {
        expect(CARDS[a]).toBeTruthy();
        expect(DEBATES.d0.hand).toContain(a);
      }
      // まちがったものを渡したときの返事は、手持ちのものだけ
      for (const c of Object.keys(r.wrong ?? {})) expect(DEBATES.d0.hand).toContain(c);
    }
  });
  it('3つとも崩すと、黒田が覆面だと認めて終わる（このあと 1章 ページ59）。カットインは、やにかわの決め台詞', () => {
    let s = d0();
    const lines = [];
    for (let i = 0; i < DEBATES.d0.rounds.length; i++) {
      const r = current(s);
      const a = clickRed(s, weakOf(s));
      lines.push(...a.lines);
      if (r.mode === 'himuro') {
        // 糸が巻きついたら、カメラはやにかわへ（ヒントを最初に言うのが、やにかわ）
        expect(a.lines[0]).toMatchObject({ kind: 'bind', who: 'やにかわ' });
        expect(a.s.awaiting).toBe(true);
        const g = give(a.s, r.answers[0]);
        expect(g.lines[0]).toEqual({ who: '氷室', text: r.giveLine });
        expect(g.lines.slice(1, 1 + r.given!.length)).toEqual(r.given);
        lines.push(...g.lines);
        s = g.s;
      } else s = a.s;
    }
    expect(s.result).toBe('win');
    expect(lines.filter((l) => l.kind === 'cutin').map((l) => l.text)).toEqual(DEBATES.d0.rounds.map((r) => r.cutin));
    expect(lines.at(-1)?.text).toBe('だが、殺してねえ。オレは、ふりをしただけだ');
    expect(lines.some((l) => l.text.includes('ぜんぶ、あいつが書いた台本だ'))).toBe(true);
  });
  it('ゲームオーバーなし: ちがう記録を何回渡しても、選びなおせる（やにかわが返事をする。氷室が言ってしまうことはない）', () => {
    let s = clickRed(d0(), weakOf(d0())).s;
    for (let i = 0; i < 6; i++) {
      const g = give(s, 'Y3');
      expect(g.lines.some((l) => l.who === 'やにかわ' && l.text.includes('一服'))).toBe(true);
      expect(g.lines.some((l) => l.text.includes('黒田くんで、合ってる'))).toBe(false);
      s = g.s;
    }
    expect(s.awaiting).toBe(true);
    expect(s.round).toBe(0);
    for (let i = 0; i < 30; i++) s = lapEnd(s).s;
    expect(s.result).toBeNull();
  });
});

describe('討論1「地下の密室」', () => {
  const d1 = (lack: string[] = []) => newGame(lack, 'd1').s;
  it('論点は2つ。どちらも4人がそろって話し、赤い言葉は本当の矛盾が1つと、はずれが2つ', () => {
    for (const r of DEBATES.d1.rounds) {
      expect(new Set(r.loop.map((x) => x.who))).toEqual(new Set(['やにかわ', '霧生', '雨宮', '月城']));
      expect(r.loop.filter((x) => x.red?.weak)).toHaveLength(1);
      expect(r.loop.filter((x) => x.red && !x.red.weak).length).toBeGreaterThanOrEqual(2);
      for (const a of r.answers) expect(CARDS[a]).toBeTruthy();
    }
  });
  it('2つとも崩すと成功。終わりは「扉のほかの入り口」（このあと 2章 ボタン）', () => {
    let s = d1();
    const lines = [];
    for (let i = 0; i < DEBATES.d1.rounds.length; i++) {
      const r = current(s);
      const a = clickRed(s, weakOf(s));
      lines.push(...a.lines);
      if (r.mode === 'himuro') {
        const g = give(a.s, r.answers[0]);
        lines.push(...g.lines);
        s = g.s;
      } else s = a.s;
    }
    expect(s.result).toBe('win');
    expect(lines).toContain(D1_END[0]);
    // カットインは、その探偵の決め台詞
    expect(lines.filter((l) => l.kind === 'cutin').map((l) => l.text)).toEqual([KIME.雨宮, KIME.霧生]);
  });
  it('探索1で霧生に「地下のほかの扉」を渡せていないと、論点2は赤い言葉なし。1周すると氷室が言ってしまい、それでも討論1はおわる', () => {
    const s = solve(d1(['K4']));
    expect(s.round).toBe(1);
    expect(isLost(s)).toBe(true);
    const a = clickRed(s, weakOf(s));
    expect(a.lines).toHaveLength(0);
    const l = lapEnd(s);
    expect(l.s.result).toBe('win');
    expect(toldDets(l.s)).toEqual(['kiryu']);
    expect(l.lines).toContain(D1_END[0]);
  });
  it('時間切れはない（23:15 をこえても失敗にならない）', () => {
    let s = d1();
    for (let i = 0; i < 40 && !s.result; i++) s = lapEnd(s).s;
    expect(s.result).not.toBe('time');
    expect(s.t).toBeLessThan(s.deadline);
  });
});

// 小さな討論「にんじん消失事件」（12/25 本人。1章の夕食。src/debate/debaten.ts）
describe('小さな討論「にんじん消失事件」', () => {
  const dn = () => newGame([], 'dn').s;
  it('論点は1つ。正解はやにかわ「ふたには、さわってない」で、霧生がふたの取っ手の白い毛で気づく。はずれは3つで、どれにも言葉ごとの返事がある', () => {
    const [r] = DEBATES.dn.rounds;
    expect(DEBATES.dn.rounds).toHaveLength(1);
    expect(r.loop.find((x) => x.red?.weak)?.red?.phrase).toBe('ふたには、さわってない');
    expect(r.by).toBe('kiryu');
    expect(DEBATES.dn.held.kiryu).toContain('fur');
    expect(CARDS.fur.title).toContain('白い毛');
    const decoys = r.loop.filter((x) => x.red && !x.red.weak);
    expect(decoys).toHaveLength(3);
    for (const x of decoys) expect(DECOY_REPLY[x.red!.id], x.red!.id).toBeTruthy();
    for (const x of r.loop) if (x.red) expect(x.text).toContain(x.red.phrase);
  });
  it('まちがえても終わらない（何回でも）。正解を押すと、霧生のカットイン（決め台詞「……タネが、見えました」）で、おわり', () => {
    let s = dn();
    for (let k = 0; k < MAX_MISS + 2; k++) s = clickRed(s, decoyOf(s)).s;
    expect(s.result).toBeNull();
    const step = clickRed(s, weakOf(s));
    expect(step.s.result).toBe('win');
    expect(step.lines.find((l) => l.kind === 'cutin')).toMatchObject({ who: '霧生', text: KIME.霧生 });
    expect(step.lines.some((l) => l.text === '……ポケットだね')).toBe(true);
  });
});
