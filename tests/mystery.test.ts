import { CLUES, PEOPLE } from '../src/game/content';
import { DRIFT_OUT, TURNS, ending, guide, newGame, talk } from '../src/game/mystery';
import { parseScript } from '../src/story/script';
import fs from 'node:fs';

const of = (kind: string) => CLUES.filter((c) => c.kind === kind).map((c) => c.id);

describe('調査パート', () => {
  it('手がかりは3種類×4つで、場所と反応が3人ぶんそろっている', () => {
    for (const k of ['who', 'how', 'why']) expect(of(k)).toHaveLength(4);
    for (const c of CLUES) for (const p of PEOPLE) expect(c.react[p.id]).toBeTruthy();
    expect(new Set(PEOPLE.map((p) => p.kind)).size).toBe(3);
  });

  it('9ターンぜんぶ正しく連れていくと真エンド', () => {
    const g = newGame();
    for (let i = 0; i < 3; i++) for (const p of PEOPLE) guide(g, p.id, of(p.kind)[i]);
    expect(g.turn).toBe(TURNS);
    expect(g.over).toBe(true);
    expect(ending(g)).toBe('true');
  });

  it('1人だけそろったら、その人のエンド。先にそろった人が真の探偵', () => {
    const g = newGame();
    for (let i = 0; i < 3; i++) guide(g, 'kiryu', of('how')[i]);
    for (let i = 0; i < 3; i++) guide(g, 'kamishiro', of('who')[i]);
    while (!g.over) talk(g, CLUES.find((c) => !g.used[c.id])!.id);
    expect(ending(g)).toBe('kiryu');
  });

  it(`得意じゃない手がかりで${DRIFT_OUT}回ズレると脱落する`, () => {
    const g = newGame();
    guide(g, 'tsukishiro', of('how')[0]);
    expect(g.people.tsukishiro.lost).toBe(false);
    guide(g, 'tsukishiro', of('who')[0]);
    expect(g.people.tsukishiro.lost).toBe(true);
    expect(() => guide(g, 'tsukishiro', of('why')[0])).toThrow();
  });

  it('話題にした手がかりは、もう証拠に使えない', () => {
    const g = newGame();
    const r = talk(g, 'footage');
    expect(r).toHaveLength(3);
    expect(() => guide(g, 'tsukishiro', 'footage')).toThrow();
  });

  it('誰もそろわなければバッド', () => {
    const g = newGame();
    while (!g.over) talk(g, CLUES.find((c) => !g.used[c.id])!.id);
    expect(ending(g)).toBe('bad');
  });
});

describe('台本', () => {
  const read = (f: string) => parseScript(fs.readFileSync(`story/${f}`, 'utf8'));
  it('夜の場面が9時間ぶん、エンディングが5つある', () => {
    expect(read('night.txt').chapters).toHaveLength(TURNS);
    expect(read('endings.txt').chapters).toHaveLength(5);
    expect(read('ep1.txt').prologue.length).toBeGreaterThan(10);
  });
  it('口ぐせのセリフを入れていない', () => {
    const all = ['ep1.txt', 'night.txt', 'endings.txt'].map((f) => fs.readFileSync(`story/${f}`, 'utf8')).join('\n')
      + JSON.stringify(CLUES);
    for (const ng of ['裏ありますね', 'オーラが', 'やってみましょう', '仕様']) expect(all).not.toContain(ng);
  });
});
