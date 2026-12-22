import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX_WORDS, parseScript, sfxFor } from '../src/story/script';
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

  it('台本の【音】の行（文は出さずに鳴らす）は、どれも鳴らす音が決まっていて、その mp3 がある（12/22 本人「効果音が必要そうな場面は全部」）', () => {
    const lines = readdirSync('story')
      .filter((f) => f.endsWith('.txt'))
      .flatMap((f) => readFileSync(`story/${f}`, 'utf8').split('\n').map((l) => [f, l.trim()] as const))
      .filter(([, l]) => l.startsWith('【音】'));
    expect(lines.length).toBeGreaterThan(40);
    for (const [f, l] of lines) {
      const k = sfxFor(l.slice(3).trim());
      expect(k, `${f}: ${l}`).toBeDefined();
      expect(has(k!), `${f}: ${l} → ${k}`).toBe(true);
    }
  });

  it('【音】の言葉の表（SFX_WORDS）の音は、全部 mp3 がある。言葉は「。」があってもなくてもよい', () => {
    for (const [w, k] of Object.entries(SFX_WORDS)) expect(has(k), `${w} → ${k}`).toBe(true);
    expect(sfxFor('汽笛')).toBe('boat');
    expect(sfxFor('汽笛。')).toBe('boat');
    expect(sfxFor('ドアを開ける')).toBe('door-open');
    expect(sfxFor('ドアを閉める')).toBe('door');
    // 「雨宮」のような名前に、まちがって当たらない
    expect(sfxFor('雨宮')).toBeUndefined();
    expect(sfxFor('toString')).toBeUndefined();
  });

  it('【音】の行は、次の行の音になり、文としては出ない（声も、次の行の文のまま）', () => {
    const sc = parseScript('# t「s」\n## プロローグ\n--- ページ1\n【音】汽笛\n船が来た。\n黒田「おい」\n');
    const ls = sc.prologue[0].lines;
    expect(ls.map((l) => l.text)).toEqual(['船が来た。', 'おい']);
    expect(ls[0].sfx).toBe('汽笛');
    expect(ls[1].sfx).toBeUndefined();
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
