import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_CG } from '../src/story/gallery';

describe('記録の CG', () => {
  it('出てくる一枚絵が全部あって、絵のファイルもあり、同じ絵は1回だけ', () => {
    expect(ALL_CG.length).toBeGreaterThan(30);
    expect(new Set(ALL_CG.map((c) => c.key)).size).toBe(ALL_CG.length);
    for (const c of ALL_CG) expect(existsSync(`public/story/${c.key}.jpg`), c.key).toBe(true);
  });
  it('どの CG にも、出た場所と、そのときの文がある', () => {
    for (const c of ALL_CG) {
      expect(c.where, c.key).not.toBe('');
      expect(c.lines.length, c.key).toBeGreaterThan(0);
    }
    expect(ALL_CG[0].where).toBe('プロローグ');
  });
});
