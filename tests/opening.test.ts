/** プロローグ（開幕）と、なにもしないEND（12/22 本人「しょうもない END」） */
import { describe, expect, it } from 'vitest';
import { NOTHING_END, OPENING } from '../src/story';
import { STEPS } from '../src/ui/NothingConfirm';

describe('プロローグ（開幕）', () => {
  it('盾を取ったところで「殴る／なにもしない」（なにもしないは、真エンドを見た人だけ。App.tsx の showChoice）', () => {
    const p = OPENING.find((x) => x.choices?.length)!;
    expect(p.choices).toEqual(['殴る', 'なにもしない']);
    expect(p.lines.some((l) => l.text === 'ミナトさんは、まだ背中を向けている。')).toBe(true);
    // 殴るは、そのまま次のページ（ふり向きかけるミナト）
    expect(OPENING[OPENING.indexOf(p) + 1].img).toBe('op/cg-minato-turn');
  });
});

describe('なにもしないEND', () => {
  it('確認は4回（ボタンは「殴る」「なにもしない」）。3回目で全部開放の話、4回目には注意書き', () => {
    expect(STEPS).toHaveLength(4);
    expect(STEPS[2].text.join('')).toContain('全部開放');
    expect(STEPS[3].note).toContain('「なにもしない」を選んだ場合');
    expect(STEPS.flatMap((s) => [...s.text, s.note ?? '']).join('')).not.toMatch(/「はい」|「いいえ」/);
  });
  it('ドッキリが成功した世界。ミナトが引退を言って、配信のあと氷室が言って泣く。1億円は氷室に。最後は「なにもしないEND」の札', () => {
    const lines = NOTHING_END.flatMap((p) => p.lines.map((l) => l.text));
    expect(lines).toContain('と、いうわけで、責任とって、ぼくは引退します！');
    expect(lines).toContain('わたしは、声をあげて、泣いた。');
    expect(lines).toContain('……殺せばよかった');
    expect(lines).toContain('氷室さん。そんなこと、言っちゃだめです');
    expect(lines).toContain('だから、悪いこと、しなくてよかったんですよ');
    expect(lines).toContain('スマホにさわってないのは、氷室だけ。ってことで、1億円は、氷室に！');
    // ひなのが自分で頼んだことは、真エンドの資料でだけわかる。ここでは話さない（12/22 本人）
    expect(lines.join('')).not.toMatch(/頼まれ|悪役のほうが/);
    expect(NOTHING_END.at(-1)!.title).toBe(true);
    expect(NOTHING_END.at(-1)!.lines[0].text).toBe('なにもしないEND');
  });
});
