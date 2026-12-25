/** 探索パート（src/game/explore.ts）の決まりと、台本（story/explore.txt）がそろっているかを確かめる */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEBATES } from '../src/debate/rounds';
import { ENDING_NEEDS, EXPLORE_HELP, EXPLORE_NAME, ITEM_NAME, MOVES, SPOTS, canGo, finished, floorsOf, goneFrom, lackFor, missNo, missingEnding, newExplore, shown, spotsOf, visit, type ExploreId } from '../src/game/explore';
import { parseScript } from '../scripts/lib/story.mts';

const SC = parseScript(readFileSync(new URL('../story/explore.txt', import.meta.url), 'utf8'));
const chapter = (t: string) => SC.chapters.find((c) => c.title === t);
const title = (x: ExploreId, place: string) => `${EXPLORE_NAME[x]} ${place}`;

describe('台本', () => {
  it('どの場所にも話があり、ついてくる人のいる場所は、最後に3択と「気づいた」「だめ1」「だめ2」がある', () => {
    for (const sp of SPOTS) {
      // まだ行けない場所（ミナトさがしの地下）・見るだけの場所（自由行動の食堂の前のやにかわ）は、話がない
      if (sp.sealed || sp.watch) continue;
      const c = chapter(title(sp.x, sp.place));
      expect(c, sp.id).toBeTruthy();
      // 当てると探索がおわる場所（ミナトさがしの厨房）: 3択と、はずれの「だめ1」「だめ2」（当たりは、そのまま紙芝居へ）
      // （1章の離れは、話すだけの場所と同じ。選ぶと、その紙芝居のあと、探索がおわる）
      if (sp.ends && !sp.talk) {
        expect(c!.before.at(-1)!.choices).toHaveLength(3);
        for (const k of ['だめ1', 'だめ2']) expect(chapter(`${title(sp.x, sp.place)} ${k}`), `${sp.id} ${k}`).toBeTruthy();
        continue;
      }
      // ついてくる人のいる場所と、ひとりでも選ぶ場所（開幕の控室で、合鍵を取る）
      if (sp.with || sp.ok !== undefined) {
        expect(c!.before.at(-1)!.choices).toHaveLength(3);
        for (const k of ['気づいた', 'だめ1', 'だめ2']) expect(chapter(`${title(sp.x, sp.place)} ${k}`), `${sp.id} ${k}`).toBeTruthy();
      } else expect(c!.before.some((p) => p.choices)).toBe(false);
    }
    expect(chapter('探索1 入り')).toBeTruthy();
    expect(chapter('探索2 入り')).toBeTruthy();
  });
  it('ついてくる人は、その場面で話す', () => {
    const NAME = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' } as const;
    for (const sp of SPOTS.filter((x) => x.with)) {
      const lines = chapter(title(sp.x, sp.place))!.before.flatMap((p) => p.lines);
      expect(lines.some((l) => l.who === NAME[sp.with!]), sp.id).toBe(true);
    }
  });
});

describe('決まり', () => {
  it('当たりを選ぶと、ついてきた探偵が持つ。はずれだと持てないが、もう一度行ける', () => {
    const sp = SPOTS.find((x) => x.id === 'x1-doors')!;
    let s = newExplore('x1');
    const bad = visit(s, sp, (sp.ok! + 1) % 3);
    expect(bad.ok).toBe(false);
    expect(bad.state.got.K4).toBeUndefined();
    expect(canGo(bad.state, sp)).toBe(true);
    s = visit(bad.state, sp, sp.ok).state;
    expect(s.got.K4).toBe('kiryu');
    expect(canGo(s, sp)).toBe(false);
    expect(s.used).toBe(2);
  });
  it('氷室ひとりの場所は、選択肢なしで氷室の手もとに入る', () => {
    const sp = SPOTS.find((x) => x.id === 'x1-kitchen')!;
    expect(visit(newExplore('x1'), sp).state.got.K1).toBe('himuro');
  });
  it('動ける回数がなくなると、終わり。全部手に入れても終わり', () => {
    let s = newExplore('x1');
    const sp = SPOTS.find((x) => x.id === 'x1-clip')!;
    for (let i = 0; i < MOVES.x1; i++) s = visit(s, sp, (sp.ok! + 1) % 3).state;
    expect(finished(s)).toBe(true);
    let t = newExplore('x2');
    for (const x of spotsOf('x2')) t = visit(t, x, x.ok).state;
    expect(finished(t)).toBe(true);
  });
  it('はずれの話は、書いた順に だめ1・だめ2', () => {
    const sp = SPOTS.find((x) => x.id === 'x2-word')!; // 当たりは2番目
    expect(missNo(sp, 0)).toBe(1);
    expect(missNo(sp, 2)).toBe(2);
  });
  it('討論の前に探偵へ渡すもの（held）は、全部、探索の当たりで、その探偵が持てる', () => {
    // 練習の討論（d0）・小さな討論（dn。夕食で霧生が見た、ふたの取っ手の毛）は、探索を使わない
    for (const d of Object.values(DEBATES).filter((x) => !x.practice && !x.mini)) {
      for (const [det, items] of Object.entries(d.held)) for (const i of items) expect(SPOTS.some((sp) => sp.item === i && sp.with === det), `${d.id} ${det} ${i}`).toBe(true);
      // 氷室の論点の答えは、氷室ひとりの場所で手に入る（討論1・2とも。最後の討論には、氷室の論点がない）
      const himuro = d.rounds.find((r) => r.mode === 'himuro');
      if (d.final) expect(himuro).toBeUndefined();
      else expect(SPOTS.some((sp) => sp.with === null && himuro!.answers.includes(sp.item))).toBe(true);
    }
    for (const [det, items] of Object.entries(ENDING_NEEDS)) for (const i of items) expect(SPOTS.some((sp) => sp.item === i && sp.with === det)).toBe(true);
    for (const sp of SPOTS) if (!sp.talk && !sp.sealed && !sp.watch) expect(ITEM_NAME[sp.item], sp.id).toBeTruthy();
  });
  it('手に入らなかったものは、討論で「持っていない」。エンディングの手がかりがない探偵は、真の探偵になれない', () => {
    let s1 = newExplore('x1');
    const clip = SPOTS.find((x) => x.id === 'x1-clip')!;
    s1 = visit(s1, clip, clip.ok).state;
    expect(lackFor(DEBATES.d1.held, s1)).toEqual(['K4']);
    let s2 = newExplore('x2');
    for (const x of spotsOf('x2').filter((x) => x.item !== 'shoes')) s2 = visit(s2, x, x.ok).state;
    expect(lackFor(DEBATES.d2.held, s1, s2)).toEqual([]);
    expect(missingEnding(s1, s2)).toEqual(['kamishiro']);
  });
});

describe('自由行動（1章）・ミナトさがし（2章）', () => {
  const run = (x: ExploreId, ids: string[], choice?: number) => {
    let s = newExplore(x);
    for (const id of ids) s = visit(s, SPOTS.find((p) => p.id === id)!, choice).state;
    return s;
  };
  it('回数の制限はなく、どの探索にも、入ったときの遊び方がある', () => {
    expect(MOVES.free).toBe(Infinity);
    expect(MOVES.search).toBe(Infinity);
    for (const x of Object.keys(MOVES) as ExploreId[]) expect(EXPLORE_HELP[x].rules.length).toBeGreaterThan(0);
  });
  it('自由行動: 話すだけ（選択肢なし）。地下は出さない。全員と話すと厨房が出て、夕食の支度をしたら、おわり', () => {
    const spots = spotsOf('free').filter((p) => !p.watch);
    expect(spots.every((p) => p.talk && !p.with)).toBe(true);
    for (const p of spots) expect(chapter(title('free', p.place))!.before.some((pg) => pg.choices)).toBe(false);
    const people = spots.filter((p) => !p.hidden);
    const kitchen = SPOTS.find((p) => p.id === 'free-kitchen')!;
    const dining = SPOTS.find((p) => p.id === 'free-dining')!;
    const terrace = SPOTS.find((p) => p.id === 'free-terrace')!;
    let s = newExplore('free');
    expect(floorsOf(s)).not.toContain('b1');
    for (const p of people.slice(0, -1)) s = visit(s, p).state;
    expect(shown(s, kitchen)).toBe(false);
    s = visit(s, people.at(-1)!).state;
    // 12/25 本人「全部回った後に料理作る」: 全員と話すと、厨房が出る。まだ、おわりではない
    expect(shown(s, kitchen)).toBe(true);
    expect(finished(s)).toBe(false);
    expect(shown(s, dining)).toBe(false);
    s = visit(s, kitchen).state;
    // 夕食の支度のあと、食堂の前に、やにかわが立つ（見るだけ。押せない）。テラスのやにかわは、いなくなる
    expect(shown(s, dining)).toBe(true);
    expect(canGo(s, dining)).toBe(false);
    expect(goneFrom(s, terrace)).toBe(true);
    expect(finished(s)).toBe(true);
    // 同じ人と、2回は話さない
    expect(canGo(s, people[0])).toBe(false);
  });
  it('自由行動の場所で、あとで使う事実が全部出る（2階の廊下のカメラ・中庭の砂を毎朝ならす・離れへは中庭からだけ・屋根の管・合鍵は1本・テラスで吸う）', () => {
    const text = spotsOf('free')
      .filter((p) => !p.watch)
      .flatMap((p) => chapter(title('free', p.place))!.before.flatMap((pg) => pg.lines))
      .map((l) => l.text)
      .join('\n');
    for (const w of ['廊下と、部屋の前には', '毎朝、ならしています', '離れへ行く道は、この中庭だけです', '細い管', '合鍵は、私の控室に1本だけ', 'テラス', '2階へ上がる道は、この階段だけです']) expect(text).toContain(w);
  });
  it('ミナトさがし: やにかわと話すまで、厨房と地下は地図に出ない。話すと出る。地下はまだ行けない', () => {
    const kitchen = SPOTS.find((p) => p.id === 'search-kitchen')!;
    const b1 = SPOTS.find((p) => p.id === 'search-b1')!;
    let s = run('search', ['search-studio', 'search-hall2', 'search-living']);
    expect(shown(s, kitchen)).toBe(false);
    expect(floorsOf(s)).not.toContain('b1');
    s = run('search', ['search-map']);
    expect(shown(s, kitchen)).toBe(true);
    expect(floorsOf(s)).toContain('b1');
    expect(canGo(s, b1)).toBe(false);
    expect(canGo(s, kitchen)).toBe(true);
  });
  it('ミナトさがし: 厨房の3択は、はずれても選びなおせる。当たりで、おわり（そのまま紙芝居へ）', () => {
    const kitchen = SPOTS.find((p) => p.id === 'search-kitchen')!;
    let s = run('search', ['search-map']);
    const bad = visit(s, kitchen, (kitchen.ok! + 1) % 3);
    expect(bad.ok).toBe(false);
    expect(finished(bad.state)).toBe(false);
    expect(canGo(bad.state, kitchen)).toBe(true);
    s = visit(bad.state, kitchen, kitchen.ok).state;
    expect(finished(s)).toBe(true);
    // 当たりの選択肢は「すみの床に、四角いふた」（このあと 1章 ページ30「厨房のすみの床に、四角いふたがあった」）
    expect(chapter(title('search', '厨房'))!.before.at(-1)!.choices![kitchen.ok!]).toContain('四角いふた');
  });
});
