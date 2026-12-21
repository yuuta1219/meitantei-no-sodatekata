import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sfxFor } from '../src/story/script';
import { DEBATES } from '../src/debate/rounds';

const has = (name: string) => existsSync(`public/sfx/${name}.mp3`);

describe('効果音', () => {
  it('台本の【効果音】の行は、どれも鳴らす音が決まっていて、その mp3 がある', () => {
    const lines = readdirSync('story')
      .filter((f) => f.endsWith('.txt'))
      .flatMap((f) => readFileSync(`story/${f}`, 'utf8').split('\n'))
      .filter((l) => l.startsWith('【効果音】'))
      .map((l) => l.slice(5).trim());
    expect(lines.length).toBeGreaterThan(5);
    for (const t of lines) {
      const k = sfxFor(t);
      expect(k, t).toBeDefined();
      expect(has(k!), `${t} → ${k}`).toBe(true);
    }
  });

  it('言葉ごとに、合う音を選ぶ（ドン。ドン。は2回、カチャは鍵、カチはボタン）', () => {
    expect(sfxFor('ドン。')).toBe('bang');
    expect(sfxFor('ドン。ドン。')).toBe('bang2');
    expect(sfxFor('カチャ。')).toBe('key');
    expect(sfxFor('カチ。')).toBe('switch');
    expect(sfxFor('ガチャン。')).toBe('door');
    expect(sfxFor('どさ。')).toBe('drop');
  });

  it('討論のセリフにつけた音と、討論・探索・タイトル回収で鳴らす音の mp3 がある', () => {
    const named = Object.values(DEBATES)
      .flatMap((d) => JSON.stringify(d).match(/"sfx":"[a-z0-9-]+"/g) ?? [])
      .map((s) => s.slice(7, -1));
    for (const n of new Set([...named, 'crack', 'cutin', 'good', 'bind', 'unbind', 'miss', 'stamp', 'title', 'alarm', 'impact'])) expect(has(n), n).toBe(true);
  });
});
