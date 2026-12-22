/** 画面の文を漢字にする表（src/story/kanji.ts。12/22 本人「音声用にひらいた場合でも、文章のほうはそのまま漢字に」） */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KANJI_RULES, kanjiWithHits, splitKanji, toKanji } from '../src/story/kanji';
import { kanjiCorpus } from '../scripts/lib/kanjiCorpus.mts';
import { OPENING, PROLOGUE } from '../src/story';
import { voiceKey } from '../src/story/voiceKey';
import { DEBATES } from '../src/debate/rounds';
import voiceList from '../src/story/voices.json';

const CORPUS = kanjiCorpus();

describe('toKanji', () => {
  it('2回かけても同じ（置きかえたあとの文を、もう一度置きかえない）', () => {
    for (const { text } of CORPUS) {
      const once = toKanji(text);
      expect(toKanji(once), text).toBe(once);
    }
  });

  it('名前・カタカナ・音は、そのまま', () => {
    for (const s of ['やにかわかわいい', 'やにかわさんは、平気そうですね', 'ひなのが、カメラに向かって', 'ミナトだよー！', 'オレは知らんぞ', 'ドッキリ大成功', 'ザザァ……。', '名探偵の育てかた']) {
      expect(toKanji(s)).toBe(s);
    }
  });

  it('「〜ている」「〜てみる」「という」「そういう」「こと」などは、ひらがなのまま', () => {
    for (const s of ['無人島でやるという。', 'わ、きれい。歩いてみていいですか', 'そういう考え方も、あるんですね', '本当のことですから', '毎朝、ならしている砂だ', 'そのとおりだよ、ワトソン君', '台本どおりに動いてくれて', 'いつもどおり']) {
      expect(toKanji(s)).toBe(s);
    }
  });

  it('まぎらわしい言葉（はなす・だれ・なに・いま・おり・しみ・ちが・あと）', () => {
    const cases: [string, string][] = [
      ['雨宮くんが指をはなすと、同じ音が', '雨宮くんが指を離すと、同じ音が'],
      ['画面から、目をはなせなかった。', '画面から、目を離せなかった。'],
      ['だれも、しゃべらなかった。', '誰も、しゃべらなかった。'],
      ['うつむく・うなだれる', 'うつむく・うなだれる'],
      ['今夜はね、みんなに見せたいものがあるんだ', '今夜はね、みんなに見せたいものがあるんだ'],
      ['あんなに気持ちのいいことは', 'あんなに気持ちのいいことは'],
      ['なにもしない', '何もしない'],
      ['いまなら、まだ、やめられる。', '今なら、まだ、やめられる。'],
      ['思います', '思います'],
      ['画面は、黒いままだった。', '画面は、黒いままだった。'],
      ['2人とも、階段をおりていく。', '2人とも、階段を降りていく。'],
      ['ナトに言われたとおり、砂を', 'ナトに言われたとおり、砂を'],
      ['床のまん中に、血のしみが残っている', '床の真ん中に、血の染みが残っている'],
      ['目にしみる、ってね', '目にしみる、ってね'],
      ['こっちがスタッフの氷室', 'こっちがスタッフの氷室'],
      ['探偵たちが、自分で', '探偵たちが、自分で'],
      ['ほかの企画とちがって', 'ほかの企画と違って'],
      ['まちがった悪口は、かっこわるいから', '間違った悪口は、かっこ悪いから'],
      ['とぎれた血のあと', '途切れた血の跡'],
      ['六時三十分　あと一時間', '六時三十分　あと一時間'],
      ['そのあとも、ミナトさんは', 'その後も、ミナトさんは'],
      ['歩くと、すぐあとがつくので', '歩くと、すぐ跡がつくので'],
      ['殴られたすぐあとで切れました', '殴られたすぐ後で切れました'],
      ['紙を、わたしにわたした。', '紙を、私に渡した。'],
      ['わたしたちは、地下へおりた。', '私たちは、地下へ降りた。'],
      ['ぼく、さがしてきます。', '僕、探してきます。'],
      ['黒田さんが、かたで押しあける。', '黒田さんが、肩で押し開ける。'],
      ['すぐに、手はおりた。', 'すぐに、手は下りた。'],
      ['脱落しかけた仲間に', '脱落しかけた仲間に'],
      ['手品のしかけは、たいてい', '手品の仕掛けは、たいてい'],
      ['血のりだろ。そうに決まってる', '血のりだろ。そうに決まってる'],
      ['それ、いまでもわからない', 'それ、今でも分からない'],
      ['どこにいたんだ', 'どこにいたんだ'],
      ['すべて', 'すべて'],
    ];
    for (const [a, b] of cases) expect(toKanji(a), a).toBe(b);
  });

  it('表の行は、どれも、遊ぶ人が読む文のどこかで使われている（使われない行を残さない）', () => {
    const used = new Set(CORPUS.flatMap(({ text }) => kanjiWithHits(text).hits));
    const dead = KANJI_RULES.filter((r) => !used.has(r)).map((r) => r[0]);
    expect(dead).toEqual([]);
  });

  it('表の言葉は、ひらがなをふくむ（漢字の言葉を、別の漢字にしない）。同じ言葉を2回書かない', () => {
    for (const [from] of KANJI_RULES) expect(from, from).toMatch(/[ぁ-ゟ]/);
    const froms = KANJI_RULES.map((r) => r[0]);
    expect(froms.length).toBe(new Set(froms).size);
  });
});

describe('splitKanji（赤い言葉・強調の言葉で分ける）', () => {
  it('討論の赤い言葉と強調の言葉は、漢字にしたあとも、文の中で見つかる', () => {
    const found: { text: string; phrase: string }[] = [];
    const walk = (v: unknown) => {
      if (!v || typeof v !== 'object') return;
      if (Array.isArray(v)) return v.forEach(walk);
      const o = v as Record<string, unknown>;
      if (typeof o.text === 'string') {
        const red = o.red as { phrase?: string } | undefined;
        if (red?.phrase) found.push({ text: o.text, phrase: red.phrase });
        if (typeof o.hl === 'string') found.push({ text: o.text, phrase: o.hl });
      }
      Object.values(o).forEach(walk);
    };
    walk(DEBATES);
    expect(found.length).toBeGreaterThan(10);
    for (const { text, phrase } of found) {
      if (!text.includes(phrase)) continue;
      const [a, b, c] = splitKanji(text, phrase);
      expect(a + b + c, text).toBe(toKanji(text));
      expect(b, text).toBe(toKanji(phrase));
    }
  });
  it('言葉が無ければ、文ぜんたいを1つで返す', () => {
    expect(splitKanji('だれも気づかない', 'ない言葉')).toEqual(['誰も気づかない']);
  });
});

describe('声・立ち絵の差分には、もとの文を使う', () => {
  const VOICES = new Set(voiceList as string[]);
  it('声のファイルは、もとの文の名前で作ってある（漢字にした文では見つからない）', () => {
    const lines = [...OPENING, ...PROLOGUE].flatMap((p) => p.lines).filter((l) => l.who && l.who !== 'ナレーション' && l.who !== 'コメント' && toKanji(l.text) !== l.text);
    const voiced = lines.filter((l) => VOICES.has(voiceKey(l.who!, l.text)));
    expect(voiced.length).toBeGreaterThan(5);
    for (const l of voiced) expect(VOICES.has(voiceKey(l.who!, toKanji(l.text))), l.text).toBe(false);
  });
  it('紙芝居・討論は、声の名前に、漢字にした文を渡していない', () => {
    for (const f of ['src/story/Kamishibai.tsx', 'src/debate/Debate.tsx', 'src/check/main.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/voiceKey\([^)\n]*toKanji/);
      expect(src, f).not.toMatch(/faceOf\([^)\n]*toKanji/);
    }
    // Kamishibai の text（漢字にした文）を、声の名前に渡していない（line.text は、もとの文）
    expect(readFileSync('src/story/Kamishibai.tsx', 'utf8')).not.toMatch(/voiceKey\([^)\n]*[^.\w]text\)/);
  });
});
