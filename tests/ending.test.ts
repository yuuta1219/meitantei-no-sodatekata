import { describe, expect, it } from 'vitest';
import { NEW_ENDINGS, TRUE_ED_AT } from '../src/story';

describe('真エンドの ED', () => {
  it('船の一枚絵のページ（32ページ目）のあと、最後の「TRUE END」（33ページ目）の前に流す', () => {
    expect(NEW_ENDINGS.true).toHaveLength(33);
    expect(TRUE_ED_AT).toBe(32);
    expect(NEW_ENDINGS.true[TRUE_ED_AT - 1].img).toBe('end/cg-true-end');
    const last = NEW_ENDINGS.true.slice(TRUE_ED_AT);
    expect(last).toHaveLength(1);
    expect(last[0].lines.map((l) => l.text).join('')).toContain('TRUE END');
  });
});
