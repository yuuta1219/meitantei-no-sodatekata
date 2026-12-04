/**
 * 台本（story/ep1.txt）がゲームで出せる形になっているかを確かめる。
 * midplot から書き出しなおしたときに、絵の名前や話す人の名前のまちがいを見つけるため。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allPages, parseScript } from '../scripts/lib/story.mts';

const ROOT = join(import.meta.dirname, '..');
const sc = parseScript(readFileSync(join(ROOT, 'story/ep1.txt'), 'utf8'));
/** 声や立ち絵のある人と、名前つきで出てよいもの（'' は効果音） */
const KNOWN = new Set(['ナレーション', '氷室', 'やにかわ', 'ミナト', '黒田', '月城', '雨宮', '霧生', 'コメント', '']);

describe('台本 ep1.txt', () => {
  it('プロローグと1章がある', () => {
    expect(sc.prologue.length).toBeGreaterThan(50);
    expect(sc.chapters[0]?.before.length).toBeGreaterThan(50);
    // 1章の最初は、黒い画面のタイトル
    expect(sc.chapters[0].before[0].title).toBe(true);
  });
  it('台本が使う絵は、全部 public/story にある', () => {
    const missing = new Set<string>();
    for (const p of allPages(sc)) for (const n of [p.img, p.bg, p.stream]) if (n && !existsSync(join(ROOT, 'public/story', `${n}.jpg`))) missing.add(n);
    expect([...missing]).toEqual([]);
  });
  it('演技の指示（story/acting.json）は、セリフだけ。地の文には感情をつけない', () => {
    const acting = JSON.parse(readFileSync(join(ROOT, 'story/acting.json'), 'utf8')) as Record<string, string>;
    const narration = Object.entries(acting).filter(([text, tagged]) => !tagged.includes(`「${text}」`) && !tagged.includes('「')).map(([text]) => text);
    expect(narration).toEqual([]);
  });
  it('知らない名前の人がしゃべっていない（地の文がセリフと読まれていない）', () => {
    const unknown = new Set<string>();
    for (const p of allPages(sc)) for (const l of p.lines) if (l.who !== undefined && !KNOWN.has(l.who)) unknown.add(l.who);
    expect([...unknown]).toEqual([]);
  });
});
