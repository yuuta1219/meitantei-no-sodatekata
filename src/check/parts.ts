/**
 * 確認ページ（/check/）の「文字だけ」の部分。紙芝居（story/ep1.txt）の流れの中に、法廷パロの探索・討論を入れて並べる。
 * 12/21 本人: 「今の紙芝居に、探索＋討論パートを入れるならどこになるか考えて、入れて作ってみて」「文章が変わるなら対応して。チェックしたら完成させよう」
 *
 *   プロローグ → 1章 → 2章 カフェ →【探索1】→【討論1】→ 2章 ボタン（直す案）→ 2章 選択 → 2章 自供する → 2章 確定（直す案）
 *   → 2章 ケーキの箱 →【探索2】→【討論2】→ エンディング（つなぎの案）→ 参考: いまのリビングの画面
 *
 * - 討論2: ゲームの決まり（src/debate/rounds.ts）を、ここで実際に動かして、流れる順に並べる。セリフを直すと、すぐ出る
 * - 探索1・討論1・探索2・直す案: 下書き（src/check/drafts.ts）。チェックしてから仕上げる
 * - 参考: いまのリビングの画面（src/game/hub.ts）。法廷パロでは、探索1・探索2に置きかわる
 * どこに入れるかは、各パートの after（紙芝居の章の名前。その章のすぐあと）で決める。
 */
import ep1 from '../../story/ep1.txt?raw';
import { hasVoice } from '../../harness.config.mts';
import { CARDS, LOSE_TIME, NAME, WIN_BASE, WIN_LED, WIN_OWN, type Line } from '../debate/data';
import { FACE_LABEL, KIME, faceOf } from '../debate/faces';
import { DECOY, HAND, HELD, MAX_MISS, RETRY_TEXT, ROUNDS, YANI_WIN, clickRed, give, newGame, type GState, type Stmt } from '../debate/rounds';
import { HUB_ALL, HUB_FINAL, HUB_HIT, HUB_ITEMS, HUB_MISS, HUB_NEAR, HUB_PEOPLE, HUB_SECOND_START } from '../game/hub';
import { parseScript, type StoryLine } from '../story/script';
import { voiceKey } from '../story/voiceKey';
import voiceList from '../story/voices.json';
import { DEBATE1, DEBATE2_FIXES, ENDING_NOTES, EXPLORE1, EXPLORE2, FIXES, type DLine, type Explore } from './drafts';

export interface TextLine {
  /** 話す人（'' = 地の文・演出） */
  who: string;
  text: string;
  /** say・inner（心の声）・sys（地の文）・record（記録）・crack（くずれた）・cutin（カットイン）・fx（演出・メモ）・item（手がかり） */
  kind: string;
  /** 声のファイル名（声をつけない行は null） */
  voice: string | null;
  /** 立ち絵の差分（日本語。ふだんの立ち絵なら無し） */
  face?: string;
  /** 赤い言葉（討論の会話） */
  red?: { phrase: string; ok: boolean };
  comments?: string[];
}
export interface TextPage {
  label: string;
  /** このページがどこで出るか（一覧の見出しの横に出す） */
  note?: string;
  /** いまの文と直す案をならべるとき: now = いまの文、new = 直す案 */
  tone?: 'now' | 'new';
  lines: TextLine[];
}
export interface TextSection {
  kind: 'text';
  /** 探索・討論・直す案・つなぎ・参考 */
  part: string;
  /** できている・下書き・直す案・参考 */
  status: string;
  name: string;
  /** 紙芝居のどの章のすぐあとに入れるか（無ければ、いちばんうしろ） */
  after?: string;
  /** このパートの説明（一覧のいちばん上に出す） */
  about: string;
  pages: TextPage[];
}

const VOICES = new Set<string>(voiceList as string[]);
const SILENT = /^[…・。、！？!?\s]+$/;

/** 討論のセリフ1行 → 確認ページの1行。声と立ち絵の決め方は、/debate/ と同じ。draft = 下書き（声があるときだけ鳴らす。「声がまだ無い」は出さない） */
function fromLine(l: Line, draft = false): TextLine {
  if (l.kind === 'bind') return { who: '', text: '赤い糸が四方から飛んできて、押したセリフの赤い言葉に巻きつく', kind: 'fx', voice: null };
  if (l.kind === 'unbind') return { who: '', text: '糸がほどけて、セリフが1文字ずつ砕け散る → 0.2秒ほどでカットイン', kind: 'fx', voice: null };
  // good = 推理の決め手の行（ゲームでは、チャイムが鳴る）。ふつうのセリフとして出す
  const kind = !l.kind || l.kind === 'good' ? 'say' : l.kind;
  const who = kind === 'inner' ? '氷室' : l.who;
  const silent = !who || who === 'コメント' || kind === 'sys' || kind === 'record' || kind === 'crack' || SILENT.test(l.text);
  const key = silent ? null : voiceKey(who, l.text);
  const f = kind === 'cutin' ? 'cutin' : who ? faceOf(who, l.text, { kind }) : '';
  return { who: l.who, text: l.text, kind, voice: draft && key && !VOICES.has(key) ? null : key, face: f ? FACE_LABEL[f] : undefined, comments: l.comments };
}
const fromD = (l: DLine): TextLine => (l.kind === 'note' ? fx(l.text) : fromLine(l, true));
const fromStmt = (x: Stmt, draft = false): TextLine => {
  const f = faceOf(x.who, x.text, { red: !!x.red });
  const key = voiceKey(x.who, x.text);
  return { who: x.who, text: x.text, kind: 'say', voice: draft && !VOICES.has(key) ? null : key, face: f ? FACE_LABEL[f] : undefined, red: x.red ? { phrase: x.red.phrase, ok: x.red.weak } : undefined, comments: x.comments };
};
const fx = (text: string): TextLine => ({ who: '', text, kind: 'fx', voice: null });
const lines = (ls: Line[]) => ls.map((l) => fromLine(l));
const dlines = (ls: DLine[]) => ls.map(fromD);

/** 紙芝居の1行（ep1.txt）→ 確認ページの1行 */
function fromStory(l: StoryLine): TextLine {
  if (l.who === undefined) return { who: '', text: `【中央】${l.text}`, kind: 'sys', voice: null };
  if (l.who === '') return { who: '', text: `【効果音】${l.text}`, kind: 'sys', voice: null };
  if (l.who === 'ナレーション') return { who: '', text: l.text, kind: 'sys', voice: null };
  const key = hasVoice(l.who) ? voiceKey(l.who, l.text) : null;
  return { who: l.who, text: l.text, kind: 'say', voice: key && VOICES.has(key) ? key : null };
}
const SC = parseScript(ep1);
/** ep1.txt の、その章の中で、text をふくむページ */
function storyPage(chapter: string, text: string): { lines: TextLine[]; n: number } {
  const ch = SC.chapters.find((c) => c.title === chapter);
  const pages = ch ? [...ch.before, ...ch.after] : [];
  const n = pages.findIndex((p) => p.lines.some((l) => l.text.includes(text)));
  return { lines: n >= 0 ? pages[n].lines.map(fromStory) : [fx(`（見つからない: ${chapter}「${text}」）`)], n };
}

/** ls の中で、mark（同じもの）が始まるところより前だけ */
const before = (ls: Line[], mark: Line | undefined) => {
  const i = mark ? ls.indexOf(mark) : -1;
  return i < 0 ? ls : ls.slice(0, i);
};

// ================================================================ 探索（下書き）
function exploreSection(x: Explore, after: string, about: string): TextSection {
  const pages: TextPage[] = [];
  pages.push({ label: '入り（紙芝居に足す）', note: '探索が始まる前の、紙芝居の足し', tone: 'new', lines: dlines(x.enter) });
  pages.push({ label: '遊び方（案）', lines: x.rules.map(fx) });
  pages.push({
    label: '渡しておくもの',
    note: '次の討論で使う。渡せていないと、正しい言葉を押しても何も起きない',
    lines: x.finds.filter((f) => f.give || f.to === '').map((f) => ({ who: f.to ? `${f.to} ← ${f.name}` : `氷室が持っておく ← ${f.name}`, text: f.where, kind: 'item', voice: null })),
  });
  for (const f of x.finds) {
    pages.push({ label: `見つける: ${f.name}`, note: f.where, tone: 'new', lines: lines(f.find).map((l) => ({ ...l, voice: l.voice && VOICES.has(l.voice) ? l.voice : null })) });
    if (f.give) pages.push({ label: `渡す: ${f.to} ← ${f.name}`, note: '合う人に渡したとき。まだ気づかない（気づくのは、討論のカットイン）', tone: 'new', lines: f.give.map((l) => fromLine(l, true)) });
  }
  pages.push({ label: '渡す（合わない人）', note: '人ごと。この人では、討論で気づけない', tone: 'new', lines: x.miss.map((l) => fromLine(l, true)) });
  pages.push({ label: 'やにかわに渡す', tone: 'new', lines: x.yani.map((l) => fromLine(l, true)) });
  return { kind: 'text', part: '探索', status: '下書き', name: x.name, after, about, pages };
}

// ================================================================ 討論1（下書き）
function debate1Section(): TextSection {
  const d = DEBATE1;
  const pages: TextPage[] = [];
  pages.push({ label: '遊び方・未定のこと', lines: d.notes.map(fx) });
  pages.push({ label: '始まり', note: '討論が始まるとき', tone: 'new', lines: dlines(d.start) });
  d.rounds.forEach((r, i) => {
    const t = `論点${i + 1}「${r.title}」`;
    if (r.intro.length) pages.push({ label: `${t} 入り`, note: 'ひとつ前の論点がくずれたあと', tone: 'new', lines: r.intro.map((l) => fromLine(l, true)) });
    pages.push({ label: `${t} 会話`, note: '1周するまで、流れる文字でくり返す。赤い言葉を押す', tone: 'new', lines: r.loop.map((x) => fromStmt(x, true)) });
    const cut: Line = { who: r.by, kind: 'cutin', text: KIME[r.by] };
    const ok: TextLine[] =
      r.mode === 'himuro'
        ? [
            fromLine({ who: '氷室', kind: 'bind', text: '' }),
            ...(r.lead ?? []).map((l) => fromLine(l, true)),
            fx(`（氷室の手持ちから、渡すものを選ぶ: ${d.hand.join('／')}。正解は「${r.item}」）`),
            fromLine({ who: '氷室', text: `${r.by}${r.by === '雨宮' ? 'くん' : 'さん'}。これを` }, true),
            fromLine({ who: '', kind: 'sys', text: `（${r.item}）` }),
            fromLine({ who: r.by, kind: 'unbind', text: '' }),
            fromLine(cut, true),
            ...(r.thanks ?? []).map((l) => fromLine(l, true)),
            ...r.insight.map((l) => fromLine(l, true)),
          ]
        : [
            fx(`（探索1で、${r.by}に「${r.item}」を渡せていれば、押しただけで気づく。渡せていなければ、何も起きない）`),
            fromLine({ who: r.by, kind: 'bind', text: '' }),
            fromLine({ who: r.by, kind: 'unbind', text: '' }),
            fromLine(cut, true),
            fromLine({ who: '', kind: 'sys', text: `（${r.by}が持っていた「${r.item}」）` }),
            ...r.insight.map((l) => fromLine(l, true)),
          ];
    pages.push({ label: `${t} 正解`, note: r.mode === 'himuro' ? '氷室の論点: 正しい言葉 → 氷室のヒント → 探偵が詰まる → 渡す' : '探偵の論点: 正しい言葉を押すだけ', tone: 'new', lines: ok });
    pages.push({ label: `${t} 3回まちがえた`, note: '氷室が自分で言ってしまって、次へ', tone: 'new', lines: [fromLine({ who: '', kind: 'sys', text: 'もう、やりなおせない。' }), ...r.forced.map((l) => fromLine(l, true))] });
    if (r.wrong) pages.push({ label: `${t} 渡しまちがい`, tone: 'new', lines: r.wrong.flatMap((w) => [fx(`── 「${w.item}」を渡す`), ...w.lines.map((l) => fromLine(l, true))]) });
  });
  pages.push({ label: '終わり → 2章 ボタンへ', note: '2つともくずれたとき', tone: 'new', lines: dlines(d.end) });
  return {
    kind: 'text',
    part: '討論',
    status: '下書き',
    name: d.title,
    after: '2章 カフェ',
    about: '1章でやにかわが言った「扉から入れて、閉めただけ」（ep1 1章 ページ64）を崩す、はじめての討論（下書き）。崩れると「扉のほかの入り口」→ 2章 ボタンの頭（氷室「見ていただきたい記録があります」）につながる。仕組みは討論2と同じ（赤い言葉・氷室の論点・探偵の論点・赤い糸・カットイン）。',
    pages,
  };
}

// ================================================================ 紙芝居の直す案
function fixSection(chapter: string): TextSection {
  const pages: TextPage[] = [];
  for (const f of FIXES.filter((x) => x.chapter === chapter)) {
    const now = storyPage(f.chapter, f.find);
    pages.push({ label: `${f.label} いまの文`, note: f.why, tone: 'now', lines: now.lines });
    pages.push({ label: `${f.label} 直す案`, tone: 'new', lines: f.next.map((l) => fromLine(l, true)) });
  }
  return { kind: 'text', part: '直す案', status: '直す案', name: `${chapter} 直す案`, after: chapter, about: `${chapter}の中で、法廷パロにしたときに文が変わるところ。いまの文（ep1.txt）と、直す案をならべている。ep1.txt と midplot の本文は、まだ直していない。`, pages };
}

// ================================================================ 討論2（できている）。決まりを動かして作る
function debate2Section(): TextSection {
  const pages: TextPage[] = [];
  const answerOf = (i: number) => ROUNDS[i].loop.find((x) => x.red?.weak)!.red!.id;
  const decoyOf = (i: number) => ROUNDS[i].loop.find((x) => x.red && !x.red.weak)!.red!.id;
  // 全部正解で進めたときの状態（論点ごとに、その始まりから、まちがえた道もためす）
  let s: GState = newGame().s;
  pages.push({ label: '法廷パロの流れにしたときの直す案', lines: DEBATE2_FIXES.map(fx) });
  pages.push({ label: '始まり', note: '討論が始まるとき', lines: lines(newGame().lines) });

  ROUNDS.forEach((r, i) => {
    const next = ROUNDS[i + 1]?.intro[0] ?? WIN_BASE[0];
    const t = `論点${i + 1}「${r.title}」`;
    if (i > 0) pages.push({ label: `${t} 入り`, note: 'ひとつ前の論点がくずれたあと', lines: lines(r.intro) });
    pages.push({ label: `${t} 会話`, note: '1周するまで、流れる文字でくり返す。赤い言葉を押す', lines: r.loop.map((x) => fromStmt(x)) });

    // 正解の言葉を押す
    let st = clickRed(s, answerOf(i));
    let out: TextLine[] = [];
    if (r.mode === 'himuro') {
      out = [...lines(st.lines), fx(`（氷室の手持ちから、渡すものを選ぶ: ${HAND.map((c) => CARDS[c].title).join('／')}。正解は「${CARDS[r.answers[0]].title}」）`)];
      const g = give(st.s, r.answers[0]);
      out.push(...lines(before(g.lines, next)));
      st = g;
    } else {
      out = [fx(`（探索2で、${NAME[r.by]}に「${CARDS[r.answers[0]].title}」を渡せていれば、押しただけで気づく。渡せていなければ、何も起きない）`), ...lines(before(st.lines, next))];
    }
    pages.push({ label: `${t} 正解`, note: r.mode === 'himuro' ? '氷室の論点: 正しい言葉 → 氷室のヒント → 探偵が詰まる → 渡す' : '探偵の論点: 正しい言葉を押すだけ', lines: out });

    // 3回まちがえる（氷室が言ってしまう）
    let m = s;
    let ml: Line[] = [];
    for (let k = 0; k < MAX_MISS; k++) ({ s: m, lines: ml } = clickRed(m, decoyOf(i)));
    const from = ml.findIndex((l) => l.kind === 'sys');
    pages.push({ label: `${t} 3回まちがえた`, note: '氷室が自分で言ってしまって、次の論点へ', lines: lines(before(ml.slice(Math.max(0, from)), next)) });

    // 氷室の論点の、渡しまちがい
    if (r.mode === 'himuro') {
      const waiting = clickRed(s, answerOf(i)).s;
      const ws: TextLine[] = [];
      for (const c of HAND.filter((x) => !r.answers.includes(x))) ws.push(fx(`── 「${CARDS[c].title}」を渡す`), ...lines(give(waiting, c).lines));
      pages.push({ label: `${t} 渡しまちがい`, note: '渡すたびに1回のまちがい。やにかわのひとことは、まちがいの回数で順に変わる', lines: ws });
    }
    s = st.s;
  });

  // 共通
  pages.push({ label: 'はずれの赤い言葉を押したとき', note: 'どの論点でも。1回目・2回目・3回目の順に', lines: DECOY.flatMap((d, k) => [fx(`── ${k + 1}回目`), ...lines(d)]) });
  pages.push({ label: 'やにかわの勝ちほこり', note: '渡しまちがいのあと（まちがいの回数で順に）', lines: lines(YANI_WIN) });
  pages.push({ label: '1周しても、だれも気づかない', note: '氷室のチャットの窓（押すと、討論をもう一度）', lines: RETRY_TEXT.map((text) => fromLine({ who: '氷室', kind: 'inner', text })) });

  // 結末
  pages.push({ label: '勝ち（全部、探偵が自分で気づいた）', note: '氷室が言ってしまった論点が0', lines: lines([...WIN_BASE, ...WIN_OWN]) });
  pages.push({ label: '勝ち（氷室が言ってしまった論点がある）', note: '1〜2つ', lines: lines([...WIN_BASE, ...WIN_LED]) });
  // 氷室が3つ言ってしまう（論点1〜3を3回まちがえて、4・5は正解）
  let w = newGame().s;
  let wl: Line[] = [];
  ROUNDS.forEach((_, i) => {
    if (w.result) return;
    if (i < 3) for (let k = 0; k < MAX_MISS; k++) ({ s: w, lines: wl } = clickRed(w, decoyOf(i)));
    else {
      ({ s: w, lines: wl } = clickRed(w, answerOf(i)));
      if (w.awaiting) ({ s: w, lines: wl } = give(w, ROUNDS[i].answers[0]));
    }
  });
  const crack = wl.findIndex((l) => l.kind === 'crack' && l.text.startsWith('やにかわの説は'));
  pages.push({ label: '失敗（氷室が3つ言ってしまった）', note: 'やにかわの説はくずれたが、氷室があやしまれる', lines: lines(crack >= 0 ? wl.slice(crack) : []) });
  pages.push({ label: '失敗（時間切れ）', note: '1時（やにかわのまとめの配信）をこえた', lines: lines(LOSE_TIME) });

  return {
    kind: 'text',
    part: '討論',
    status: 'できている',
    name: '討論2「やにかわの説を崩す」',
    after: '2章 ケーキの箱',
    about: '/debate/ の試作（遊べる）。2章 ボタンでやにかわが言いなおした説を、論点5つで崩す。ゲームの決まり（src/debate/rounds.ts）をここで動かして、流れる順に並べている。赤い言葉の「正解」「はずれ」、立ち絵の差分、声も、ゲームと同じ決め方。',
    pages,
  };
}

// ================================================================ エンディングとのつなぎ（案）
function endingSection(): TextSection {
  return {
    kind: 'text',
    part: 'つなぎ',
    status: '直す案',
    name: '討論2 → エンディング（つなぎの案）',
    after: '2章 ケーキの箱',
    about: 'エンディングの頭が、討論2とかぶるところの直し方の案。文は、決まってから書く。',
    pages: [
      { label: 'つなぎの案', lines: ENDING_NOTES.map(fx) },
      { label: 'かぶっているところ: エンディング 霧生の答え（頭）', tone: 'now', lines: storyPage('エンディング 霧生の答え', '配信の予約の記録です').lines },
      { label: 'かぶっているところ: エンディング 三人の答え（頭）', tone: 'now', lines: storyPage('エンディング 三人の答え', 'まず、配信の予約です').lines },
    ],
  };
}

// ================================================================ 参考: いまのリビングの画面（hub.ts）
function hubSection(): TextSection {
  const st = (l: StoryLine): TextLine => ({ who: l.who ?? '', text: l.text, kind: l.who ? 'say' : 'sys', voice: null });
  const item = (name: string, text: string): TextLine => ({ who: name, text: text.replace(/\n/g, ' '), kind: 'item', voice: null });
  const pages: TextPage[] = [];
  pages.push({
    label: '討論2の前に、探偵に渡しておくもの（rounds.ts の HELD）',
    note: '討論2の論点2〜5で使う',
    lines: Object.entries(HELD).flatMap(([d, cs]) => cs.map((c) => item(`${NAME[d]} ← ${CARDS[c].title}`, CARDS[c].text))),
  });
  pages.push({ label: '氷室の手持ち（討論2の論点1で渡す）', lines: HAND.map((c) => item(CARDS[c].title, CARDS[c].text)) });
  for (const p of HUB_PEOPLE) p.talks.forEach((t, k) => pages.push({ label: `雑談: ${p.name} ${k + 1}`, note: '探索でも、このまま使える', lines: t.map(st) }));
  pages.push({ label: '手がかり', note: '1・2段階目と、後半戦の決定的な手がかり', lines: HUB_ITEMS.map((x) => item(`${x.name}（${x.stage === 3 ? '決定的' : `${x.stage}段階目`}）`, x.text)) });
  for (const x of HUB_ITEMS) if (HUB_HIT[x.id]) pages.push({ label: `渡す（当たり）: ${x.name}`, note: 'いまは、渡すとその場で気づく。法廷パロでは、この説明は討論の推理へ移る', lines: HUB_HIT[x.id].map(st) });
  pages.push({ label: '渡す（外れ）', lines: Object.values(HUB_MISS).flat().map(st) });
  pages.push({ label: 'やにかわに渡す', lines: HUB_ALL.map(st) });
  pages.push({ label: '後半戦の入り', lines: HUB_SECOND_START.map(st) });
  for (const x of HUB_ITEMS) if (HUB_FINAL[x.id]) pages.push({ label: `後半戦（当たり）: ${x.name}`, lines: HUB_FINAL[x.id].map(st) });
  pages.push({ label: '後半戦（もう少し）', lines: Object.values(HUB_NEAR).flat().map(st) });
  return {
    kind: 'text',
    part: '参考',
    status: '参考',
    name: '参考: いまのリビングの画面',
    about: 'いまのゲームの、育てるパート（src/game/hub.ts。手がかりを渡すと、その場で気づく）。法廷パロでは、探索1・探索2に置きかわる。雑談は、探索でもそのまま使える。',
    pages,
  };
}

export const TEXT_SECTIONS: TextSection[] = [
  exploreSection(EXPLORE1, '2章 カフェ', '1章のあと、やにかわの「扉から入れて、閉めただけ」を崩すための探索（下書き）。館を調べて手がかりを集め、討論1の前に探偵へ渡す。渡しても、その場では気づかない（気づくのは討論）。いまのリビングの画面（前半戦）に置きかわる。'),
  debate1Section(),
  fixSection('2章 ボタン'),
  fixSection('2章 確定'),
  exploreSection(EXPLORE2, '2章 ケーキの箱', '2章のあと、討論2（/debate/）の前の探索（下書き）。討論2の論点2〜5で探偵が使うもの（rounds.ts の HELD）を集めて渡す。いまのリビングの画面（後半戦）に置きかわる。'),
  debate2Section(),
  endingSection(),
  hubSection(),
];
