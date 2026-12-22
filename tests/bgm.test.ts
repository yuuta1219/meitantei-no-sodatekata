import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FALLBACK, HAVE, resolveBgm } from '../src/story/bgm';
import { BGM_PLAN, bgmAt, bgmByPage } from '../src/story/bgmCues';
import { CAFE, CHAPTER1_AFTER, CHAPTER1_BEFORE, COURT_AFTER_MID, NOTHING_END, OPENING, COURT_MIDPOINT, MAD_END, NEW_ENDINGS, PROLOGUE, TRUE_ED_AT, TRUE_RESUME_AT, exploreScene } from '../src/story';
import type { StoryPage } from '../src/story/script';

/** App.tsx で、その名前の BGM_PLAN をわたしている紙芝居 */
const SCENES: Record<string, StoryPage[]> = {
  opening: OPENING,
  nothing: NOTHING_END,
  prologue: PROLOGUE,
  chapter1: CHAPTER1_BEFORE,
  chapter1b: CHAPTER1_AFTER,
  cafe: CAFE,
  x1in: exploreScene('探索1 入り'),
  x2in: exploreScene('探索2 入り'),
  midpoint: COURT_MIDPOINT,
  madend: MAD_END,
  aftermid: COURT_AFTER_MID,
  'ending:kiryu': NEW_ENDINGS.kiryu,
  'ending:kamishiro': NEW_ENDINGS.kamishiro,
  'ending:tsukishiro': NEW_ENDINGS.tsukishiro,
  'ending:true': NEW_ENDINGS.true.slice(0, TRUE_ED_AT),
  // 真エンドの、最後の討論のあと（霧生「それはどうですかね」から ED まで）
  'ending:true2': NEW_ENDINGS.true.slice(TRUE_RESUME_AT, TRUE_ED_AT),
  trueend: NEW_ENDINGS.true.slice(TRUE_ED_AT),
  'ending:bad': NEW_ENDINGS.bad,
};

describe('BGM', () => {
  it('HAVE の曲は public/bgm にあり、public/bgm の曲は全部 HAVE に書いてある', () => {
    for (const n of HAVE) expect(existsSync(`public/bgm/${n}.mp3`), n).toBe(true);
    const files = readdirSync('public/bgm').filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, ''));
    expect(files.sort()).toEqual([...HAVE].sort());
  });

  it('まだ無い曲は、代わりの曲で鳴る（answer と true-confession は同じ曲）', () => {
    expect(resolveBgm('true-confession')).toBe('answer');
    expect(resolveBgm('live-stream')).toBe('night-calm');
    expect(resolveBgm('titledrop')).toBeNull();
    for (const k of Object.keys(FALLBACK)) if (FALLBACK[k]) expect(resolveBgm(k), k).not.toBeNull();
  });

  it('どの場面にも紙芝居があって、曲の名前は鳴らせるものか none', () => {
    for (const [name, plan] of Object.entries(BGM_PLAN)) {
      expect(SCENES[name]?.length, name).toBeGreaterThan(0);
      for (const t of [plan.start, ...(plan.cues ?? []).map((c) => c.bgm)]) if (t && t !== 'none') expect(resolveBgm(t), `${name}: ${t}`).not.toBeNull();
    }
  });

  it('切りかえの合図は全部、台本の中で、書いた順に見つかる', () => {
    for (const [name, plan] of Object.entries(BGM_PLAN)) {
      const pages = SCENES[name];
      const by = bgmByPage(plan, pages).filter(Boolean);
      expect(by, name).toEqual([plan.start, ...(plan.cues ?? []).map((c) => c.bgm)].filter(Boolean));
    }
  });

  it('プロローグ: 昼の島（桟橋）→ 館の中 → テラス → 夕食 → 夜 → 配信 → 事件 の順', () => {
    const by = bgmByPage(BGM_PLAN.prologue, PROLOGUE);
    const at = (t: string) => by.indexOf(t);
    expect(at('island-day')).toBe(0);
    // 島の曲は桟橋だけ。館に入ったら変える
    expect(PROLOGUE[at('mansion-day')].bg).toBe('bg/hall');
    expect(PROLOGUE.slice(0, at('mansion-day')).every((p) => !p.bg || p.bg.startsWith('bg/pier'))).toBe(true);
    expect(PROLOGUE[at('dusk-terrace')].bg).toBe('bg/terrace');
    expect(PROLOGUE[at('incident')].img).toBe('ep1/cg-masked');
    // 事件のあとのページ（まだ配信の色）でも、配信の曲にもどらない
    expect(bgmAt(BGM_PLAN.prologue, PROLOGUE, PROLOGUE.length - 1)).toBe('incident');
  });

  it('真エンド: 氷室が笑いだすページから笑いの曲、ミナトの脈をとるページから answer にもどる', () => {
    const pages = NEW_ENDINGS.true.slice(0, TRUE_ED_AT);
    const by = bgmByPage(BGM_PLAN['ending:true'], pages);
    const laugh = by.indexOf('himuro-laugh');
    expect(pages[laugh].lines.some((l) => l.text === 'わたしは、笑っていた。')).toBe(true);
    const back = by.indexOf('true-confession');
    expect(pages[back].img).toBe('end/cg-pulse');
    // 「わたしは、まだ、笑っていた」のページまでは、笑いの曲のまま
    const still = pages.findIndex((p) => p.lines.some((l) => l.text === 'わたしは、まだ、笑っていた。'));
    expect(still).toBeGreaterThan(laugh);
    expect(still).toBeLessThan(back);
    expect(resolveBgm('himuro-laugh')).toBe('himuro-laugh');
  });

  it('ED の確認用に、真エンドの途中（朝 7:00 の桟橋）から始めても、桟橋の曲になる', () => {
    const pages = NEW_ENDINGS.true.slice(TRUE_ED_AT - 3, TRUE_ED_AT);
    expect(bgmAt(BGM_PLAN['ending:true'], pages, 0)).toBe('dawn');
    expect(bgmAt(BGM_PLAN['ending:true2'], pages, 0)).toBe('dawn');
  });

  it('真エンドの最後の討論のあと（「それはどうですかね」から）は、討論で氷室が笑いだしたときの曲のまま → 脈をとるページから true-confession', () => {
    const pages = NEW_ENDINGS.true.slice(TRUE_RESUME_AT, TRUE_ED_AT);
    const by = bgmByPage(BGM_PLAN['ending:true2'], pages);
    expect(by[0]).toBe('himuro-laugh');
    expect(pages[by.indexOf('true-confession')].img).toBe('end/cg-pulse');
  });
});
