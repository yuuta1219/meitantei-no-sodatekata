// X にポストするボタン（src/ui/Share.tsx）: 文・ハッシュタグ・URL（12/25 本人「#名探偵の育て方 がつくように。ED の場合は〇〇エンディングを見ました！」）
import { describe, expect, it } from 'vitest';
import { ENDING_SHARE, SHARE_TAG, SHARE_TEXT, SHARE_URL, endingShareText, postUrl, type ShareEnding } from '../src/ui/Share';

const ALL: ShareEnding[] = ['true', 'kiryu', 'kamishiro', 'tsukishiro', 'bad', 'mad', 'nothing'];
const textOf = (url: string) => new URL(url).searchParams.get('text') ?? '';

describe('X にポスト', () => {
  it('エンディング7つ全部に、呼び名がある', () => {
    expect(Object.keys(ENDING_SHARE).sort()).toEqual([...ALL].sort());
  });

  it('エンディングのあとは「〇〇エンディングを見ました！」', () => {
    for (const e of ALL) expect(endingShareText(e)).toMatch(/エンディング.*を見ました！$/);
    expect(endingShareText('true')).toBe('TRUEエンディング「三人の答え」を見ました！');
  });

  it('ポストの文は、文・ハッシュタグ・LP の URL の3行', () => {
    expect(SHARE_TAG).toBe('名探偵の育て方');
    const url = postUrl(endingShareText('kiryu'));
    expect(url.startsWith('https://x.com/intent/post?')).toBe(true);
    expect(textOf(url)).toBe(`「霧生の答え」エンディングを見ました！\n#名探偵の育て方\n${SHARE_URL}`);
    expect(textOf(postUrl(SHARE_TEXT)).split('\n')).toEqual([SHARE_TEXT, '#名探偵の育て方', 'https://meitantei-no-sodatekata.com/']);
  });
});
