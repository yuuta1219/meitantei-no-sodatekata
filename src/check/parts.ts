/**
 * 確認ページ（/check/）の、討論1・2（文字だけ）。ゲームの決まり（src/debate/rounds.ts）を、ここで実際に動かして、流れる順に並べる。
 * 正解の道・3回まちがえた道・渡しまちがい・結末。赤い言葉の正解／はずれ、立ち絵の差分、声も、ゲームと同じ決め方。セリフを直すと、すぐ出る。
 * 12/21 本人「直す案とかだと意味わからないから、完全バージョンを」: 直す案・つなぎの案・参考のページはやめて、ゲームで流れる形だけにした
 */
import { CARDS, NAME, WIN_BASE, WIN_LED, WIN_OWN, type Line } from '../debate/data';
import { FACE_LABEL, faceOf } from '../debate/faces';
import { D1_END } from '../debate/debate1';
import { DECOY_REPLY } from '../debate/decoys';
import { DEBATES, LOST_OPEN, MAX_MISS, RETRY_TEXT, YANI_WIN, clickRed, give, lapEnd, newGame, type DebateId, type GState, type Stmt } from '../debate/rounds';
import { voiceKey } from '../story/voiceKey';
import voiceList from '../story/voices.json';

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
const fromStmt = (x: Stmt, draft = false): TextLine => {
  const f = faceOf(x.who, x.text, { red: !!x.red });
  const key = voiceKey(x.who, x.text);
  return { who: x.who, text: x.text, kind: 'say', voice: draft && !VOICES.has(key) ? null : key, face: f ? FACE_LABEL[f] : undefined, red: x.red ? { phrase: x.red.phrase, ok: x.red.weak } : undefined, comments: x.comments };
};
const fx = (text: string): TextLine => ({ who: '', text, kind: 'fx', voice: null });
const lines = (ls: Line[]) => ls.map((l) => fromLine(l));

/** ls の中で、mark（同じもの）が始まるところより前だけ */
const before = (ls: Line[], mark: Line | undefined) => {
  const i = mark ? ls.indexOf(mark) : -1;
  return i < 0 ? ls : ls.slice(0, i);
};

// ================================================================ 討論（決まりを動かして作る）
function debateSection(id: DebateId): TextSection {
  const D = DEBATES[id];
  const ROUNDS = D.rounds;
  const pages: TextPage[] = [];
  const answerOf = (i: number) => ROUNDS[i].loop.find((x) => x.red?.weak)!.red!.id;
  const decoyOf = (i: number) => ROUNDS[i].loop.find((x) => x.red && !x.red.weak)!.red!.id;
  const prep = id === 'd1' ? '探索1' : '探索2';
  // 小さな討論（dn。1章の夕食「にんじん消失事件」）も、練習の討論と同じく、まちがえても終わらない
  const practice = !!D.practice || !!D.mini;
  /** 最後の討論（真エンド「三人の答え」）。まちがえても終わらない・探索で渡せていない論点はない（3人とも真の探偵のときだけ来る） */
  const final = !!D.final;
  /** 左上に出る論点の番号（つづき＝twist と、語り＝speech は数えない） */
  const noOf = (i: number) => ROUNDS.slice(0, i + 1).filter((x) => !x.twist && x.mode !== 'speech').length;
  // 全部正解で進めたときの状態（論点ごとに、その始まりから、まちがえた道もためす）
  let s: GState = newGame([], id).s;
  pages.push({ label: '始まり', note: '討論が始まるとき', lines: lines(newGame([], id).lines) });

  ROUNDS.forEach((r, i) => {
    const next = ROUNDS[i + 1]?.intro[0] ?? (practice || final ? D.end?.[0] : id === 'd1' ? D1_END[0] : WIN_BASE[0]);
    // 最後の討論の語り（氷室が笑いながら、ぜんぶ話す）: 押すところはなく、1周したら終わり
    if (r.mode === 'speech') {
      pages.push({ label: '語り 入り', note: '言い訳が、ぜんぶくずれたあと（ここから曲が himuro-laugh、うしろに氷室の一枚絵）', lines: lines(r.intro) });
      pages.push({ label: '語り', note: '押すところのない、流れる文字。1周したら終わり', lines: r.loop.map((x) => fromStmt(x)) });
      return;
    }
    const t = final ? `論点${noOf(i)}${r.twist ? 'のつづき' : ''}「${r.title}」` : `論点${i + 1}「${r.title}」`;
    if (i > 0) pages.push({ label: `${t} 入り`, note: 'ひとつ前の論点がくずれたあと', lines: lines(r.intro) });
    pages.push({ label: `${t} 会話`, note: '1周するまで、流れる文字でくり返す。赤い言葉を押す', lines: r.loop.map((x) => fromStmt(x)) });

    // 正解の言葉を押す
    let st = clickRed(s, answerOf(i));
    let out: TextLine[] = [];
    if (r.mode === 'himuro') {
      out = [...lines(st.lines), fx(`（氷室の手持ちから、渡すものを選ぶ: ${st.s.hand.map((c) => CARDS[c].title).join('／')}。正解は「${CARDS[r.answers[0]].title}」）`)];
      const g = give(st.s, r.answers[0]);
      out.push(...lines(before(g.lines, next)));
      st = g;
    } else if (r.mode === 'self') {
      out = [fx(`（押すだけで、${NAME[r.by]}が自分で気づく）`), ...lines(before(st.lines, next))];
    } else {
      out = [fx(`（${prep}で、${NAME[r.by]}が「${CARDS[r.answers[0]].title}」を手に入れていれば、押しただけで気づく。いなければ、下の「渡せていない」の流れ）`), ...lines(before(st.lines, next))];
    }
    const note = practice
      ? r.mode === 'himuro'
        ? '正しい言葉 → やにかわが「録画あるかな？」→ 氷室が記録を見せる'
        : '正しい言葉を押すだけで、やにかわが気づく'
      : r.mode === 'himuro'
        ? '氷室の論点: 正しい言葉 → 氷室のヒント → 探偵が詰まる → 渡す'
        : '探偵の論点: 正しい言葉を押すだけ';
    pages.push({ label: `${t} 正解`, note, lines: out });

    // ハズレの赤い言葉ごとのやりとり（decoys.ts。12/23 本人「ハズレ回答は面白いやり取り」）
    const decoyLines = r.loop.filter((x) => x.red && !x.red.weak).flatMap((x) => [fx(`── 「${x.red!.phrase}」を押す（${x.who}）`), ...lines(DECOY_REPLY[x.red!.id] ?? [])]);
    if (decoyLines.length) pages.push({ label: `${t} はずれ`, note: 'はずれの赤い言葉（本当のこと・崩す手がかりのない言葉）を押したとき（言葉ごとのやりとり）', lines: decoyLines });

    // 3回まちがえる（氷室が言ってしまう）。練習の討論・最後の討論は、まちがえても終わらないので無い
    if (!practice && !final) {
      let m = s;
      let ml: Line[] = [];
      for (let k = 0; k < MAX_MISS; k++) ({ s: m, lines: ml } = clickRed(m, decoyOf(i)));
      const from = ml.findIndex((l) => l.kind === 'sys');
      pages.push({ label: `${t} 3回まちがえた`, note: '氷室が自分で言ってしまって、次の論点へ', lines: lines(before(ml.slice(Math.max(0, from)), next)) });
    }

    // 探索で渡せていない（12/21 本人: はじめに特別な演出 → 赤い言葉なしで1周 → 氷室が言ってしまう）
    if (r.mode === 'held' && r.by !== 'yanikawa' && !final) {
      const by = r.by;
      const ls: GState = structuredClone(s);
      ls.held = { ...ls.held, [by]: ls.held[by].filter((x) => !r.answers.includes(x)) };
      pages.push({
        label: `${t} 渡せていない`,
        note: `${prep}で、${NAME[r.by]}が「${CARDS[r.answers[0]].title}」を手に入れていないとき`,
        lines: [...lines(LOST_OPEN), fx('（会話は、赤い言葉なしで1周流れる。押せない）'), ...lines(before(lapEnd(ls).lines, next))],
      });
    }

    // 氷室の論点の、渡しまちがい
    if (r.mode === 'himuro') {
      const waiting = clickRed(s, answerOf(i)).s;
      const ws: TextLine[] = [];
      for (const c of waiting.hand.filter((x) => !r.answers.includes(x))) ws.push(fx(`── 「${CARDS[c].title}」を渡す`), ...lines(give(waiting, c).lines));
      pages.push({ label: `${t} 渡しまちがい`, note: practice ? 'やにかわが、ひとこと返す。何回まちがえても、選びなおせる' : '渡すたびに1回のまちがい。やにかわのひとことは、まちがいの回数で順に変わる', lines: ws });
    }
    s = st.s;
  });

  // 小さな討論「にんじん消失事件」（12/25。1章の夕食。ep1 プロローグ ページ19 のあと → ページ20 から）
  if (id === 'dn') {
    pages.push({ label: '1周しても、気づけない', note: '氷室の窓（押すと、もう一度）', lines: RETRY_TEXT.map((text) => fromLine({ who: '氷室', kind: 'inner', text })) });
    return {
      kind: 'text',
      part: '討論',
      status: '遊べる',
      name: '小さな討論「にんじん消失事件」',
      after: 'プロローグ',
      about:
        '/debate/?d=n か __dev.go(\'dn\') で遊べる（12/25 本人「食事シーンを入れかえて、にんじん消失事件」「笑える系」）。ゲームではじめての討論。1章の夕食で、ふたを開けると、やにかわの皿にだけにんじんがない（ep1 プロローグ ページ19）→ この討論 → ページ20（にんじんの一枚絵。雨宮「うさぎなのに」→ やにかわ「……決めつけは、よくないね」）へ。本当は、にんじんがきらいなやにかわが、夕食の前に自分で取った（自由行動の地図で、食堂の前にやにかわが立っている）。霧生が、ふたの取っ手の白い毛で気づく。配信していない時間なので、コメント欄・アンケートは出さない。ゲームオーバーなし。決まり（rounds.ts の DEBATES.dn、データは debaten.ts）を動かして、流れる順に並べている。',
      pages,
    };
  }

  // 練習の討論（1章のまん中。ページ42〜58 のかわり）
  if (practice) {
    pages.push({ label: '終わり → 1章 ページ59 へ', note: '3つともくずれたとき（黒田が、覆面は自分だと認める）', lines: lines(D.end ?? []) });
    if (D.retry) pages.push({ label: '1周しても、気づけない', note: 'やにかわの窓（押すと、討論をもう一度）', lines: D.retry.text.map((text) => fromLine({ who: D.retry!.who, text })) });
    return {
      kind: 'text',
      part: '討論',
      status: '遊べる',
      name: '練習の討論「やにかわの推理」',
      after: '1章',
      about: '/debate/?d=0 で遊べる。ゲームの1章は、ページ42〜58 を紙芝居ではなく、この討論で遊ぶ（12/22 本人が文を直して、本編に入れた）。プレイヤーは氷室のまま、やにかわに記録を見せて推理を手伝う。ゲームオーバーなし。決まり（rounds.ts の DEBATES.d0、データは debate0.ts）を動かして、流れる順に並べている。',
      pages,
    };
  }

  // 最後の討論（真エンド。ページ47〜60 のかわり）
  if (final) {
    const END_NOTE: Record<string, [string, string]> = {
      d3: ['終わり → 紙芝居（ページ62「霧生さんは、もう、廊下へ歩きだしていた。」）へ', '笑う氷室のカットイン → 霧生が立ち上がって「見ただけです。さわった人は、いません」まで。結果の画面は出さずに、そのまま紙芝居へ'],
      d4: ['終わり → 紙芝居（ページ25 やにかわ「……スタッフだったんだね」）へ', '雨宮のカットイン「犯人は、あなたですね」→ ポケットの合鍵。結果の画面は出さずに、そのまま紙芝居へ'],
      d5: ['終わり → 紙芝居（ページ37 氷室「金庫に、3年前の映像があります」）へ', '「妹さん、ですか」「はい」。結果の画面は出さずに、そのまま紙芝居へ'],
    };
    const [endLabel, endNote] = END_NOTE[id] ?? ['終わり', ''];
    pages.push({ label: endLabel, note: endNote, lines: lines(D.end ?? []) });
    if (D.retry) pages.push({ label: '1周しても、気づけない', note: '氷室の窓（押すと、もう一度、言い訳をする）', lines: D.retry.text.map((text) => fromLine({ who: D.retry!.who, text, kind: 'inner' })) });
    const ABOUT: Record<string, string> = {
      d3: '/debate/?d=3 か /play/?go=true で遊べる（12/23 本人「最後は氷室はちゃんと言い訳するけど、持ってるはずのアイテムで論破する感じで、さいごの ED も討論バトルにしたい」）。真エンドの紙芝居 ページ46 のあと、ページ47〜62（霧生「見ただけです。さわった人は、いません」まで）のかわりに遊ぶ。わたし（氷室）の言い訳の中の、うその赤い言葉を押すと、手がかりを持っている探偵が論破する。最後の論点だけ、月城が論破したと思った瞬間に、わたしのカットインがはね返し、そのつづきを3人の決定撃でくずす。そのあと笑いながら、ぜんぶ話す（ページ53〜60 の文のまま。コメントは氷室への反応だけ）。アンケートは「氷室が犯人だと思う？」。ゲームオーバーなし。決まり（rounds.ts の DEBATES.d3、データは debate3.ts）を動かして、流れる順に並べている。',
      d4: '/debate/?d=4 で遊べる（12/23 本人「ほかの ED もつくっておk。こんな感じでよろ。雨宮・月城だけかな」）。雨宮の答えの紙芝居 ページ18 のあと、ページ19〜24 のかわりに遊ぶ。わたしの言い訳（真エンドの討論と同じ文）を、雨宮が 2階の廊下の記録・全員の靴 でくずして、カットイン「犯人は、あなたですね」→ ポケットの合鍵。「なぜ」は、だれにも届かないまま。決まり（DEBATES.d4、データは debate4.ts）。',
      d5: '/debate/?d=5 で遊べる（12/23 本人「ほかの ED もつくっておk」）。月城の答えの紙芝居 ページ32 のあと、ページ33〜36 のかわりに遊ぶ。わたしの言い訳を、月城が 3年前の切り抜き・企画ノート・応募書類 でくずして、かばんの写真 →「妹さん、ですか」。「どうやって」は、だれにも聞かれないまま。決まり（DEBATES.d5、データは debate5.ts）。',
    };
    return {
      kind: 'text',
      part: '討論',
      status: '遊べる',
      name: `最後の討論「${D.heading}」`,
      after: `エンディング ${D.heading}`,
      about: ABOUT[id] ?? '',
      pages,
    };
  }

  if (id === 'd1') {
    pages.push({ label: '終わり → 2章 ボタンへ', note: '2つともくずれたとき', lines: lines(D1_END) });
    return {
      kind: 'text',
      part: '討論',
      status: '遊べる',
      name: '討論1「地下の密室」',
      after: '2章 カフェ',
      about: '/debate/?d=1 で遊べる。1章でやにかわが言った「扉から入れて、閉めただけ」（ep1 1章 ページ64）を、論点2つで崩す、はじめての討論。崩れると「扉のほかの入り口」→ 2章 ボタンの頭（氷室「見ていただきたい記録があります」）につながる。決まり（rounds.ts の DEBATES.d1、データは debate1.ts）を動かして、流れる順に並べている。',
      pages,
    };
  }

  // 共通
  pages.push({ label: 'やにかわの勝ちほこり', note: '渡しまちがいのあと（まちがいの回数で順に）', lines: lines(YANI_WIN) });
  pages.push({ label: '1周しても、だれも気づかない', note: '氷室のチャットの窓（押すと、討論をもう一度）', lines: RETRY_TEXT.map((text) => fromLine({ who: '氷室', kind: 'inner', text })) });

  // 結末
  pages.push({ label: '勝ち（真の探偵が3人）', note: '討論1・2で、3人とも自分の論点を全部自分で気づき、探索でエンディングの手がかりも手に入れた → 真エンド（三人の答え）', lines: lines([...WIN_BASE, ...WIN_OWN]) });
  pages.push({ label: '勝ち（真の探偵が1〜2人）', note: '→「真実を、まかせる」で1人えらぶ → その人のエンディング', lines: lines([...WIN_BASE, ...WIN_LED]) });
  // 真の探偵が0人（論点1・2・5を3回まちがえて、3・4は正解）
  let w = newGame([], 'd2').s;
  let wl: Line[] = [];
  ROUNDS.forEach((_, i) => {
    if (w.result) return;
    if (i === 0 || i === 1 || i === 4) for (let k = 0; k < MAX_MISS; k++) ({ s: w, lines: wl } = clickRed(w, decoyOf(i)));
    else {
      ({ s: w, lines: wl } = clickRed(w, answerOf(i)));
      if (w.awaiting) ({ s: w, lines: wl } = give(w, ROUNDS[i].answers[0]));
    }
  });
  const crack = wl.findIndex((l) => l.kind === 'crack' && l.text.startsWith('やにかわの説は'));
  pages.push({ label: '失敗（真の探偵が0人）', note: 'やにかわの説はくずれたが、氷室があやしまれる → バッドエンド（船）', lines: lines(crack >= 0 ? wl.slice(crack) : []) });

  return {
    kind: 'text',
    part: '討論',
    status: '遊べる',
    name: '討論2「やにかわの説を崩す」',
    after: '2章 ケーキの箱',
    about: '/debate/ の試作（遊べる）。2章 ボタンでやにかわが言いなおした説を、論点5つで崩す。ゲームの決まり（src/debate/rounds.ts）をここで動かして、流れる順に並べている。赤い言葉の「正解」「はずれ」、立ち絵の差分、声も、ゲームと同じ決め方。',
    pages,
  };
}

/** 練習の討論・討論1・2（探索は、紙芝居と同じく絵つきで、check/main.tsx で出す） */
export const TEXT_SECTIONS: TextSection[] = [debateSection('dn'), debateSection('d0'), debateSection('d1'), debateSection('d2'), debateSection('d3'), debateSection('d4'), debateSection('d5')];
