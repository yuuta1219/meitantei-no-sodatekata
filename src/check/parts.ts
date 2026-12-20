/**
 * 確認ページ（/check/）の「文字だけ」の部分（12/21 本人: 「討論の仕組み＋探索パートも作る想定で、/check をまとめて。ほかの部分もこの法廷パロに変えると思うので、それを考えて。文章だけ」）。
 * ゲームの流れ: 紙芝居（story/ep1.txt。絵と声つきで、いままでどおり）→ 探索（討論の前に、手がかりを集めて探偵に渡す。まだ無い）→ 討論（/debate/）
 *
 * - 討論: ゲームの決まり（src/debate/rounds.ts）を、ここで実際に動かして、流れる順番のとおりに並べる。セリフを直すと、すぐここにも出る
 * - 探索（仮）: いまのリビングの画面（src/game/hub.ts）の文。法廷パロでは、探索パートに作りかえる。いちばん上に「討論の前に、探偵に渡しておくもの」（rounds.ts の HELD）
 * 法廷パロの部分がふえたら、TEXT_SECTIONS に足す（討論がもう1つできたら、debateSection をその話の決まりで呼ぶ）。
 */
import { CARDS, LOSE_TIME, NAME, WIN_BASE, WIN_LED, WIN_OWN, type Line } from '../debate/data';
import { FACE_LABEL, faceOf } from '../debate/faces';
import { DECOY, HAND, HELD, MAX_MISS, RETRY_TEXT, ROUNDS, YANI_WIN, clickRed, give, newGame, type GState, type Stmt } from '../debate/rounds';
import { HUB_ALL, HUB_FINAL, HUB_HIT, HUB_ITEMS, HUB_MISS, HUB_NEAR, HUB_PEOPLE, HUB_SECOND_START } from '../game/hub';
import type { StoryLine } from '../story/script';
import { voiceKey } from '../story/voiceKey';

export interface TextLine {
  /** 話す人（'' = 地の文・演出） */
  who: string;
  text: string;
  /** say・inner（心の声）・sys（地の文）・record（記録）・crack（くずれた）・cutin（カットイン）・fx（演出）・item（手がかり） */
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
  lines: TextLine[];
}
export interface TextSection {
  kind: 'text';
  group: string;
  name: string;
  /** このパートの説明（一覧のいちばん上に出す） */
  about: string;
  pages: TextPage[];
}

const SILENT = /^[…・。、！？!?\s]+$/;

/** 討論のセリフ1行 → 確認ページの1行。声と立ち絵の決め方は、/debate/ と同じ */
function fromLine(l: Line): TextLine {
  if (l.kind === 'bind') return { who: '', text: '赤い糸が四方から飛んできて、押したセリフの赤い言葉に巻きつく', kind: 'fx', voice: null };
  if (l.kind === 'unbind') return { who: '', text: '糸がほどけて、セリフが1文字ずつ砕け散る → 0.2秒ほどでカットイン', kind: 'fx', voice: null };
  // good = 推理の決め手の行（ゲームでは、チャイムが鳴る）。ふつうのセリフとして出す
  const kind = !l.kind || l.kind === 'good' ? 'say' : l.kind;
  const who = kind === 'inner' ? '氷室' : l.who;
  const silent = !who || kind === 'sys' || kind === 'record' || kind === 'crack' || SILENT.test(l.text);
  const f = kind === 'cutin' ? 'cutin' : who ? faceOf(who, l.text, { kind }) : '';
  return { who: l.who, text: l.text, kind, voice: silent ? null : voiceKey(who, l.text), face: f ? FACE_LABEL[f] : undefined, comments: l.comments };
}
const fromStmt = (x: Stmt): TextLine => {
  const f = faceOf(x.who, x.text, { red: !!x.red });
  return { who: x.who, text: x.text, kind: 'say', voice: voiceKey(x.who, x.text), face: f ? FACE_LABEL[f] : undefined, red: x.red ? { phrase: x.red.phrase, ok: x.red.weak } : undefined, comments: x.comments };
};
const fx = (text: string): TextLine => ({ who: '', text, kind: 'fx', voice: null });
const lines = (ls: Line[]) => ls.map(fromLine);

/** ls の中で、mark（同じもの）が始まるところより前だけ */
const before = (ls: Line[], mark: Line | undefined) => {
  const i = mark ? ls.indexOf(mark) : -1;
  return i < 0 ? ls : ls.slice(0, i);
};

/** 討論「やにかわの説を崩す」（/debate/）。正解の道・3回まちがえた道・渡しまちがい・結末を、決まりを動かして作る */
function debateSection(): TextSection {
  const pages: TextPage[] = [];
  const answerOf = (i: number) => ROUNDS[i].loop.find((x) => x.red?.weak)!.red!.id;
  const decoyOf = (i: number) => ROUNDS[i].loop.find((x) => x.red && !x.red.weak)!.red!.id;
  // 全部正解で進めたときの状態（論点ごとに、その始まりから、まちがえた道もためす）
  let s: GState = newGame().s;
  pages.push({ label: '始まり', note: '討論が始まるとき', lines: lines(newGame().lines) });

  ROUNDS.forEach((r, i) => {
    const next = ROUNDS[i + 1]?.intro[0] ?? WIN_BASE[0];
    const t = `論点${i + 1}「${r.title}」`;
    if (i > 0) pages.push({ label: `${t} 入り`, note: 'ひとつ前の論点がくずれたあと', lines: lines(r.intro) });
    pages.push({ label: `${t} 会話`, note: '1周するまで、流れる文字でくり返す。赤い言葉を押す', lines: r.loop.map(fromStmt) });

    // 正解の言葉を押す
    let st = clickRed(s, answerOf(i));
    let out: TextLine[] = [];
    if (r.mode === 'himuro') {
      out = [...lines(st.lines), fx(`（氷室の手持ちから、渡すものを選ぶ: ${HAND.map((c) => CARDS[c].title).join('／')}。正解は「${CARDS[r.answers[0]].title}」）`)];
      const g = give(st.s, r.answers[0]);
      out.push(...lines(before(g.lines, next)));
      st = g;
    } else {
      out = [fx(`（${NAME[r.by]}が「${CARDS[r.answers[0]].title}」を持っていれば、押しただけで気づく。持っていなければ、何も起きない）`), ...lines(before(st.lines, next))];
    }
    pages.push({ label: `${t} 正解`, note: r.mode === 'himuro' ? '氷室の論点: 正しい言葉 → 氷室のヒント → 探偵が詰まる → 渡す' : '探偵の論点: 正しい言葉を押すだけ', lines: out });

    // 3回まちがえる（氷室が言ってしまう）
    let m = s;
    let ml: Line[] = [];
    for (let k = 0; k < MAX_MISS; k++) {
      const x = clickRed(m, decoyOf(i));
      ml = x.lines;
      m = x.s;
    }
    const from = ml.findIndex((l) => l.kind === 'sys');
    pages.push({ label: `${t} 3回まちがえた`, note: '氷室が自分で言ってしまって、次の論点へ', lines: lines(before(ml.slice(Math.max(0, from)), next)) });

    // 氷室の論点の、渡しまちがい
    if (r.mode === 'himuro') {
      const waiting = clickRed(s, answerOf(i)).s;
      const ws: TextLine[] = [];
      for (const c of HAND.filter((x) => !r.answers.includes(x))) {
        ws.push(fx(`── 「${CARDS[c].title}」を渡す`));
        ws.push(...lines(give(waiting, c).lines));
      }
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
    group: '討論',
    name: '討論「やにかわの説を崩す」',
    about: '/debate/ の試作。論点5つ。ゲームの決まり（src/debate/rounds.ts）をここで動かして、流れる順に並べている。赤い言葉の「正解」「はずれ」、立ち絵の差分、声も、ゲームと同じ決め方。',
    pages,
  };
}

/** いまのリビングの画面の文（仮）。法廷パロでは、探索パートに作りかえる */
function exploreSection(): TextSection {
  const st = (l: StoryLine): TextLine => ({ who: l.who ?? '', text: l.text, kind: l.who ? 'say' : 'sys', voice: null });
  const item = (name: string, text: string): TextLine => ({ who: name, text: text.replace(/\n/g, ' '), kind: 'item', voice: null });
  const pages: TextPage[] = [];
  // 討論とのつなぎ目: 討論の前に、探偵に渡せていないといけないもの
  pages.push({
    label: '討論の前に、探偵に渡しておくもの',
    note: '討論の論点2〜5で使う（rounds.ts の HELD）。渡せていないと、正しい言葉を押しても何も起きない',
    lines: Object.entries(HELD).flatMap(([d, cs]) => cs.map((c) => item(`${NAME[d]} ← ${CARDS[c].title}`, CARDS[c].text))),
  });
  pages.push({
    label: '氷室の手持ち（討論の論点1で渡す）',
    note: '正解は1つ。ほかは、はずれ',
    lines: HAND.map((c) => item(CARDS[c].title, CARDS[c].text)),
  });
  for (const p of HUB_PEOPLE) p.talks.forEach((t, k) => pages.push({ label: `雑談: ${p.name} ${k + 1}`, note: 'リビングで、その人を押す', lines: t.map(st) }));
  pages.push({ label: '手がかり（いまのリビングの画面）', note: '1・2段階目と、後半戦の決定的な手がかり', lines: HUB_ITEMS.map((x) => item(`${x.name}（${x.stage === 3 ? '決定的' : `${x.stage}段階目`}）`, x.text)) });
  for (const x of HUB_ITEMS) if (HUB_HIT[x.id]) pages.push({ label: `渡す（当たり）: ${x.name}`, note: '得意な人に渡したとき', lines: HUB_HIT[x.id].map(st) });
  pages.push({ label: '渡す（外れ）', note: '得意でない人に渡したとき', lines: Object.values(HUB_MISS).flat().map(st) });
  pages.push({ label: 'やにかわに渡す', note: '全員での会話', lines: HUB_ALL.map(st) });
  pages.push({ label: '後半戦の入り', lines: HUB_SECOND_START.map(st) });
  for (const x of HUB_ITEMS) if (HUB_FINAL[x.id]) pages.push({ label: `後半戦（当たり）: ${x.name}`, lines: HUB_FINAL[x.id].map(st) });
  pages.push({ label: '後半戦（もう少し）', note: '得意は合うが、まだそろっていない', lines: Object.values(HUB_NEAR).flat().map(st) });
  return {
    kind: 'text',
    group: '探索（仮）',
    name: '探索（いまのリビングの画面）',
    about: '探索パートはまだ無い。いまは、リビングの画面（src/game/hub.ts）の文を仮に並べている（どれも、みこの案。声も無い）。法廷パロでは、ここで手がかりを集めて、討論の前に探偵へ渡す。いちばん上の2ページが、討論とのつなぎ目。',
    pages,
  };
}

export const TEXT_SECTIONS: TextSection[] = [exploreSection(), debateSection()];
