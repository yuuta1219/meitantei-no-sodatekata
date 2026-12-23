import { describe, expect, it } from 'vitest';
import { CHAPTER1, PROLOGUE_NIGHT } from '../src/story/index';
import { STREAM_CHAT, chatFor, scTier } from '../src/story/streamChat';

// ミナトの配信のコメント欄（12/23 本人「赤スパとか読まれる形のコメントが表示された方がいい」）
const pages = [...PROLOGUE_NIGHT, ...CHAPTER1];
const streamPages = PROLOGUE_NIGHT.filter((p) => p.stream && p.tone === 'live');

describe('配信のコメント欄', () => {
  it('どの合図も、台本のどこかのページにある', () => {
    for (const e of STREAM_CHAT) expect(pages.some((p) => p.lines.some((l) => l.text.includes(e.at))), e.at).toBe(true);
  });

  it('ミナトが読んだコメント（『』の中）は、そのページのコメント欄にあって、はじめての人（user-）のもの', () => {
    let read = 0;
    for (const p of streamPages)
      for (const l of p.lines) {
        if (l.who !== 'ミナト') continue;
        for (const m of l.text.matchAll(/『(.+?)』/g)) {
          const c = chatFor(p)?.find((x) => x.text === m[1]);
          expect(c, m[1]).toBeTruthy();
          expect(c!.user.startsWith('user-'), m[1]).toBe(true);
          read++;
        }
      }
    expect(read).toBe(6);
  });

  it('いつもの人の赤スパは、1つも読まれない（ミナトのセリフに出てこない）', () => {
    const said = streamPages.flatMap((p) => p.lines.filter((l) => l.who === 'ミナト').map((l) => l.text)).join('\n');
    const regular = STREAM_CHAT.flatMap((e) => e.items ?? []).filter((c) => c.yen && !c.user.startsWith('user-'));
    expect(regular.length).toBeGreaterThan(3);
    for (const c of regular) {
      expect(scTier(c.yen!)).toBe('t7');
      expect(said.includes(c.text)).toBe(false);
    }
  });

  it('赤い枠・青い枠と書いたページのスパチャの色が、台本と合う', () => {
    for (const p of streamPages) {
      const narr = p.lines.map((l) => l.text).join('');
      const color = narr.includes('赤い枠') ? 't7' : narr.includes('青い枠') ? 't1' : null;
      if (!color) continue;
      const last = chatFor(p)!.at(-1)!;
      expect(last.yen, narr).toBeTruthy();
      expect(scTier(last.yen!)).toBe(color);
    }
  });

  it('録画を止めたページは、青スパを読んでいるときのコメント欄', () => {
    const p = CHAPTER1.find((x) => x.lines.some((l) => l.text.includes('青い枠のコメントを読んでいるところだった')))!;
    expect(chatFor(p)!.at(-1)!.text).toBe('島の夜はさむいですか');
  });
});
