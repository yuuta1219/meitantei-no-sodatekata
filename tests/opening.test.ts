/** プロローグ（開幕）と、なにもしないEND（12/22 本人「しょうもない END」） */
import { describe, expect, it } from 'vitest';
import { NOTHING_END, OPENING, PROLOGUE_EVENING, PROLOGUE_NIGHT, exploreScene } from '../src/story';
import { SPOTS, newExplore, shown, visit } from '../src/game/explore';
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

describe('1章の 20:30（12/23 本人「プロローグと途中で2回やる」「プロローグの方は探索とかなにもなし」）', () => {
  it('プロローグ（開幕）は、前のまま（探索なし。企画会議の回想と「殴る／なにもしない」がある）', () => {
    expect(OPENING.some((p) => p.img === 'op/cg-meeting')).toBe(true);
    expect(OPENING.some((p) => p.choices?.includes('殴る'))).toBe(true);
  });
  it('1章は、氷室がリビングを出たところで止まって、探索のあと、20:50 リビングにもどった から', () => {
    expect(PROLOGUE_EVENING.at(-1)!.lines.at(-1)!.text).toBe('わたしは、リビングを出た。');
    expect(PROLOGUE_NIGHT[0].lines.some((l) => l.text === 'わたしは、リビングにもどった。')).toBe(true);
  });
  it('探索: 控室で合鍵を取ると、離れが地図に出る。はずれは選びなおせる。離れは、選ぶと探索がおわる', () => {
    const room = SPOTS.find((s) => s.id === 'kill-room')!;
    const annex = SPOTS.find((s) => s.id === 'kill-annex')!;
    let st = newExplore('kill');
    expect(shown(st, annex)).toBe(false);
    st = visit(st, room, 0).state; // 窓の外を見る（はずれ）
    expect(shown(st, annex)).toBe(false);
    st = visit(st, room, room.ok).state; // 合鍵をポケットに
    expect(st.got.spare).toBe('himuro');
    expect(shown(st, annex)).toBe(true);
    expect(annex.ends).toBe(true);
  });
  it('離れの場面: 回想なし・選択肢なし。合鍵で開けて入る → 殴る → 合鍵で閉めて、砂をならしてもどる。セリフはプロローグと同じ文（声も同じ）', () => {
    const pages = exploreScene('1章 離れ');
    const texts = pages.flatMap((p) => p.lines.map((l) => l.text));
    const at = (t: string) => texts.indexOf(t);
    expect(pages.some((p) => p.img === 'op/cg-meeting' || p.tone === 'memory' || p.choices)).toBe(false);
    expect(at('離れのドアの鍵を、合鍵で開けた。')).toBeGreaterThan(-1);
    expect(at('ミナトさんは、声も出さずに、その場に倒れた。')).toBeGreaterThan(at('離れのドアの鍵を、合鍵で開けた。'));
    expect(texts.at(-1)).toBe('砂をならしながら、もどった。足あとは、1つも残さなかった。');
    const said = (ps: typeof pages) => ps.flatMap((p) => p.lines.filter((l) => l.who === '氷室' || l.who === 'ミナト').map((l) => `${l.who}「${l.text}」`));
    for (const l of said(pages)) expect(said(OPENING)).toContain(l);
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
