import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VOICE_CREDIT } from '../src/story/credit';

// もち子さん（VOICEVOX 66番）は、ゲームに使うには許可がいる。声もクレジットも入れない（12/26 本人の OK で消した）
describe('もち子さんの声とクレジットが入っていない', () => {
  it('クレジットに名前が無い（ゲームの設定と紹介ページ）。2つは同じ文', () => {
    const lp = fs.readFileSync('lp/index.html', 'utf8');
    expect(VOICE_CREDIT).not.toContain('もち子');
    expect(lp).not.toContain('もち子');
    expect(lp).toContain(VOICE_CREDIT);
  });
  it('作業用のファイルが public/ に無い（置いたものは、リンクがなくても全部本番に出る）', () => {
    expect(fs.existsSync('public/cast/voice')).toBe(false);
    expect(fs.readdirSync('public/voice').filter((f) => !f.endsWith('.mp3'))).toEqual([]);
  });
  it('ゲームの声に 66番で作ったものが無い', () => {
    const spoken: Record<string, string> = JSON.parse(fs.readFileSync('story/spoken.json', 'utf8'));
    expect(Object.entries(spoken).filter(([, how]) => how.startsWith('[66,'))).toEqual([]);
  });
});
