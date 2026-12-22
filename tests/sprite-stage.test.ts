/**
 * 紙芝居の立ち絵は、その場にいる人だけ出す（12/22 本人「階段のシーンでミナトまだおりてきてないのに、ミナトが表示されてる。そう言う系の多い」）。
 * - だれもしゃべっていないあいだに、次にしゃべる人を先に出さない
 * - 【登場】名前 = しゃべる前から出す、【退場】名前 = さげる、ページの「いない:名前」= 声だけ（電話・別の部屋・穴の下など）
 * - 【登場】【退場】は、文としても声としても出さない（声のファイルの名前が変わらない）
 * （討論の 3D の舞台のテストは tests/stage.test.ts）
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allPages, parseScript, type StoryPage } from '../scripts/lib/story.mts';
import { SPRITE_ID, spriteIdsOf, stageAt } from '../src/story/script';
import { NEW_ENDINGS, PROLOGUE } from '../src/story';

const ROOT = join(import.meta.dirname, '..');
const page = (...rows: string[]): StoryPage => parseScript(['# t「t」', '## プロローグ', ...rows].join('\n')).prologue[0];
const ids = (p: StoryPage, i: number) => stageAt(p, i).sprites.map((s) => `${s.id}${s.speaking ? '*' : ''}@${s.pos}`);
/** 一枚絵のページでも、絵が読みこめないときは背景と立ち絵になる。そのときの立ち絵 */
const fallbackIds = (p: StoryPage, i: number) => stageAt(p, i, p.img ? { [p.img]: true } : {}).sprites.map((s) => s.id);

describe('立ち絵: その場にいる人だけ出す', () => {
  it('だれもしゃべっていないあいだは、次にしゃべる人を先に出さない', () => {
    const p = page('--- ページ1（背景:bg/hall）', '階段の上から、だれかがおりてくる。', 'ミナト「みんなー！」', '地の文');
    expect(ids(p, 0)).toEqual([]);
    expect(ids(p, 1)).toEqual(['minato*@center']);
    // しゃべった人は、そのページのあいだ残る
    expect(ids(p, 2)).toEqual(['minato@center']);
  });

  it('【登場】の人は、しゃべる前から出る。【登場】の行は文としては出さない', () => {
    const p = page('--- ページ1（背景:bg/living）', '【登場】雨宮', '雨宮くんが、階段をおりてきた。', '雨宮「こんばんは」', '氷室「どうぞ」');
    expect(p.lines.map((l) => l.text)).toEqual(['雨宮くんが、階段をおりてきた。', 'こんばんは', 'どうぞ']);
    expect(p.lines[0].enter).toEqual(['雨宮']);
    expect(ids(p, 0)).toEqual(['kamishiro@center']);
    expect(ids(p, 1)).toEqual(['kamishiro*@center']);
    expect(ids(p, 2)).toEqual(['kamishiro@left', 'himuro*@right']);
  });

  it('【登場】は2人を「、」で区切れる。【登場】だけでは「さっきしゃべった人」にならない（3人目は、しゃべっていない人と入れかわる）', () => {
    const p = page('--- ページ1（背景:bg/living）', '【登場】霧生、月城', '2人が、ソファにすわった。', '月城「占って」', '【登場】黒田', '黒田さんが、入ってきた。');
    expect(ids(p, 0)).toEqual(['kiryu@left', 'tsukishiro@right']);
    // 月城がしゃべったあとに黒田が来ると、しゃべっていない霧生の席に入る
    expect(ids(p, 2)).toEqual(['kuroda@left', 'tsukishiro@right']);
  });

  it('【退場】の人はさがる。そのあとしゃべっても画面の外の声。もう一度【登場】で、もどる', () => {
    const p = page(
      '--- ページ1（背景:bg/living）',
      'ミナト「じゃ、準備してくる！」',
      '氷室「はい」',
      '【退場】ミナト',
      'ミナトさんは、廊下の奥へ走っていった。',
      'ミナト「（遠くから）氷室ー！」',
      '【登場】ミナト',
      'ミナトさんが、もどってきた。',
    );
    expect(ids(p, 1)).toEqual(['minato@left', 'himuro*@right']);
    expect(ids(p, 2)).toEqual(['himuro@center']);
    expect(ids(p, 3)).toEqual(['himuro@center']);
    expect(ids(p, 4)).toEqual(['minato@left', 'himuro@right']);
  });

  it('ページの「いない:」の人は、しゃべっても立ち絵を出さない（電話・別の部屋・穴の下）。先読みの絵にも入れない', () => {
    const p = page('--- ページ1（背景:bg/studio / いない:霧生,ミナト）', '霧生「脈があります」', '月城「よかった」', 'ミナト「（電話）もしもし」');
    expect(p.offstage).toEqual(['霧生', 'ミナト']);
    expect(ids(p, 0)).toEqual([]);
    expect(ids(p, 1)).toEqual(['tsukishiro*@center']);
    expect(ids(p, 2)).toEqual(['tsukishiro@center']);
    expect(stageAt(p, 0).spriteId).toBeUndefined();
    expect(spriteIdsOf(p)).toEqual(['tsukishiro']);
  });

  it('【登場】の人も、先に読みこむ絵に入る', () => {
    const p = page('--- ページ1（背景:bg/living）', '【登場】やにかわ', 'やにかわさんが、ソファにすわっていた。');
    expect(spriteIdsOf(p)).toEqual(['yanikawa']);
  });

  it('【登場】【退場】は、ページをまたがない（ページの最後に書いても、次のページには効かない）', () => {
    const [a, b] = parseScript(['# t', '## プロローグ', '--- ページ1（背景:bg/a）', '氷室「a」', '【登場】黒田', '--- ページ2（背景:bg/a）', '地の文'].join('\n')).prologue;
    expect(a.lines.map((l) => l.enter)).toEqual([undefined]);
    expect(b.lines[0].enter).toBeUndefined();
    expect(ids(b, 0)).toEqual([]);
  });

  it('配信のページは、ページの頭で次にしゃべるのが画面の中の人なら、先に配信の絵にする（立ち絵ではないので、前のまま）', () => {
    const p = page('--- ページ1（背景:bg/a / 配信:bg/stream / 色:live）', '画面のはしに、コメントが出た。', 'ミナト「ありがとう！」', '雨宮「すごい」');
    expect(stageAt(p, 0)).toMatchObject({ bg: 'bg/stream', sprites: [] });
    expect(stageAt(p, 1)).toMatchObject({ bg: 'bg/stream', sprites: [] });
    expect(stageAt(p, 2)).toMatchObject({ bg: 'bg/a', sprites: [{ id: 'kamishiro', pos: 'center', speaking: true }] });
  });
});

describe('台本: 階段の場面（ep1.txt プロローグ。玄関の階段から、ミナトがおりてくる）', () => {
  // ページを分けても（一枚絵を「かけおりてくる」から出すなど）通るように、行でさがす
  const rows = PROLOGUE.flatMap((p, pi) => p.lines.map((l, li) => ({ p, pi, li, l })));
  const from = rows.findIndex((r) => r.l.text.includes('館の玄関を入ると'));
  const down = rows.findIndex((r) => r.l.text.includes('ミナトさんがかけおりてくる'));
  const first = rows.findIndex((r, i) => i > from && r.l.who === 'ミナト');
  it('台本に、階段の場面がある', () => {
    expect(from).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(from);
    expect(first).toBeGreaterThan(down);
  });
  it('ミナトがしゃべるまでは、ミナトの立ち絵を出さない（一枚絵が読みこめないときも）', () => {
    for (const r of rows.slice(from, first)) expect(fallbackIds(r.p, r.li)).not.toContain('minato');
    expect(fallbackIds(rows[first].p, rows[first].li)).toEqual(['minato']);
  });
  it('「かけおりてくる」より前のページに分かれていたら、そのページの一枚絵にミナトを出さない', () => {
    const hall = rows[from].p;
    if (hall !== rows[down].p) expect(hall.img ?? '').not.toMatch(/minato/);
  });
  it('それより前のページ（桟橋）にも、ミナトは出ない', () => {
    for (const p of PROLOGUE.slice(0, rows[from].pi)) for (let i = 0; i < p.lines.length; i++) expect(fallbackIds(p, i)).not.toContain('minato');
  });
});

describe('台本: 穴の下の霧生は、声だけ', () => {
  it('霧生の答え・三人の答えで、穴の下から話す霧生の立ち絵は出さない', () => {
    for (const pages of [NEW_ENDINGS.kiryu, NEW_ENDINGS.true]) {
      const p = pages.find((x) => x.lines.some((l) => l.text.startsWith('中から、扉を開けます')))!;
      expect(p.offstage).toEqual(['霧生']);
      for (let i = 0; i < p.lines.length; i++) expect(fallbackIds(p, i)).not.toContain('kiryu');
    }
  });
});

describe('台本の全部のファイル: 【登場】【退場】「いない:」の書き方', () => {
  const files = readdirSync(join(ROOT, 'story')).filter((f) => f.endsWith('.txt'));
  const strip = (src: string) =>
    src
      .split(/\r?\n/)
      .filter((l) => !/^【(登場|退場)】/.test(l.trim()))
      .map((l) => (l.startsWith('---') ? l.replace(/\s*\/\s*いない:[^/）)]*/, '').replace(/[（(]いない:[^）)]*[)）]/, '') : l))
      .join('\n');
  const plain = (src: string) => allPages(parseScript(src)).map((p) => [p.img, p.bg, p.stream, p.tone, p.fx, p.choices, p.lines.map((l) => [l.who, l.text, l.sfx])]);

  it.each(files)('%s: 足しても、出る文・声（だれが・何を）と絵は変わらない', (f) => {
    const src = readFileSync(join(ROOT, 'story', f), 'utf8');
    expect(plain(src)).toEqual(plain(strip(src)));
    for (const p of allPages(parseScript(src))) for (const l of p.lines) expect(l.text).not.toMatch(/^【(登場|退場)】|いない:/);
  });

  it.each(files)('%s: 名前は立ち絵のある人だけ。【退場】は、そのページにいる人だけ。「いない:」の人を【登場】させない', (f) => {
    const problems: string[] = [];
    allPages(parseScript(readFileSync(join(ROOT, 'story', f), 'utf8'))).forEach((p, pi) => {
      const here = new Set<string>();
      for (const n of p.offstage ?? []) if (!SPRITE_ID[n]) problems.push(`p${pi + 1} いない:${n} は立ち絵のない名前`);
      for (const l of p.lines) {
        for (const n of l.exit ?? []) {
          if (!SPRITE_ID[n]) problems.push(`p${pi + 1} 【退場】${n} は立ち絵のない名前`);
          else if (!here.has(n)) problems.push(`p${pi + 1} 【退場】${n} は、そのページにまだいない（「${l.text}」）`);
          here.delete(n);
        }
        for (const n of l.enter ?? []) {
          if (!SPRITE_ID[n]) problems.push(`p${pi + 1} 【登場】${n} は立ち絵のない名前`);
          if (p.offstage?.includes(n)) problems.push(`p${pi + 1} 【登場】${n} は「いない:」の人`);
          here.add(n);
        }
        if (l.who && SPRITE_ID[l.who]) here.add(l.who);
      }
    });
    expect(problems).toEqual([]);
  });
});
