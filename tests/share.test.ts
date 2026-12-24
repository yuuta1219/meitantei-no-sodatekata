// X にポストするボタン（src/ui/Share.tsx）: 文・ハッシュタグ・URL（12/25 本人「ED の場合は〇〇エンディングを見ました！」。タグは、クリスマス企画の #名探偵の育てかた にそろえた）
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_END, ENDING_SHARE, SHARE_TAG, SHARE_TEXT, SHARE_URL, campaignOn, endingShareText, postUrl, type ShareEnding } from '../src/ui/Share';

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
    expect(SHARE_TAG).toBe('名探偵の育てかた');
    const url = postUrl(endingShareText('kiryu'));
    expect(url.startsWith('https://x.com/intent/post?')).toBe(true);
    expect(textOf(url)).toBe(`「霧生の答え」エンディングを見ました！\n#名探偵の育てかた\n${SHARE_URL}`);
    expect(textOf(postUrl(SHARE_TEXT)).split('\n')).toEqual([SHARE_TEXT, '#名探偵の育てかた', 'https://meitantei-no-sodatekata.com/']);
  });

  it('クリスマス企画の札は、1/3 23:59（日本時間）まで出して、過ぎたら出さない', () => {
    expect(new Date(CAMPAIGN_END).toISOString()).toBe('2027-01-03T14:59:59.000Z');
    expect(campaignOn(Date.parse('2026-12-25T12:00:00+09:00'))).toBe(true);
    expect(campaignOn(Date.parse('2027-01-03T23:59:00+09:00'))).toBe(true);
    expect(campaignOn(Date.parse('2027-01-04T00:00:00+09:00'))).toBe(false);
  });
});
