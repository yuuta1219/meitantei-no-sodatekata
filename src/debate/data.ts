/**
 * 討論パートの試作（/debate/）の中身。決まりは engine.ts、画面は main.tsx。
 *
 * 場面: 2章で黒田が物置ごしにドッキリを告白したあと（23:00 のリビング）。やにかわの黒田犯人説を崩す、第2回の討論。
 * 事実は、いまの台本（story/ep1.txt）に合わせた。台本にないもので、みこが足した前提（案）:
 *   - 予約の記録: 配信の管理画面に「20:05 に予約」が残っている。予約した離れのパソコンは、ミナトの指でしかひらかない
 *   - 2階の廊下のカメラ: 黒田は 20:00 に控室に入り、20:52 まで出ていない（台本では「雨宮と黒田も、階段をおりてきた」が 20:50 すぎ）
 *   - 1時に、やにかわが「まとめの配信」をする（討論のしめきり）
 * 文は、どれも仮（みこの案）。声は、まだない。
 */

export type Det = 'kiryu' | 'kamishiro' | 'tsukishiro';
export type Who = Det | 'yanikawa';
export type Phase = 'A' | 'B' | 'C' | 'D';
/** どうやって気づいたか。self = 見守っていたら自分から／ask = 氷室に聞かれて／comment = 視聴者のコメントから／relay = ほかの探偵の推理を引き継いで／hand = 氷室が証拠を見せて */
export type Via = 'self' | 'ask' | 'comment' | 'relay' | 'hand';
export type CardKind = 'evidence' | 'record' | 'word' | 'claim' | 'reason' | 'comment';

export interface Card {
  id: string;
  kind: CardKind;
  title: string;
  text: string;
  img?: string;
  by?: Who;
  /** 記録の上に重ねる札（カメラの名前と時刻） */
  stamp?: string;
}

export interface Line {
  who: string;
  text: string;
  /** 強調する言葉（text の中の一部） */
  hl?: string;
  /** このセリフの強調部分を押すと、手もとにとっておける発言カード */
  claim?: string;
  kind?: 'say' | 'inner' | 'sys' | 'crack' | 'good' | 'record';
  /** このセリフが出たときに、コメント欄に流す */
  comments?: string[];
  img?: string;
  stamp?: string;
  sfx?: string;
}

/** 視聴者。足すと 100 */
export interface Op {
  kuroda: number;
  fan: number;
  unsure: number;
  evidence: number;
  himuro: number;
}

export const DETS: Det[] = ['kiryu', 'kamishiro', 'tsukishiro'];
export const PEOPLE: Who[] = ['yanikawa', 'kiryu', 'kamishiro', 'tsukishiro'];
export const NAME: Record<string, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城', yanikawa: 'やにかわ' };
/** 氷室からの呼び方 */
export const CALL: Record<Who, string> = { kiryu: '霧生さん', kamishiro: '雨宮くん', tsukishiro: '月城さん', yanikawa: 'やにかわさん' };
export const SPRITE: Record<Who, string> = { kiryu: 'kiryu', kamishiro: 'kamishiro', tsukishiro: 'tsukishiro', yanikawa: 'yanikawa' };

export const OP_LABEL: Record<keyof Op, string> = {
  kuroda: '黒田が犯人',
  fan: 'やにかわ推し',
  unsure: 'まだわからない',
  evidence: '証拠を出せ',
  himuro: 'スタッフがあやしい',
};

// ---------------------------------------------------------------- カード
export const CARDS: Record<string, Card> = {
  // ---- アーカイブ（氷室が画面の横の機械で流す）
  E6: {
    id: 'E6',
    kind: 'record',
    title: '録画の配信（最後の1分）',
    img: 'story/ep1/cg-hit.jpg',
    stamp: '録画の配信　21:40',
    text: '21:40 の場面。ミナトさんのうしろに覆面の人が立ち、うでをふりおろす。\nミナトさんが画面の下にしずんで、配信が切れる。覆面は黒田さん（「ふりだった」と言っている）。',
  },
  E1: {
    id: 'E1',
    kind: 'record',
    title: '配信の予約の記録',
    img: 'story/bg/stream.jpg',
    stamp: '配信の管理画面　予約した時刻 20:05',
    text: '配信の管理画面。今夜21時の配信を予約した記録。\n予約したのは、離れのパソコン（ミナトさんの指でしかひらかない）。予約した時刻は、20:05。',
  },
  E2: {
    id: 'E2',
    kind: 'record',
    title: '2階の廊下のカメラ（20時から）',
    img: 'story/c1/cg-cctv.jpg',
    stamp: '2F 廊下　20:00 → 20:52',
    text: '20:00、黒田さんが自分の控室に入る。黒田さんの部屋のドアは、そのあと 20:52 まで開かない。\n（やにかわさんは、20時のところで見るのをやめていた）',
  },
  E8: {
    id: 'E8',
    kind: 'record',
    title: '1階の廊下のカメラ（21:56）',
    img: 'story/c2/cg-cctv-button.jpg',
    stamp: '1F 廊下　21:56',
    text: '21:56。離れへ向かう6人のいちばんうしろで、黒田さんが壁のボタンを押す。\nボタンは、押すと赤い雨が降って離れの床が開き、はなすと床が閉まる。',
  },
  // ---- はじめから手もとにある
  E3: {
    id: 'E3',
    kind: 'evidence',
    title: '離れの床の血のしみ',
    img: 'story/c1/cg-bloodstain.jpg',
    text: 'スタジオの床のまん中に残った、血のしみ。\n床が開くところで、片がわだけ、まっすぐ切れている。',
  },
  E4: {
    id: 'E4',
    kind: 'evidence',
    title: '黒田の4台目のスマホ',
    img: 'story/c1/cg-phone.jpg',
    text: '配信でミナトさんが読んだコメントが、時刻つきでならんでいる。\n21:00〜21:40、黒田さんはリビングで、これを打っていた。「ミナトにわたされた」と言っている。',
  },
  E5: {
    id: 'E5',
    kind: 'word',
    title: '黒田「ミナトは。あいつ、起きたか」',
    img: 'story/bg/storage.jpg',
    text: '物置のドアごしに、黒田さんが聞いたこと。\n「穴は、見たのか」「ミナトは。あいつ、起きたか」',
  },
  E7: {
    id: 'E7',
    kind: 'evidence',
    title: '黒田の昔の切り抜き動画',
    img: 'item/clip.jpg',
    text: 'むかし、黒田さんが作った動画。\n人の動画を切り抜いて、燃やしていたころのもの。',
  },
  // ---- やにかわの発言（強調された言葉を押すと、とっておける）
  S1: { id: 'S1', kind: 'claim', title: '「撮影のときに、殺された」', text: 'やにかわ「ミナトくんは、19時からの撮影のときに、殺されたんだよ」', by: 'yanikawa' },
  S2: { id: 'S2', kind: 'claim', title: '「ミナトくんの指で、予約した」', text: 'やにかわ「黒田くんが、ミナトくんの指で、予約したんだね」', by: 'yanikawa' },
  S3: { id: 'S3', kind: 'claim', title: '「落ちたときに、死んだ」', text: 'やにかわ「黒田くんがボタンを押して、2メートル下へ落とした。落ちたときに、死んだんだよ」', by: 'yanikawa' },
  S4: { id: 'S4', kind: 'claim', title: '「下ろす係」', text: 'やにかわ「黒田くんは、下ろす係だったんだね。ドッキリなんて、黒田くんが言ってるだけだよ」', by: 'yanikawa' },
  // ---- 探偵が言った推理（ほかの人に引き継げる）
  N1: { id: 'N1', kind: 'reason', title: '20時5分、ミナトさんは生きていた', text: '霧生「20時5分、ミナトさんは生きていて、自分で予約をした」', by: 'kiryu' },
  N2: { id: 'N2', kind: 'reason', title: '20時5分、黒田さんは部屋の中', text: '雨宮「20時から20時52分まで、黒田さんのドアは一回も開いていない」', by: 'kamishiro' },
  N3: { id: 'N3', kind: 'reason', title: '落ちる前に、上で殴られた', text: '霧生「床が開く前から、血は流れていた。ミナトさんは、上で殴られている」', by: 'kiryu' },
  N4: { id: 'N4', kind: 'reason', title: '20時52分から、黒田さんはずっとリビング', text: '雨宮「20時52分からは、黒田さんはずっと、ぼくのとなりにいた」', by: 'kamishiro' },
  N5: { id: 'N5', kind: 'reason', title: '黒田さんは、ドッキリだと信じていた', text: '月城「黒田さんは、犯人の役をわたされていただけ」', by: 'tsukishiro' },
  // ---- 視聴者のコメント（流れてきたものを押すと、とっておける）
  Q1: { id: 'Q1', kind: 'comment', title: '予約配信なら、予約した時刻って記録に残るよね？', text: '' },
  Q3: { id: 'Q3', kind: 'comment', title: '黒田って20時からずっと部屋？ 2階のカメラ見た人いる？', text: '' },
  Q2: { id: 'Q2', kind: 'comment', title: '2メートル落ちて死ぬ？ 落ちた傷と殴られた傷ってちがくない？', text: '' },
  Q4: { id: 'Q4', kind: 'comment', title: '黒田、配信のあいだずっとリビングにいたじゃん', text: '' },
  Q5: { id: 'Q5', kind: 'comment', title: '共犯なら、カメラの前でボタン押す？', text: '' },
  QN1: { id: 'QN1', kind: 'comment', title: 'やにかわもアリバイなくね？', text: '' },
  QN2: { id: 'QN2', kind: 'comment', title: '黒田の顔がもう犯人', text: '' },
  QN3: { id: 'QN3', kind: 'comment', title: 'スタッフさんは何か知らないの？', text: '' },
};

export const RECORDS = ['E6', 'E1', 'E2', 'E8'];
export const START_HAND = ['E3', 'E4', 'E5', 'E7'];
/** 押すと拾えるコメント。phases のあいだだけ、phase に入ってから delay 分たつと流れはじめる */
export const COMMENT_CARDS: { id: string; phases: Phase[]; delay: number }[] = [
  { id: 'QN2', phases: ['A', 'B', 'C', 'D'], delay: 0 },
  { id: 'QN1', phases: ['A', 'B'], delay: 10 },
  { id: 'Q1', phases: ['A'], delay: 20 },
  { id: 'Q3', phases: ['B'], delay: 10 },
  { id: 'Q2', phases: ['C'], delay: 10 },
  { id: 'Q4', phases: ['C'], delay: 10 },
  { id: 'QN3', phases: ['C', 'D'], delay: 0 },
  { id: 'Q5', phases: ['D'], delay: 10 },
];

/** やにかわの説の柱。崩れるたびに、次の言いのがれが出てくる */
export const PILLARS: { id: string; claim: string; phase: Phase }[] = [
  { id: 'P1', claim: '撮影のときに、殺された', phase: 'A' },
  { id: 'P2', claim: '落ちたときに、死んだ', phase: 'C' },
  { id: 'P3', claim: '黒田くんは、下ろす係', phase: 'D' },
];

// ---------------------------------------------------------------- 推理（だれが、何をきっかけに、何に気づくか）
export interface Ctx {
  /** 推理が出る前に、場に出ていたもの */
  table: Set<string>;
  offered: string[];
  via: Via;
  phase: Phase;
}

export interface Insight {
  id: string;
  who: Det;
  label: string;
  /** 黒田犯人説を崩すのに要る推理 */
  chain?: boolean;
  /** 気づき（推理の手前）。自分からは言わない */
  obs?: boolean;
  /** 育ちに数えない（言いなおし・別の入口） */
  noGrow?: boolean;
  /** 言ったら手もとにふえる推理カード */
  card?: string;
  /** きっかけ。カードの id か、'ASK'（質問） */
  triggers: string[];
  /** 要るもの。小文字 = 推理、大文字 = 場に出ているカード。| は「どれか」 */
  needs?: string[];
  phases?: Phase[];
  skip?: string[];
  /** 言うと、場に出るカード（探偵が「見せてください」と言う） */
  reveal?: string[];
  /** いっしょに手に入る推理 */
  also?: (phase: Phase) => string[];
  lines: (c: Ctx) => Line[];
  /** やにかわの返し */
  yani?: (c: Ctx, got: Record<string, unknown>) => Line[];
  op?: Partial<Op> | ((p: Phase) => Partial<Op>);
  /** 推理の流れ（結果の画面）に書くこと。tone を変えたいとき */
  flow?: (c: Ctx) => { text: string; tone: 'good' | 'bad' | 'note' } | undefined;
}

const rec = (id: string): Line => ({ who: '', kind: 'record', text: CARDS[id].text, img: CARDS[id].img, stamp: CARDS[id].stamp });

const I3_LATE: Line[] = [
  { who: '霧生', text: 'やにかわさん。上の床の、血のしみを思い出してください' },
  { who: '霧生', text: 'しみは、床が開くところで、まっすぐ切れていました。床が開く前から、血は流れていたんです', hl: '床が開く前から' },
  {
    who: '霧生',
    text: '落ちてできた傷なら、上に血は残りません。ミナトさんは、落ちる前に、上で殴られています',
    kind: 'good',
    comments: ['たしかに', '上で殴られてる', 'じゃあ黒田は？', '霧生さん冷静'],
  },
];

export const INSIGHTS: Insight[] = [
  // ======== 霧生（しかけ・手順を見る）
  {
    id: 'i1',
    who: 'kiryu',
    label: '20時5分、ミナトさんは生きていた',
    chain: true,
    card: 'N1',
    triggers: ['E1', 'Q1'],
    reveal: ['E1'],
    lines: (c) => [
      ...(c.table.has('E1') || c.offered.includes('E1')
        ? []
        : [{ who: '霧生', text: '……そうですね。氷室さん、予約の記録は、出せますか' }, { who: '氷室', text: '……はい' }, rec('E1')]),
      { who: '霧生', text: '予約した時刻は、20時5分。撮影が終わって、黒田さんが離れを出たあとです', hl: '20時5分' },
      { who: '霧生', text: 'あのパソコンは、ミナトさんの指でしかひらきません' },
      { who: '霧生', text: '20時5分、ミナトさんは生きていて、自分で予約をした。そう見るのが、自然です', kind: 'good', comments: ['え', '20時5分？', '撮影のあとじゃん', 'ソース出た'] },
    ],
  },
  {
    id: 'o6',
    who: 'kiryu',
    label: '録画のミナトさんは、殴られるのを知っていた',
    obs: true,
    triggers: ['E6'],
    lines: () => [
      { who: '霧生', text: '殴られる前に、ミナトさんの肩が、少しだけ下がっています' },
      { who: '霧生', text: '来るとわかっている人の、かまえ方です' },
    ],
    yani: () => [{ who: 'やにかわ', text: '芝居だったのは、録画のところだけだね。本番は、そのあとだよ' }],
  },
  {
    id: 'i3',
    who: 'kiryu',
    label: '床が開く前から、血は流れていた',
    card: 'N3',
    triggers: ['E3', 'Q2'],
    phases: ['A', 'B', 'C'],
    also: (p) => (p === 'C' ? ['r3'] : []),
    lines: (c) =>
      c.phase === 'C'
        ? I3_LATE
        : [
            { who: '霧生', text: 'しみの片がわが、まっすぐ切れています。床が開くところで' },
            { who: '霧生', text: '床が開く前から、血は流れていた。ミナトさんは、上の部屋で殴られています' },
          ],
    yani: (c) => (c.phase === 'C' ? [] : [{ who: 'やにかわ', text: 'そうだね。撮影のときに、上で殴ったんだよ。黒田くんがね' }]),
    op: (p) => (p === 'C' ? { kuroda: -4, evidence: 3, unsure: 2 } : { evidence: 2, kuroda: 2 }),
    flow: (c) =>
      c.phase === 'C'
        ? undefined
        : { text: 'まだ早かった。いまのやにかわさんの話（撮影のときに上で殴った）とは、ぶつからなかった。あとで効いてくる', tone: 'note' },
  },
  {
    id: 'i3c',
    who: 'kiryu',
    label: '床が開く前から、血は流れていた',
    noGrow: true,
    triggers: ['ASK', 'S3'],
    phases: ['C'],
    skip: ['i3'],
    also: () => ['i3', 'r3'],
    lines: () => I3_LATE,
  },
  {
    id: 'r3',
    who: 'kiryu',
    label: 'ミナトさんは、落ちる前に、上で殴られた',
    chain: true,
    noGrow: true,
    triggers: ['ASK', 'S3', 'E3', 'N3', 'Q2'],
    needs: ['i3'],
    phases: ['C'],
    lines: () => [
      { who: '霧生', text: 'やにかわさん。さっきの、血のしみです' },
      { who: '霧生', text: '床が開く前から、血は流れていました。落ちたときに死んだのなら、上の床に血は残りません', hl: '上の床に血は残りません' },
      { who: '霧生', text: 'ミナトさんは、落ちる前に、上で殴られています', kind: 'good', comments: ['たしかに', '上で殴られてる', 'じゃあ黒田は？'] },
    ],
  },
  // ======== 雨宮（人の動き・ようすを見る）
  {
    id: 'i2',
    who: 'kamishiro',
    label: '20時5分、黒田さんは部屋の中',
    chain: true,
    card: 'N2',
    triggers: ['E2', 'N1', 'Q3', 'S2', 'ASK'],
    needs: ['i1'],
    phases: ['B', 'C', 'D'],
    reveal: ['E2'],
    lines: (c) => [
      ...(c.table.has('E2') || c.offered.includes('E2')
        ? []
        : [{ who: '雨宮', text: '20時5分……。氷室さん、2階の廊下のカメラ、20時からあとを見せてもらえますか' }, { who: '氷室', text: '……はい' }, rec('E2')]),
      { who: '雨宮', text: '20時に部屋に入ってから、黒田さんのドアは、20時52分まで一回も開いてません', hl: '一回も開いてません' },
      { who: '雨宮', text: '20時5分に、離れのパソコンにさわれる人じゃ、ないです', kind: 'good', comments: ['アリバイあるじゃん', '黒田じゃなくね？', 'え、まって', '仮面くん有能'] },
    ],
  },
  {
    id: 'o2',
    who: 'kamishiro',
    label: '黒田さんは20時から20時52分まで、部屋を出ていない',
    obs: true,
    triggers: ['E2'],
    phases: ['A'],
    lines: () => [{ who: '雨宮', text: '20時に、黒田さんが部屋に入ってます。それから20時52分まで、ドアは開いてません' }],
    yani: () => [{ who: 'やにかわ', text: '撮影で殺して、部屋にもどったんだね。手を洗いにね' }],
    op: { kuroda: 3 },
    flow: () => ({ text: 'まだ早かった。20時より後にミナトさんが生きていたとわかる前だったので、黒田さんの助けにならなかった', tone: 'note' }),
  },
  {
    id: 'i4',
    who: 'kamishiro',
    label: '20時52分から、黒田さんはずっとリビング',
    chain: true,
    card: 'N4',
    triggers: ['E4', 'E2', 'ASK', 'Q4', 'N3', 'N2'],
    phases: ['C'],
    lines: (c) => [
      c.offered.includes('E4')
        ? { who: '雨宮', text: 'このスマホの時刻……ぜんぶ、黒田さんがここにいた時間です' }
        : { who: '雨宮', text: 'あの……20時52分からは、黒田さん、ずっとここにいました。ぼくのとなりです', hl: 'ずっとここにいました' },
      { who: '雨宮', text: '配信のあいだも、テーブルの下でコメントを打ってました。上の部屋に行ける時間は、ないです', kind: 'good', comments: ['そういえば', 'ずっといたな', 'テーブルの下見てたやつ'] },
    ],
    yani: (_c, got) => (got.r3 ? [] : [{ who: 'やにかわ', text: 'うん。上には行ってないね。だから、ボタンで落としたんだよ' }]),
  },
  {
    id: 'o4',
    who: 'kamishiro',
    label: '配信のあいだ、黒田さんはテーブルの下でコメントを打っていた',
    obs: true,
    triggers: ['E4'],
    phases: ['A', 'B'],
    lines: () => [{ who: '雨宮', text: 'このスマホ……配信のあいだ、黒田さん、ずっとテーブルの下で打ってました' }],
    yani: () => [{ who: 'やにかわ', text: 'コメントを投げてたのは、もうわかってるね' }],
  },
  {
    id: 'o6b',
    who: 'kamishiro',
    label: '覆面の人は、当てる気がなかった',
    obs: true,
    triggers: ['E6'],
    lines: () => [
      { who: '雨宮', text: '覆面の人……振りおろす前に、腕をゆるめてます' },
      { who: '雨宮', text: '当てる気が、ない人の振り方です' },
    ],
    yani: () => [{ who: 'やにかわ', text: '録画が止まってから、本気を出したんだね' }],
  },
  {
    id: 'o5a',
    who: 'kamishiro',
    label: '黒田さんの声は、うその声ではなかった',
    obs: true,
    triggers: ['E5'],
    lines: () => [{ who: '雨宮', text: 'あのときの黒田さんの声……うそをついてる人の声じゃ、なかったです' }],
    yani: () => [{ who: 'やにかわ', text: '声で、犯人は決まらないね' }],
  },
  // ======== 月城（人の事情・なぜを見る）
  {
    id: 'i5',
    who: 'tsukishiro',
    label: '黒田さんは、ドッキリだと信じていた',
    chain: true,
    card: 'N5',
    triggers: ['E5', 'E8', 'Q5', 'ASK', 'S4', 'N4'],
    needs: ['E5|o5', 'E8|o8|Q5'],
    phases: ['D'],
    lines: () => [
      { who: '月城', text: '黒田さんは、カメラのある廊下で、みんなのうしろを歩きながら、ボタンを押しました' },
      { who: '月城', text: '死体をかくす人の押し方では、ありません。見られてもいいと思っている人の押し方です', hl: '見られてもいい' },
      { who: '月城', text: 'それに、黒田さんは「ミナトは起きたか」と聞きました。下でミナトさんが待っていると、信じていたんです', kind: 'good' },
      { who: '月城', text: '黒田さんは、犯人の役をわたされていただけです。わたしたちは、その役のとおりに、黒田さんを閉じこめたんです', comments: ['……', 'それな', 'うわ', 'おれらもか'] },
    ],
  },
  {
    id: 'o5',
    who: 'tsukishiro',
    label: '「起きたか」は、殺した人の聞き方ではない',
    obs: true,
    triggers: ['E5'],
    phases: ['A', 'B', 'C'],
    lines: () => [{ who: '月城', text: '黒田さんは「起きたか」と聞きました。殺した人なら、起きないことを知っているはずです' }],
    yani: () => [{ who: 'やにかわ', text: '聞くよ。知らないふりをするのが、犯人だからね' }],
  },
  {
    id: 'o8',
    who: 'tsukishiro',
    label: 'カメラの前で、かくさずに押した',
    obs: true,
    triggers: ['E8'],
    phases: ['A', 'B', 'C'],
    lines: () => [
      { who: '月城', text: '黒田さんは、カメラがあると知っている廊下で、ボタンを押しています' },
      { who: '月城', text: 'かくれて押す人の、押し方ではありません' },
    ],
    yani: () => [{ who: 'やにかわ', text: '議員だからね。カメラには、慣れてるんだよ' }],
  },
  {
    id: 'o1m',
    who: 'tsukishiro',
    label: 'ミナトさんは、ひとりで出番を待っていた',
    obs: true,
    triggers: ['N1'],
    phases: ['B', 'C', 'D'],
    lines: () => [
      { who: '月城', text: '20時5分に、ミナトさんは、ひとりで予約をして……' },
      { who: '月城', text: '自分の出番を、待っていたんですね。あの部屋で' },
    ],
  },
];

// ---------------------------------------------------------------- 気づけなかったとき（得意でない人に見せた・まだ早い）
export interface Misread {
  lines: Line[];
  yani?: Line[];
  op?: Partial<Op>;
  sway?: number;
  /** 結果の画面で「なぜ、そうなったか」 */
  why?: string;
}

const W_CLIP = '切り抜き動画は、今夜の時刻について何も言えない。やにかわさんの「恨み」の話を強くしただけだった';

export const MISREAD: Record<string, Partial<Record<Det, Misread>>> = {
  E1: {
    kamishiro: {
      lines: [{ who: '雨宮', text: '20時5分……。ぼく、その時間は部屋にいました。それくらいしか、わからないです' }],
      yani: [{ who: 'やにかわ', text: 'みんな部屋にいたね。黒田くんのほかは' }],
      op: { kuroda: 3 },
      why: '雨宮くんは、人の動きを見る人。機械の記録の意味は、読めなかった',
    },
    tsukishiro: {
      lines: [
        { who: '月城', text: 'ミナトさんは、録画を、わざわざ生配信のふりで流したんですね' },
        { who: '月城', text: '……そういうことを、平気でする人だったんでしょう' },
      ],
      yani: [{ who: 'やにかわ', text: 'そういう人だから、黒田くんに恨まれたんだね' }],
      op: { kuroda: 5 },
      why: '月城さんは、人の事情を読む人。予約の記録を、ミナトさんの人がらの話にしてしまい、やにかわさんの「恨み」に使われた',
    },
  },
  E2: {
    kiryu: {
      lines: [{ who: '霧生', text: '20時に、黒田さんが部屋に入っています。……扉や鍵に、変わったところはありません' }],
      yani: [{ who: 'やにかわ', text: '撮影を終えて、部屋にもどったんだね。手を洗いにね' }],
      op: { kuroda: 3 },
      why: '霧生さんは、しかけを見る人。人の出入りの記録からは、何も読まなかった',
    },
    tsukishiro: {
      lines: [{ who: '月城', text: '部屋にもどった黒田さんは、ひとりで、何を考えていたんでしょう' }],
      yani: [{ who: 'やにかわ', text: 'ばれないか、だね' }],
      op: { kuroda: 3 },
      why: '月城さんは、黒田さんの気持ちの話にした。やにかわさんが、それに乗った',
    },
  },
  E3: {
    kamishiro: {
      lines: [{ who: '雨宮', text: '……血、ですよね。ぼく、まだ、ちゃんと見られないです' }],
      op: { unsure: 2 },
      why: '雨宮くんには、しみの形の意味は読めなかった',
    },
    tsukishiro: {
      lines: [{ who: '月城', text: 'ミナトさんは、ここで倒れたんですね。……ひとりで' }],
      yani: [{ who: 'やにかわ', text: '撮影のときにね' }],
      op: { kuroda: 3 },
      why: '月城さんは、しみの形ではなく、ミナトさんのことを考えた',
    },
  },
  E4: {
    kiryu: {
      lines: [{ who: '霧生', text: 'コメントの時刻が、きっちり決めてあります。段取りの上手な人の台本ですね' }],
      yani: [{ who: 'やにかわ', text: '黒田くんは、段取りが上手なんだね。議員だからね' }],
      op: { kuroda: 4 },
      why: '霧生さんは、台本の作りを見た。それを、やにかわさんが黒田さんの話にした',
    },
    tsukishiro: {
      lines: [{ who: '月城', text: '黒田さんは、自分がどう見えるかを、いつも気にしている人です' }],
      yani: [{ who: 'やにかわ', text: 'だから、コメントで自分をごまかしたんだね' }],
      op: { kuroda: 4 },
      why: '月城さんは、黒田さんの人がらの話にした。やにかわさんが、それに乗った',
    },
  },
  E5: {
    kiryu: {
      lines: [{ who: '霧生', text: '「起きたか」……。言葉だけでは、しかけは見えません' }],
      why: '霧生さんは、言葉から気持ちを読む人ではなかった',
    },
  },
  E6: {
    tsukishiro: {
      lines: [{ who: '月城', text: 'ミナトさん、殴られる直前まで、楽しそうですね' }],
      why: '月城さんは、ミナトさんの顔を見ていた',
    },
  },
  E7: {
    kiryu: {
      lines: [{ who: '霧生', text: '3年前の動画ですね。今夜のこととは……' }],
      yani: [{ who: 'やにかわ', text: 'つながってるよ。むかし燃やした人は、いまも燃やすんだね' }],
      op: { kuroda: 6, fan: 2 },
      why: W_CLIP,
    },
    kamishiro: {
      lines: [{ who: '雨宮', text: '……これ、見たことあります。3年前に' }],
      yani: [{ who: 'やにかわ', text: 'みんな見たね。黒田くんは、そういう人なんだよ' }],
      op: { kuroda: 6, fan: 2 },
      sway: 1,
      why: W_CLIP,
    },
    tsukishiro: {
      lines: [{ who: '月城', text: '……黒田さんは、人を燃やして、のし上がった人です' }],
      yani: [{ who: 'やにかわ', text: 'ほらね。恨むのも、恨まれるのも、慣れてるんだよ' }],
      op: { kuroda: 8, fan: 2 },
      sway: 1,
      why: W_CLIP,
    },
  },
  E8: {
    kiryu: {
      lines: [{ who: '霧生', text: '押すと、雨が降って床が開く。はなすと、床だけが閉まる。……しかけは、もうわかっています' }],
      why: '霧生さんにとって、ボタンのしかけは、もうわかっていることだった',
    },
    kamishiro: {
      lines: [{ who: '雨宮', text: '黒田さん、押したあと、ふり返ってないです。……何が起きるか、わかってた顔です' }],
      yani: [{ who: 'やにかわ', text: 'わかってたね。死体を落としたんだから' }],
      op: { kuroda: 5 },
      why: '雨宮くんは、黒田さんの顔を正しく読んだ。でも「何が起きるか知っていた」は、やにかわさんの話にも合ってしまった',
    },
  },
  N1: {
    kiryu: { lines: [{ who: '霧生', text: '私が言ったことですね' }] },
  },
  N2: {
    kiryu: { lines: [{ who: '霧生', text: '20時5分、黒田さんは部屋の中……。では、上の部屋で、いつ、何が起きたか、ですね' }] },
    tsukishiro: { lines: [{ who: '月城', text: '黒田さんでないなら……ミナトさんは、だれを待っていたんでしょう' }] },
  },
  N3: {
    tsukishiro: { lines: [{ who: '月城', text: '上の部屋で、ですか……' }] },
  },
  N4: {
    kiryu: { lines: [{ who: '霧生', text: '黒田さんは、上には行っていない。……しかけとしては、ボタンを押しただけ、ですね' }] },
  },
  Q1: {
    kamishiro: { lines: [{ who: '雨宮', text: 'そういうの、ぼく、よくわからなくて……' }] },
    tsukishiro: { lines: [{ who: '月城', text: '残るとは思います。でも、それで何がわかるんでしょう' }] },
  },
  Q3: {
    kiryu: { lines: [{ who: '霧生', text: '人の出入りは、雨宮くんのほうが、よく見ていると思います' }] },
    tsukishiro: { lines: [{ who: '月城', text: '見ていません。……雨宮くんなら、見ていそうですけど' }] },
  },
  Q2: {
    kamishiro: { lines: [{ who: '雨宮', text: '傷のことは、ぼく、わからないです' }] },
    tsukishiro: { lines: [{ who: '月城', text: 'それは、霧生さんに聞いたほうが、いいと思います' }] },
  },
  Q4: {
    kiryu: { lines: [{ who: '霧生', text: 'ええ。……ただ、ずっと、かどうかまでは、私は見ていませんでした' }] },
    tsukishiro: { lines: [{ who: '月城', text: 'いたと思います。でも、わたしは画面ばかり見ていたので' }] },
  },
  Q5: {
    kiryu: { lines: [{ who: '霧生', text: 'しかけとしては、どこで押しても同じです' }] },
    kamishiro: { lines: [{ who: '雨宮', text: '黒田さん、ふつうに押してました。……かくしてる感じは、なかったです' }] },
    tsukishiro: {
      lines: [
        { who: '月城', text: '……押しませんね。でも、それだけでは、黒田さんの気持ちまではわかりません' },
        { who: '月城', text: '黒田さんが、あとで何を言ったか。それがわかれば' },
      ],
    },
  },
  QN1: {
    kiryu: { lines: [{ who: '霧生', text: 'やにかわさんは、テラスにいたそうですね' }] },
    kamishiro: { lines: [{ who: '雨宮', text: 'やにかわさんは……どこにいたんですか' }] },
    tsukishiro: { lines: [{ who: '月城', text: 'そういえば、やにかわさんは、配信のあいだ、いませんでしたね' }] },
  },
  QN2: {
    kiryu: { lines: [{ who: '霧生', text: '顔では、何も決まりませんよ' }] },
    kamishiro: { lines: [{ who: '雨宮', text: '……顔は、関係ない、と思います' }] },
    tsukishiro: { lines: [{ who: '月城', text: '顔で決めるなら、わたしも犯人ですね' }] },
  },
  QN3: {
    kiryu: { lines: [{ who: '霧生', text: '……氷室さんは、何か、ごぞんじですか' }, { who: '氷室', text: '……いえ' }] },
    kamishiro: { lines: [{ who: '雨宮', text: '氷室さん、何か、知ってますか' }, { who: '氷室', text: '……いえ' }] },
    tsukishiro: { lines: [{ who: '月城', text: '氷室さんは、どうなんですか' }, { who: '氷室', text: '……いえ' }] },
  },
};

/** コメントを取り上げたときの、ほかの影響 */
export const COMMENT_FX: Record<string, { op?: Partial<Op>; yani?: Line[]; why?: string }> = {
  QN1: {
    op: { fan: -3, unsure: 3 },
    yani: [{ who: 'やにかわ', text: 'ぼくは、テラスで一服してたよ。吸いがらが、証拠だね' }],
    why: '話が、やにかわさんのことにそれた',
  },
  QN2: { op: { kuroda: -1 } },
  QN3: { op: { himuro: 5 }, why: 'みんなの目が、理由もなく氷室に向きかけた' },
};

// ---------------------------------------------------------------- 質問したけれど、推理にならなかったとき（ヒント）
export const ASKS: Record<Phase, Partial<Record<Det, Line[]>>> = {
  A: {
    kiryu: [
      { who: '霧生', text: '録画は、流す時刻を、前もって決めておくものです' },
      { who: '霧生', text: 'いつ決めたのか。記録が、どこかに残っているはずですね' },
    ],
    kamishiro: [
      { who: '雨宮', text: '黒田さんが20時に部屋にもどったところで、やにかわさんは、見るのをやめましたよね' },
      { who: '雨宮', text: 'そのあとのことは、まだ、だれも見てないです' },
    ],
    tsukishiro: [{ who: '月城', text: 'ミナトさんは、どうして録画を「生配信」と言ったんでしょう。わたしは、そこが気になります' }],
  },
  B: {
    kiryu: [{ who: '霧生', text: '指でひらくのは、本当です。ただ、20時5分に黒田さんがどこにいたかは、私にはわかりません' }],
    kamishiro: [{ who: '雨宮', text: '……すみません。まだ、つながらなくて' }],
    tsukishiro: [{ who: '月城', text: '死んだ人の指で予約をして、それから何をするつもりだったんでしょう。……わたしには、話がつながりません' }],
  },
  C: {
    kiryu: [{ who: '霧生', text: '……少し、考えさせてください' }],
    kamishiro: [{ who: '雨宮', text: '……すみません、まだ' }],
    tsukishiro: [{ who: '月城', text: '黒田さんは、ボタンを押したあと、ふつうに歩いて離れまで来ました。人を落とした直後の人には、見えませんでした' }],
  },
  D: {
    kiryu: [{ who: '霧生', text: '上で殴る人と、下ろす人。……しかけとしては、成り立ってしまいます' }],
    kamishiro: [{ who: '雨宮', text: '黒田さんが何を考えてたかまでは……ぼくには、わからないです' }],
    tsukishiro: [
      { who: '月城', text: '黒田さんが、どういうつもりでボタンを押したのか' },
      { who: '月城', text: 'それがわかる場面と、言葉が、どこかにあったはずです' },
    ],
  },
};
/** 雨宮が、黒田説の空気に飲まれているとき */
export const SHY_LINE: Line = { who: '雨宮', text: '……いえ。なんでもないです' };

export const NOD: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……そういう見方も、できますね' },
  kamishiro: { who: '雨宮', text: '……そう言われると、そうなのかも、しれません' },
  tsukishiro: { who: '月城', text: '……いまのところ、ほかの説明は、思いつきません' },
};
export const SWAYED: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……私には、ほかの答えが見えません' },
  kamishiro: { who: '雨宮', text: '……やっぱり、黒田さんなんでしょうか' },
  tsukishiro: { who: '月城', text: '……わたしも、黒田さんだと思えてきました' },
};
export const RESIST: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……そうとは、言いきれない気がします' },
  kamishiro: { who: '雨宮', text: '……ぼくは、ちょっと、ちがう気がします' },
  tsukishiro: { who: '月城', text: '……わたしは、まだ、うなずけません' },
};
/** 見守っていたら、自分から話しだすとき */
export const SPEAK_UP: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……少し、いいですか' },
  kamishiro: { who: '雨宮', text: 'あ、あの……！' },
  tsukishiro: { who: '月城', text: '待ってください' },
};
export const BACK: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……いえ。待ってください' },
  kamishiro: { who: '雨宮', text: '……いや。ちがう' },
  tsukishiro: { who: '月城', text: '……いえ。やっぱり、ちがいます' },
};
export const GENERIC: Record<Det, Line> = {
  kiryu: { who: '霧生', text: '……すみません。いまの話と、どうつながるのか、私には' },
  kamishiro: { who: '雨宮', text: 'えっと……。ぼくには、よくわからないです' },
  tsukishiro: { who: '月城', text: '……すみません。わたしには、ピンときません' },
};

// ---------------------------------------------------------------- やにかわ
export const PHASE_IN: Record<Phase, Line[]> = {
  A: [
    { who: '', kind: 'sys', text: '23:00　リビング' },
    { who: '', kind: 'sys', text: '物置のほうから、もう音はしない。' },
    { who: 'やにかわ', text: 'ふう……。じゃあ、もう一回まとめるね。1時に、まとめの配信をするよ' },
    { who: 'やにかわ', text: '見てる人も、寝たいだろうからね', comments: ['寝ない', 'まとめ待機', '名探偵やにかわ', '1時了解'] },
    { who: 'やにかわ', text: 'ミナトくんは、19時からの撮影のときに、殺されたんだよ', hl: '撮影のときに、殺された', claim: 'S1' },
    { who: 'やにかわ', text: '黒田くんは、殴ったあと、20時に部屋にもどった。カメラに映ってたね', comments: ['#黒田を逮捕しろ', 'はい確定', 'ボタン押してたしな'] },
    { who: '氷室', kind: 'inner', text: '20時半。あの人は、生きていた' },
    { who: '氷室', kind: 'inner', text: 'でも、わたしが言っても、届かない' },
  ],
  B: [
    { who: 'やにかわ', text: 'ふう……。予約、ね' },
    { who: 'やにかわ', text: 'あのパソコンは、指でひらくんだったね。死んだ人の指でも、ひらくよ' },
    { who: 'やにかわ', text: '黒田くんが、ミナトくんの指で、予約したんだね', hl: 'ミナトくんの指で、予約した', claim: 'S2', comments: ['指は草', 'ありえる', 'こわ', '天才か'] },
  ],
  C: [
    { who: '', kind: 'crack', text: 'やにかわの説「撮影のときに、殺された」が、くずれた', sfx: 'clank' },
    { who: 'やにかわ', text: '……ふう。じゃあ、ミナトくんは、20時すぎまで生きてたんだね', comments: ['え', 'くずれた？', 'やにかわ押されてる'] },
    { who: 'やにかわ', text: 'それなら、話はかんたんだよ。ミナトくんは、下で死んだふりをする台本だった' },
    {
      who: 'やにかわ',
      text: '黒田くんがボタンを押して、2メートル下へ落とした。落ちたときに、死んだんだよ',
      hl: '落ちたときに、死んだ',
      claim: 'S3',
      comments: ['事故じゃん', 'でもボタン押したのは黒田', '#黒田を逮捕しろ'],
    },
  ],
  D: [
    { who: '', kind: 'crack', text: 'やにかわの説「落ちたときに、死んだ」が、くずれた', sfx: 'clank' },
    { who: '霧生', text: '上で殴られたのは、20時5分から、床が開いた21時56分までのあいだ' },
    { who: '雨宮', text: 'そのあいだ、黒田さんは、部屋か、ここにいました' },
    { who: 'やにかわ', text: '……なるほどね' },
    { who: 'やにかわ', text: 'じゃあ、2人いたんだよ。上で殴る人と、ボタンで下ろす人' },
    { who: 'やにかわ', text: '黒田くんは、下ろす係だったんだね。ドッキリなんて、黒田くんが言ってるだけだよ', hl: '下ろす係', claim: 'S4', comments: ['共犯説きた', 'まだ黒田', 'それはある'] },
  ],
};

/** 見守ったのに、だれも話さなかったとき。やにかわの話が進む */
export const PUSHES: Record<Phase, Line[][]> = {
  A: [
    [{ who: 'やにかわ', text: '覆面の背丈は、黒田くんと同じだね。ほかに、だれがいるのかな', comments: ['たしかに', '#黒田を逮捕しろ'] }],
    [{ who: 'やにかわ', text: '撮影が終わってから、ミナトくんを見た人は、いないね', comments: ['いない', 'はい確定'] }],
    [{ who: 'やにかわ', text: '黒田くんは、20時に部屋にもどった。そのあとのカメラは、もう見なくていいね', comments: ['見なくていい', '確定'] }],
    [{ who: 'やにかわ', text: 'ふう……。ほかに、何かあるかな', comments: ['ない', '#黒田を逮捕しろ'] }],
  ],
  B: [
    [{ who: 'やにかわ', text: 'カメラの時計なんて、5分くらい、ずれるものだね', comments: ['ずれるずれる', 'それな'] }],
    [{ who: 'やにかわ', text: '黒田くんは議員だね。パソコンくらい、使えるよ', comments: ['議員関係なくて草', '#黒田を逮捕しろ'] }],
    [{ who: 'やにかわ', text: 'ふう……。指のことは、もういいかな', comments: ['いいよ', '確定'] }],
  ],
  C: [
    [{ who: 'やにかわ', text: '2メートルだよ。頭から落ちたら、ひとたまりもないね', comments: ['こわ', '事故かあ'] }],
    [{ who: 'やにかわ', text: '盾も、いっしょに落ちてたね。運がわるかったんだよ', comments: ['運', '#黒田を逮捕しろ'] }],
    [{ who: 'やにかわ', text: 'ふう……。事故でも、押したのは黒田くんだね', comments: ['それはそう', '確定'] }],
  ],
  D: [
    [{ who: 'やにかわ', text: '上で殴った人は、これから探せばいいね。下ろしたのが黒田くんなのは、変わらないよ', comments: ['それはそう', '共犯確定'] }],
    [{ who: 'やにかわ', text: '組んでる人は、たいてい、相手をかばうんだよ', comments: ['あるある', '#黒田を逮捕しろ'] }],
    [{ who: 'やにかわ', text: 'ふう……。ドッキリだって証拠は、どこにもないね', comments: ['ない', '確定'] }],
  ],
};

export const TWIST: Record<string, Line[]> = {
  E1: [{ who: 'やにかわ', text: '20時5分だね。……黒田くんが、ミナトくんの指で押したんだよ' }],
  E7: [{ who: 'やにかわ', text: 'ほらね。むかしから燃やす人は、今夜も燃やすんだよ' }],
};
export const TWIST_FIRST: Line[] = [
  { who: 'やにかわ', text: 'ふう……。それも、黒田くんのしわざだね' },
  { who: '月城', text: 'まだ、何も言っていませんよ' },
];
export const TWIST_AGAIN: Line[] = [{ who: 'やにかわ', text: 'それも、黒田くんだね' }];

export const HURRY: Line[] = [
  { who: 'やにかわ', text: 'ふう……。もう、みんなわかってるね' },
  { who: 'やにかわ', text: 'まとめの配信は、20分早めるよ', comments: ['はやく', 'まとめ待機', '#黒田を逮捕しろ'] },
];

export const LOSE_TIME: Line[] = [
  { who: 'やにかわ', text: 'ふう……。時間だね。まとめるよ' },
  { who: 'やにかわ', text: 'ミナトくんを殺したのは、黒田くん。朝になったら、引きわたそうね', comments: ['#黒田を逮捕しろ', '#黒田を逮捕しろ', '確定', 'おつかれ名探偵'] },
  { who: '氷室', kind: 'inner', text: '朝の7時に、船が来る' },
];
export const LOSE_SWAY: Line[] = [
  { who: 'やにかわ', text: 'ふう……。みんな、わかってくれたね', comments: ['全会一致', '#黒田を逮捕しろ', '確定'] },
  { who: '', kind: 'sys', text: '3人とも、もう、やにかわの話にうなずいていた。' },
  { who: '氷室', kind: 'inner', text: '朝の7時に、船が来る' },
];

export const WIN_BASE: Line[] = [
  { who: '', kind: 'crack', text: 'やにかわの説「下ろす係」が、くずれた', sfx: 'clank' },
  { who: 'やにかわ', text: '…………' },
  { who: 'やにかわ', text: 'ふう……。一服してくるね。テラスでね', comments: ['逃げた', 'やにかわ……', 'え、じゃあだれ'] },
  { who: '霧生', text: '20時5分から21時56分のあいだに、上の部屋で、だれかがミナトさんを殴った' },
  { who: '雨宮', text: 'その時間、ここにいなかった人は……', comments: ['やにかわいなかったよな', 'スタッフも途中で出てた', '黒田じゃないの？'] },
];
/** 探偵たちが自分の力でたどりついたとき */
export const WIN_OWN: Line[] = [
  { who: '月城', text: '氷室さん' },
  { who: '月城', text: '20時半に、機材を見にいきましたよね' },
  { who: '氷室', text: '……はい' },
];
/** 氷室が見せて、たどりつかせたとき */
export const WIN_LED: Line[] = [
  { who: '霧生', text: '……氷室さん' },
  { who: '霧生', text: '今夜は、ずいぶん、私たちに見せてくれますね' },
  { who: '氷室', text: '……仕事ですので' },
];

/** 時間切れのとき、足りなかったつながり（いちばん手前のものだけ出す） */
export const MISSING: { id: string; text: string; hint: string }[] = [
  { id: 'i1', text: '20時より後に、ミナトさんが生きていたことが、だれの口からも出なかった', hint: '録画は、流す時刻を前もって決めておくもの。だれが、いつ決めたのか' },
  { id: 'i2', text: '20時5分に、黒田さんがどこにいたかが、出なかった', hint: 'やにかわさんは、20時のところでカメラを見るのをやめていた' },
  { id: 'r3', text: 'ミナトさんが、落ちる前に上で殴られていたことが、出なかった', hint: 'スタジオの床の血のしみは、どこで、どう切れていたか' },
  { id: 'i4', text: '20時52分からの黒田さんが、ずっとリビングにいたことが、出なかった', hint: '配信のあいだ、黒田さんはテーブルの下で何をしていたか' },
  { id: 'i5', text: '黒田さんが、ドッキリだと信じてボタンを押したことが、出なかった', hint: 'どこで、どう押したか。そのあと、物置で何を聞いたか' },
];

/** 流れるコメントのもと（視聴者のグループごと） */
export const CHATTER: Record<keyof Op, string[]> = {
  kuroda: ['黒田だろ', '#黒田を逮捕しろ', '議員おわった', 'はい確定', 'ボタン押してたしな', 'もう黒田でいいよ', '物置から出すな', '家もさらせ'],
  fan: ['名探偵やにかわ', 'うさぎ有能', 'やにかわ天才', '一服してから考えて', 'やにかわ推し', 'このうさぎ好き', 'タバコ吸わせてあげて'],
  unsure: ['まだわからん', 'どういうこと？', '話についていけてない', 'ミナトかわいそう', 'え、こわ', '整理して', 'これ本当に生？'],
  evidence: ['ソースは？', '時刻を見ろ', '証拠出して', '確かめてから言え', '映像もう一回', '決めつけ早い', '記録見せて'],
  himuro: ['スタッフよくしゃべるな', 'このスタッフ何者', 'スタッフが仕切ってない？', '氷室さん無表情すぎ', 'スタッフあやしくね', 'スタッフ、なんでそれ知ってんの'],
};
