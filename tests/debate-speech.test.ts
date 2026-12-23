import { describe, expect, it } from 'vitest';
import { D3_ROUNDS } from '../src/debate/debate3';
import { splitLong } from '../src/debate/speech';
import { voiceKey } from '../src/story/voiceKey';
import voices from '../src/story/voices.json';

// 真エンドの氷室の独白: 長い文は、画面に出すときだけ2回に分ける（12/23 本人）
const speech = D3_ROUNDS.find((r) => r.mode === 'speech')!;
const loop = speech.loop;

describe('独白の長い文を2回に分ける', () => {
  it('30文字以上で「。」があれば、まん中に近い「。」で分ける。分けても、つなげればもとの文', () => {
    expect(splitLong('今夜も、同じでしたね。黒田さんには『逮捕しろ』。私には『金か』。それで、もう『ひなのちゃん』ですか')).toEqual([
      '今夜も、同じでしたね。黒田さんには『逮捕しろ』。',
      '私には『金か』。それで、もう『ひなのちゃん』ですか',
    ]);
    expect(splitLong('すみません。うれしくて')).toBeNull();
    for (const l of loop) {
      const p = splitLong(l.text);
      if (p) expect(p.join('')).toBe(l.text);
    }
  });

  it('独白の長い文（30文字以上）は、全部2つに分かれる', () => {
    const long = loop.filter((l) => [...l.text].length >= 30);
    expect(long.length).toBeGreaterThan(4);
    for (const l of long) expect(splitLong(l.text), l.text).not.toBeNull();
  });

  it('分けても声は1つのまま（もとの文の声がある）', () => {
    const set = new Set(voices as string[]);
    for (const l of loop) if (splitLong(l.text)) expect(set.has(voiceKey(l.who, l.text)), l.text).toBe(true);
  });
});
