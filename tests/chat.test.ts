import { describe, expect, it } from 'vitest';
import { CHAT_POOL, SC_POOL, chatMaker } from '../src/debate/chat';

describe('討論のコメント', () => {
  it('元の文は、どのグループにも重なりがない', () => {
    const all = Object.values(CHAT_POOL).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBeGreaterThan(420);
  });
  it('同じ文は2回流れない（3000件流しても、全部ちがう）', () => {
    const m = chatMaker();
    const groups = ['kuroda', 'fan', 'unsure', 'evidence', 'himuro', 'misc'] as const;
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const t = m.text(groups[i % groups.length]);
      expect(seen.has(t)).toBe(false);
      seen.add(t);
    }
  });
  it('スパチャは、金額と色の段とひとことがある。ひとことも2回は出ない', () => {
    const m = chatMaker();
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const sc = m.superchat('fan');
      expect(sc.yen).toBeGreaterThan(0);
      expect(sc.tier).toMatch(/^t[1-7]$/);
      expect(seen.has(sc.text)).toBe(false);
      seen.add(sc.text);
    }
    expect(SC_POOL.fan.length).toBeGreaterThan(5);
  });
});
