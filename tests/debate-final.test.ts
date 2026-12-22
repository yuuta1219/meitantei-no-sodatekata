/**
 * 最後の討論「三人の答え」（真エンド。src/debate/debate3.ts）。12/23 本人:
 *   「最後は氷室はちゃんと言い訳するけど、持ってるはずのアイテムで論破する感じで、さいごの ED も討論バトルにしたい」
 *   「最後の論点だけ、探偵が論破した！っておもってセリフひとつ言った瞬間に、氷室のカットインが入ってきて、そこを誰かが論破して決定撃」
 *   「アンケートも氷室になるかんじ」「ざまぁみろ！は比喩で、今あるセリフそのまんま（こうなるべきだったやつ）」
 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARDS, type Det, type Line } from '../src/debate/data';
import { D3_END, D3_ROUNDS } from '../src/debate/debate3';
import { FACES } from '../src/debate/faces';
import { DEBATES, clickRed, current, lapEnd, newGame, type GState } from '../src/debate/rounds';
import { FINAL_POOL, FINAL_STAGE_OF_ROUND } from '../src/debate/chat';
import { NEW_ENDINGS, TRUE_DEBATE_AT, TRUE_RESUME_AT, TRUE_RESUME_LINE } from '../src/story';

const d3 = DEBATES.d3;
const pub = (p: string) => new URL(`../public/${p}`, import.meta.url);

/** 正しい道すじで、最後まで（もどり値 = 出てきた行の全部と、終わりの状態） */
function playThrough(): { s: GState; lines: Line[] } {
  let { s, lines } = newGame([], 'd3');
  const all = [...lines];
  for (let k = 0; k < 20 && !s.result; k++) {
    const weak = current(s).loop.find((x) => x.red?.weak);
    const st = weak ? clickRed(s, weak.red!.id) : lapEnd(s);
    s = st.s;
    all.push(...st.lines);
  }
  return { s, lines: all };
}

describe('最後の討論「三人の答え」', () => {
  it('論点は4つ（4つ目は、氷室のカットインのあとのつづきがある）と、さいごの語り。どの論点も、赤い言葉は氷室のうそが1つと、はずれが2つ以上', () => {
    const pressable = D3_ROUNDS.filter((r) => r.mode !== 'speech');
    expect(pressable.filter((r) => !r.twist)).toHaveLength(4);
    expect(D3_ROUNDS.at(-1)!.mode).toBe('speech');
    for (const r of pressable) {
      const weak = r.loop.filter((x) => x.red?.weak);
      expect(weak).toHaveLength(1);
      // うそをつくのは、氷室（プレイヤーは、自分の言い訳のうそを押す）
      expect(weak[0].who).toBe('氷室');
      expect(r.loop.filter((x) => x.red && !x.red.weak).length).toBeGreaterThanOrEqual(2);
      for (const x of r.loop) if (x.red) expect(x.text).toContain(x.red.phrase);
      // 答えは、その探偵が探索で持っていたもの
      expect(r.answers.some((a) => d3.held[r.by as Det].includes(a))).toBe(true);
      for (const a of r.answers) expect(CARDS[a]).toBeTruthy();
    }
  });

  it('正しく押していくと、霧生 → 雨宮 → 雨宮 → 月城 → 氷室のはね返し → 3人の決定撃 → 笑う氷室、で終わる', () => {
    const { s, lines } = playThrough();
    expect(s.result).toBe('win');
    const cut = lines.filter((l) => l.kind === 'cutin');
    expect(cut.map((l) => l.who)).toEqual(['霧生', '雨宮', '雨宮', '月城', '氷室', '月城', '氷室']);
    // 月城が「知っています！」と言った、すぐあとに、氷室のカットイン
    const i = lines.findIndex((l) => l.who === '氷室' && l.kind === 'cutin');
    expect(lines[i - 1].who).toBe('月城');
    expect(lines[i - 1].text).toContain('知っています！');
    // 決定撃は3人
    expect(cut[5].trio).toBe(true);
    // さいごは、いまある文のまま（12/23 本人「こうなるべきだったやつ」）。笑う氷室の絵
    expect(cut[6].text).toBe('ふふ……ミナトは、こうなるべきだったんだよ');
    expect(cut[6].img).toBe('sprite/himuro-laughcut.webp');
    // 笑いだすところで、本人の曲（himuro-laugh）にして、うしろに氷室の一枚絵
    const laugh = lines.find((l) => l.bgm);
    expect(laugh?.bgm).toBe('himuro-laugh');
    expect(laugh?.backdrop).toBe('story/end/cg-himuro-smile.jpg');
  });

  it('アンケートは「氷室が犯人だと思う？」。くずすたびに「思う」がふえ、氷室のカットインでは、少しもどる。さいごは、ほとんど「思う」', () => {
    expect(d3.poll?.q).toBe('氷室が犯人だと思う？');
    let s = newGame([], 'd3').s;
    const yes = () => s.op.himuro;
    const seq: number[] = [yes()];
    for (let k = 0; k < 20 && !s.result; k++) {
      const weak = current(s).loop.find((x) => x.red?.weak);
      s = (weak ? clickRed(s, weak.red!.id) : lapEnd(s)).s;
      seq.push(yes());
    }
    expect(seq[1]).toBeGreaterThan(seq[0]);
    expect(seq[2]).toBeGreaterThan(seq[1]);
    expect(seq[3]).toBeGreaterThan(seq[2]);
    expect(seq[4]).toBeLessThan(seq[3]); // 氷室のはね返し
    expect(seq[5]).toBeGreaterThan(seq[3]);
    expect(seq.at(-1)!).toBeGreaterThanOrEqual(90);
  });

  it('ゲームオーバーなし: 本当のことを何回押しても、氷室が自分で言うことはなく、論点も進まない', () => {
    let s = newGame([], 'd3').s;
    const decoy = current(s).loop.find((x) => x.red && !x.red.weak)!.red!.id;
    for (let i = 0; i < 8; i++) s = clickRed(s, decoy).s;
    expect(s.round).toBe(0);
    expect(s.result).toBeNull();
    // 1周しても、時間切れにならない
    for (let i = 0; i < 50; i++) s = lapEnd(s).s;
    expect(s.result).toBeNull();
  });

  it('紙芝居は、やにかわ「……3人も、いるのかな。探偵が」まで → 討論（霧生「見ただけです。さわった人は、いません」まで）→「霧生さんは、もう、廊下へ歩きだしていた。」から', () => {
    const before = NEW_ENDINGS.true[TRUE_DEBATE_AT - 1];
    expect(before.lines.at(-1)?.text).toBe('……3人も、いるのかな。探偵が');
    expect(D3_END.at(-1)).toMatchObject({ who: '霧生', text: '見ただけです。さわった人は、いません' });
    expect(NEW_ENDINGS.true[TRUE_RESUME_AT].lines[TRUE_RESUME_LINE].text).toBe('霧生さんは、もう、廊下へ歩きだしていた。');
    // 笑いだしてから霧生の「見ただけです」までのセリフは、全部、討論の中にそのまま入っている（声がそのまま鳴る）。
    // その前（ページ47〜52 の問いつめるところ）は、討論で、氷室の言い訳と探偵の論破に組みなおした
    const laughAt = NEW_ENDINGS.true.findIndex((p) => p.lines.some((l) => l.text === '……やっと、やっと、おわった'));
    expect(laughAt).toBeGreaterThan(TRUE_DEBATE_AT);
    const spoken = [...NEW_ENDINGS.true.slice(laughAt, TRUE_RESUME_AT).flatMap((p) => p.lines), ...NEW_ENDINGS.true[TRUE_RESUME_AT].lines.slice(0, TRUE_RESUME_LINE)].filter(
      (l) => l.who && l.who !== 'ナレーション' && l.who !== 'コメント',
    );
    const all = [...D3_ROUNDS.flatMap((r) => [...r.intro, ...r.loop, ...(r.insightLines ?? []), ...r.after]), ...D3_END].map((l) => `${l.who}\u0000${l.text}`);
    for (const l of spoken) expect(all, `${l.who}「${l.text}」`).toContain(`${l.who}\u0000${l.text}`);
    // あいだのページ（笑いだして、ぜんぶ話すところ）の氷室の文は、討論の中で、そのまま使う（声がそのまま鳴る）
    const mid = NEW_ENDINGS.true.slice(TRUE_DEBATE_AT, TRUE_RESUME_AT).flatMap((p) => p.lines).filter((l) => l.who === '氷室');
    const used = new Set([...D3_ROUNDS.flatMap((r) => [...r.intro, ...r.loop, ...(r.insightLines ?? []), ...r.after]), ...D3_END].filter((l) => l.who === '氷室').map((l) => l.text));
    for (const l of mid) expect(used.has(l.text)).toBe(true);
  });

  it('絵がそろっている（氷室のカットイン2枚・うしろの一枚絵・記録の絵）。氷室の立ち絵の差分も、絵がある', () => {
    for (const p of ['sprite/himuro-cutin.webp', 'sprite/himuro-laughcut.webp', 'story/end/cg-himuro-smile.jpg']) expect(existsSync(pub(p))).toBe(true);
    for (const l of D3_ROUNDS.flatMap((r) => [...(r.insightLines ?? []), ...r.after])) if (l.kind === 'record') expect(existsSync(pub(l.img!))).toBe(true);
    for (const f of FACES.himuro) expect(existsSync(pub(`sprite/himuro-${f}.webp`))).toBe(true);
  });

  it('コメントは、討論が進むと変わる（6つの段）。どの段にも、どのグループの文もある', () => {
    expect(FINAL_STAGE_OF_ROUND).toHaveLength(D3_ROUNDS.length);
    const lineStages = [...D3_ROUNDS.flatMap((r) => [...r.intro, ...r.after]), ...D3_END].flatMap((l) => (l.chat === undefined ? [] : [l.chat]));
    expect(new Set([...FINAL_STAGE_OF_ROUND, ...lineStages]).size).toBe(FINAL_POOL.length);
    for (const pool of FINAL_POOL) for (const g of ['kuroda', 'fan', 'unsure', 'evidence', 'himuro', 'misc'] as const) expect(pool[g].length).toBeGreaterThan(0);
  });

  it('氷室の独白のあいだのコメントは、氷室への反応だけ（ほかの人の名前が出てこない）', () => {
    const speech = D3_ROUNDS.find((r) => r.mode === 'speech')!;
    const start = speech.intro.find((l) => l.chat !== undefined)!.chat!;
    const scripted = [...speech.intro, ...speech.loop, D3_END[0]].flatMap((l) => l.comments ?? []);
    for (const c of [...scripted, ...FINAL_POOL[start].himuro]) expect(c, c).not.toMatch(/ミナト|黒田|やにかわ|月城|雨宮|霧生|ひなの/);
  });
});
