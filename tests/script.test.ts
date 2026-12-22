/**
 * 台本（story/ep1.txt）がゲームで出せる形になっているかを確かめる。
 * midplot から書き出しなおしたときに、絵の名前や話す人の名前のまちがいを見つけるため。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allPages, parseScript } from '../scripts/lib/story.mts';
import { stageAt } from '../src/story/script';

const ROOT = join(import.meta.dirname, '..');
const sc = parseScript(readFileSync(join(ROOT, 'story/ep1.txt'), 'utf8'));
/** 声や立ち絵のある人と、名前つきで出てよいもの（'' は効果音） */
const KNOWN = new Set(['ナレーション', '氷室', 'やにかわ', 'ミナト', '黒田', '月城', '雨宮', '霧生', 'ひなの', 'コメント', '']);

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

describe('選択肢（【選択】の行）', () => {
  it('地の文としては出さずに、ページの choices に入る', () => {
    const [pg] = parseScript(['# t「t」', '## プロローグ', '--- ページ1（背景:bg/a）', '地の文', '【選択】自供する', '【選択】なにもしない'].join('\n')).prologue;
    expect(pg.lines.map((l) => l.text)).toEqual(['地の文']);
    expect(pg.choices).toEqual(['自供する', 'なにもしない']);
  });
  it('2章の「選択」の最後のページに、もう、自分で言ってしまう／探偵を信じて解いてもらう がある（12/23 本人が文を変えた。前は 自供する／なにもしない）', () => {
    const ch = sc.chapters.find((c) => c.title === '2章 選択')!;
    expect(ch.before[ch.before.length - 1].choices).toEqual(['もう、自分で言ってしまう', '探偵を信じて解いてもらう']);
    for (const p of allPages(sc)) for (const l of p.lines) expect(l.text.startsWith('【選択】')).toBe(false);
  });
});

describe('どの行でどの絵を出すか（紙芝居と確認ページ /check/ が同じ決め方をする）', () => {
  const [live, cg] = parseScript(
    ['# t「t」', '## プロローグ', '--- ページ1（背景:bg/a / 配信:bg/stream / 色:live）', '【中央】21:00', '氷室「a」', 'ミナト「b」', '地の文', '--- ページ2（背景:bg/a / 絵:c1/x）', '氷室「c」'].join('\n'),
  ).prologue;
  it('背景だけのページは、話している人の立ち絵を重ねる。【中央】の行は立ち絵なし', () => {
    expect(stageAt(live, 0)).toEqual({ img: undefined, bg: 'bg/a', spriteId: undefined, sprites: [] });
    expect(stageAt(live, 1)).toEqual({ img: undefined, bg: 'bg/a', spriteId: 'himuro', sprites: [{ id: 'himuro', pos: 'center', speaking: true }] });
  });
  it('配信のあるページで、画面の中の人（ミナト）の行は、配信の絵にして立ち絵を出さない', () => {
    expect(stageAt(live, 2)).toEqual({ img: undefined, bg: 'bg/stream', spriteId: undefined, sprites: [] });
    // 次の地の文も、最後に話したのがミナトなので、配信の絵のまま
    expect(stageAt(live, 3)).toEqual({ img: undefined, bg: 'bg/stream', spriteId: undefined, sprites: [] });
  });
  it('会話のときは、立ち絵を2人まで出す。3人目が話すと、さっき話した人を残して入れかわる', () => {
    const [talk] = parseScript(['# t「t」', '## プロローグ', '--- ページ1（背景:bg/a）', '氷室「a」', '黒田「b」', '地の文', '月城「c」', '黒田「d」'].join('\n')).prologue;
    expect(stageAt(talk, 0).sprites).toEqual([{ id: 'himuro', pos: 'center', speaking: true }]);
    expect(stageAt(talk, 1).sprites).toEqual([{ id: 'himuro', pos: 'left', speaking: false }, { id: 'kuroda', pos: 'right', speaking: true }]);
    // 地の文のあいだは、2人とも出したまま（だれも話していない）
    expect(stageAt(talk, 2).sprites).toEqual([{ id: 'himuro', pos: 'left', speaking: false }, { id: 'kuroda', pos: 'right', speaking: false }]);
    // 月城が話すと、さっき話した黒田は右に残り、氷室の席（左）に月城が入る
    expect(stageAt(talk, 3).sprites).toEqual([{ id: 'tsukishiro', pos: 'left', speaking: true }, { id: 'kuroda', pos: 'right', speaking: false }]);
    expect(stageAt(talk, 4).sprites).toEqual([{ id: 'tsukishiro', pos: 'left', speaking: false }, { id: 'kuroda', pos: 'right', speaking: true }]);
  });
  it('一枚絵があるページは、一枚絵だけ。読みこめなかったら、背景と立ち絵にもどす', () => {
    expect(stageAt(cg, 0)).toEqual({ img: 'c1/x', bg: undefined, spriteId: undefined, sprites: [] });
    expect(stageAt(cg, 0, { 'c1/x': true })).toEqual({ img: undefined, bg: 'bg/a', spriteId: 'himuro', sprites: [{ id: 'himuro', pos: 'center', speaking: true }] });
  });
  it('【音】の行は、文としては出さずに、次の行で音を鳴らす', () => {
    const p = parseScript('# t\n## プロローグ\n--- ページ1\nミナト「全部！」\n【音】ガチャン。\n金庫が閉まった。\n').prologue;
    expect(p[0].lines).toEqual([{ who: 'ミナト', text: '全部！' }, { who: 'ナレーション', text: '金庫が閉まった。', sfx: 'ガチャン。' }]);
  });
  it('ページに「立ち絵:」があれば、そのページだけ、その人の立ち絵を別の絵にする（表情ちがい）', () => {
    const p = parseScript('# t\n## プロローグ\n--- ページ1（背景:bg/a / 立ち絵:氷室=himuro-laugh）\nわたしは、笑っていた。\n氷室「やっと」\n雨宮「氷室さん？」\n--- ページ2（背景:bg/a）\n氷室「はい」\n').prologue;
    expect(p[0].sprites).toEqual({ 氷室: 'himuro-laugh' });
    // しゃべる前の地の文のあいだは、まだ出さない（12/22 本人。出したいときは【登場】）。しゃべったら、そのページの絵で出る
    expect(stageAt(p[0], 0).sprites).toEqual([]);
    expect(stageAt(p[0], 1).sprites).toEqual([{ id: 'himuro-laugh', pos: 'center', speaking: true }]);
    expect(stageAt(p[0], 2).sprites).toEqual([{ id: 'himuro-laugh', pos: 'left', speaking: false }, { id: 'kamishiro', pos: 'right', speaking: true }]);
    // 次のページは、ふつうの立ち絵にもどる
    expect(stageAt(p[1], 0).sprites).toEqual([{ id: 'himuro', pos: 'center', speaking: true }]);
  });
});
