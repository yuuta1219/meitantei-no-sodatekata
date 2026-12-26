/**
 * 探索パートの決まり（法廷パロ。12/21 本人）:
 *   「マップを見て移動して、そこに誰かがついてきて、紙芝居で少し話して、相手が気づけるようなヒントを言えた場合アイテムゲット。3択から選ぶ」
 *
 * - 探索1（2章 カフェのあと → 討論1）・探索2（2章 ケーキの箱のあと → 討論2）
 * - 地図で場所を選ぶ → その場所に、決まった探偵がついてくる → 紙芝居（story/explore.txt）→ 画面のまん中に、氷室が言うヒントの3択
 *   - 当たり（相手が自分で気づけるヒント）→ その探偵が、手がかりを持つ（討論で、その探偵が自分で気づける）
 *   - はずれ（言いすぎ・関係ない話）→ 手に入らない。動ける回数が残っていれば、もう一度行ける
 *   - 氷室ひとりで行く場所（厨房・リビングの機械）は、選択肢なしで、氷室の手もとに入る（討論の氷室の論点で渡すもの）
 * - 1回動くと、動ける回数が1つへる。0になったら、やにかわが話しはじめる（討論へ）。途中でリビングにもどることもできる
 * - 手がかりには、討論で使うもの（rounds.ts の DEBATES の held）と、エンディングで使うもの（ENDING_NEEDS。動機と靴）がある
 * - 12/23 本人「金庫開けた後は自由行動」「ミナトがいない離れ → 探索で地下さがし」: 1章の「自由行動」と、2章の「ミナトさがし」も探索の画面で遊ぶ。
 *   どちらも回数の制限なし（「今回の探索パートは回数制限とかなし」）。場所に行くと、そこにいる人と話す（talk。選択肢なし・手がかりなし）。
 *   - 自由行動（1章。15:00〜夕食まで）: テラス（やにかわ）・中庭（霧生・雨宮）・2階の廊下（黒田・月城）。全部話したら、夕食へ。地下は出さない（「地下室は、やにかわしか知らないので、1章では隠す」）
 *   - ミナトさがし（2章。22:00）: 離れ・2階の廊下・リビングは話すだけ。玄関ホールのやにかわと話すと、厨房と地下が地図に出る（opens）。
 *     厨房でみんなが集まり、入り口の3択（「選択肢出てくるのは今回の2回目のやつから」）。当たりで探索がおわって、そのまま紙芝居（1章 ページ30「厨房のすみの床に、四角いふたがあった」）。はずれは、ひとこと返って、選びなおせる
 * - 12/23 本人「プロローグと途中で2回やる」: 1章の 20:30、氷室がリビングを出たあとを探索に（kill。プロローグは探索なし）。
 *   自分の控室で合鍵を取る3択 →「離れ」が地図に出る → 選ぶと、殺す場面（プロローグの場面から回想をのぞいたもの。ドアはそのまま開けて入り、出るときに合鍵で閉める）→ そのまま1章（20:50 リビングにもどった）
 * - どの探索も、入ったときに遊び方のモーダル（「探索パート入った瞬間、討論みたいにモーダルで探索方法の説明」。EXPLORE_HELP）
 * 画面は src/ui/Explore.tsx。テストは tests/explore.test.ts
 */
import type { Det } from '../debate/data';

export type ExploreId = 'x1' | 'x2' | 'free' | 'search' | 'kill';
export type Holder = Det | 'himuro';
export type Floor = 'f2' | 'f1' | 'b1';

export interface Spot {
  id: string;
  x: ExploreId;
  floor: Floor;
  /** 地図に出す名前。story/explore.txt のチャプター名は「探索1 <place>」 */
  place: string;
  /** ついてくる人（null = 氷室ひとり。選択肢なしで、氷室の手もとに入る） */
  with: Det | null;
  /** 手に入るもの（討論のカードの id か、エンディングの手がかりの id） */
  item: string;
  /**
   * 当たりの選択肢（0〜2。explore.txt に書いた順）。12/24 本人「いい感じに直して」: 当たりの位置は 0・1・2 にちらす。
   * 当たりだけが問いかけの形にならないように、はずれにも「〜ですよね」「〜でしょうか」を入れる（はずれの順＝だめ1・だめ2 は、そのまま）
   */
  ok?: number;
  /** 地図（public/map/<floor>.jpg）の上で、立ち絵の足もとを置くところ（絵の左上からの %）。12/21 本人「2D キャラをマップの上に配置」 */
  at: [number, number];
  /** 話すだけの場所（選択肢なし・手がかりなし）。自由行動・ミナトさがし */
  talk?: boolean;
  /** その場所にいる人（地図に立たせるちびキャラ。public/chibi/<id>.webp）。無ければ、ついてくる人（with）か、氷室 */
  people?: string[];
  /** 行くと（話すと・当てると）、地図に出る場所 */
  opens?: string[];
  /** はじめは地図に出ない（ほかの場所の opens で出る） */
  hidden?: boolean;
  /** 地図に出るが、まだ行けない（そのときの札の文） */
  sealed?: string;
  /** 当てると、探索がおわる（ミナトさがしの厨房） */
  ends?: boolean;
  /** 地図の札に出す文（決まった文で足りないとき。開幕の離れ＝「ミナトさんがいる」） */
  tag?: string;
  /** その場所の紙芝居を、曲の流れ（bgmCues.ts の BGM_PLAN の名前）で鳴らす（1章の離れ＝殴ったところで止める） */
  plan?: string;
  /** その場所の紙芝居のあいだだけ鳴らす曲（自由行動のテラス＝夕方のテラスの曲。地図にもどると、地図の曲） */
  bgm?: string;
  /** ここに書いた場所を全部話したら（行ったら）、地図に出る（自由行動の厨房＝全員と話したら、夕食の支度） */
  after?: string[];
  /** 地図に出たときの知らせの文（無ければ「〜が、地図に出た。」） */
  notice?: string;
  /** 見るだけの場所（押せない。人の絵と、この文の札だけ出す。探索のおわりの数にも入れない）。自由行動の食堂の前のやにかわ */
  watch?: string;
  /** この場所が地図に出たら、ここにいた人はいなくなる（ちびキャラを消す）。自由行動のテラスのやにかわ → 食堂の前へ */
  away?: string;
}

/** 手がかりの名前（地図の画面・確認ページに出す） */
export const ITEM_NAME: Record<string, string> = {
  K4: '地下のほかの扉',
  K1: '厨房のカメラの記録',
  clip: '黒田の昔の切り抜き動画',
  E1: '配信の予約の記録',
  E2: '2階の廊下のカメラ（20時から）',
  E4: '黒田の4台目のスマホ',
  E3: '離れの床の血のしみ',
  E5: '黒田「ミナトは。あいつ、起きたか」',
  note: 'ミナトの企画ノート',
  resume: 'この島に来た人の応募書類',
  shoes: '全員の靴',
  cellar: '地下への入り口',
  spare: '離れの合鍵',
};

export const SPOTS: Spot[] = [
  // ---- 探索1（討論1「地下の密室」の前）
  { id: 'x1-doors', x: 'x1', floor: 'b1', place: '地下の廊下', with: 'kiryu', item: 'K4', ok: 2, at: [49.7, 57] },
  { id: 'x1-kitchen', x: 'x1', floor: 'f1', place: '厨房', with: null, item: 'K1', at: [30.4, 45] },
  { id: 'x1-clip', x: 'x1', floor: 'f1', place: 'リビングの機械', with: 'tsukishiro', item: 'clip', ok: 1, at: [14, 64] },
  // ---- 探索2（討論2「やにかわの説を崩す」の前）
  { id: 'x2-reserve', x: 'x2', floor: 'f1', place: 'リビングの機械', with: null, item: 'E1', at: [11, 58] },
  { id: 'x2-cam', x: 'x2', floor: 'f2', place: '2階の廊下', with: 'kamishiro', item: 'E2', ok: 0, at: [33, 57] },
  { id: 'x2-phone', x: 'x2', floor: 'f1', place: 'リビングのテーブル', with: 'kamishiro', item: 'E4', ok: 2, at: [22, 74] },
  { id: 'x2-blood', x: 'x2', floor: 'f1', place: '離れ', with: 'kiryu', item: 'E3', ok: 0, at: [83, 61] },
  { id: 'x2-word', x: 'x2', floor: 'f1', place: '物置の前', with: 'tsukishiro', item: 'E5', ok: 1, at: [46, 51] },
  { id: 'x2-note', x: 'x2', floor: 'f2', place: 'ミナトの控室', with: 'tsukishiro', item: 'note', ok: 2, at: [49.7, 71] },
  { id: 'x2-resume', x: 'x2', floor: 'f2', place: '氷室の控室', with: 'tsukishiro', item: 'resume', ok: 0, at: [12.3, 71] },
  { id: 'x2-shoes', x: 'x2', floor: 'f1', place: '玄関', with: 'kamishiro', item: 'shoes', ok: 1, at: [33, 80] },
  // ---- 自由行動（1章。金庫にスマホを入れたあと、夕食まで。12/23 本人「みんなバラバラんとこいて、テラスやにかわとかね」）
  { id: 'free-terrace', x: 'free', floor: 'f1', place: 'テラス', with: null, item: '', talk: true, people: ['yanikawa'], bgm: 'dusk-terrace', away: 'free-dining', at: [16.3, 80] },
  { id: 'free-court', x: 'free', floor: 'f1', place: '中庭', with: null, item: '', talk: true, people: ['kiryu', 'kamishiro'], at: [66.4, 62] },
  { id: 'free-hall2', x: 'free', floor: 'f2', place: '2階の廊下', with: null, item: '', talk: true, people: ['kuroda', 'tsukishiro'], at: [33, 57] },
  // 12/25 本人「全部回った後に料理作る」「食堂の前の廊下にやにかわのアイコン。やにかわさんだ、どうしたんだろ？ぐらいの氷室の感想」:
  // 全員と話すと厨房が出る（夕食の支度。皿に銀のふたをかぶせる）→ 食堂の前に、やにかわが立つ（見るだけ）→ 夕食へ（にんじん消失事件）
  {
    id: 'free-kitchen',
    x: 'free',
    floor: 'f1',
    place: '厨房',
    with: null,
    item: '',
    talk: true,
    hidden: true,
    after: ['free-terrace', 'free-court', 'free-hall2'],
    notice: '全員と話した。そろそろ、夕食の支度をしないと。（厨房が、地図に出た）',
    tag: '夕食の支度',
    opens: ['free-dining'],
    at: [33.5, 43],
  },
  { id: 'free-dining', x: 'free', floor: 'f1', place: '食堂の前', with: null, item: '', hidden: true, people: ['yanikawa'], watch: 'やにかわさんがいる', notice: '食堂の前に、やにかわさんがいる。……どうしたんだろう。', at: [25, 57] },
  // ---- ミナトさがし（2章。離れにミナトがいない → 館の中をさがす。12/23 本人）
  { id: 'search-studio', x: 'search', floor: 'f1', place: '離れ', with: null, item: '', talk: true, people: ['kiryu'], at: [83, 61] },
  { id: 'search-hall2', x: 'search', floor: 'f2', place: '2階の廊下', with: null, item: '', talk: true, people: ['kamishiro'], at: [33, 57] },
  { id: 'search-living', x: 'search', floor: 'f1', place: 'リビング', with: null, item: '', talk: true, people: ['kuroda', 'tsukishiro'], at: [16, 66] },
  { id: 'search-map', x: 'search', floor: 'f1', place: '玄関ホール', with: null, item: '', talk: true, people: ['yanikawa'], opens: ['search-kitchen', 'search-b1'], at: [33, 72] },
  {
    id: 'search-kitchen',
    x: 'search',
    floor: 'f1',
    place: '厨房',
    with: null,
    item: 'cellar',
    ok: 0,
    ends: true,
    hidden: true,
    people: ['kuroda', 'yanikawa', 'kamishiro', 'tsukishiro', 'kiryu'],
    at: [30.4, 45],
  },
  { id: 'search-b1', x: 'search', floor: 'b1', place: '地下', with: null, item: '', hidden: true, sealed: '入り口が、まだ見つからない', at: [49.7, 57] },
  // ---- 1章の 20:30（氷室がリビングを出たあと。12/23 本人「行き先は自分の部屋 → 部屋で鍵を取る選択肢 → マップに離れへ行くが出てきて、選ぶとプロローグのシーン」「プロローグと途中で2回やる」）
  // 控室で合鍵を取る（3択。はずれは、ひとこと返って選びなおせる）→ 離れが地図に出る → 離れを選ぶと、殺す場面（explore.txt「1章 離れ」）→ 探索がおわって、1章のページ32へ
  { id: 'kill-room', x: 'kill', floor: 'f2', place: '氷室の控室', with: null, item: 'spare', ok: 1, opens: ['kill-annex'], at: [12.3, 71] },
  { id: 'kill-annex', x: 'kill', floor: 'f1', place: '離れ', with: null, item: '', talk: true, hidden: true, ends: true, tag: 'ミナトさんがいる', plan: 'kill', at: [83, 61] },
];

/** 動ける回数（はずれても、もう一度行けるように、少しだけ多め）。自由行動・ミナトさがしは、制限なし */
export const MOVES: Record<ExploreId, number> = { x1: 4, x2: 10, free: Infinity, search: Infinity, kill: Infinity };
export const EXPLORE_NAME: Record<ExploreId, string> = { x1: '探索1', x2: '探索2', free: '自由行動', search: 'ミナトさがし', kill: '1章' };
/** 時刻（入りの紙芝居と合わせる） */
export const EXPLORE_TIME: Record<ExploreId, string> = { x1: '22:30', x2: '23:30', free: '15:00', search: '22:00', kill: '20:30' };
/** 地図の曲（自由行動は昼の館、ミナトさがしは夜にさがす曲。探索1・2は探索の曲） */
export const EXPLORE_BGM: Record<ExploreId, string> = { x1: 'explore', x2: 'explore', free: 'mansion-day', search: 'search-night', kill: 'himuro-theme' };
/** 回数の制限がない探索か */
export const unlimited = (x: ExploreId): boolean => MOVES[x] === Infinity;

/** 入ったときの遊び方のモーダル（12/23 本人「探索パート入った瞬間、討論みたいにモーダルで探索方法の説明を書いて欲しい。全部の探索共通で」） */
export const EXPLORE_HELP: Record<ExploreId, { heading: string; rules: [string, string][]; goal: string }> = {
  kill: {
    heading: '離れへ行く前に',
    rules: [
      ['地図で、場所を選ぶ。', 'いまは、わたしひとり。みんなは、配信を待っている。'],
      ['自分の控室で、持っていくものを選ぶ。', 'まちがえても、選びなおせる。'],
      ['回数の制限は、ない。', '階は、右の見出しで切りかえる。'],
    ],
    goal: '離れへ。',
  },
  free: {
    heading: '夕食までの、自由な時間',
    rules: [
      ['地図で、場所を選ぶ。', 'そこにいる人と話せる。だれがどこにいるかは、地図の上の人の絵でわかる。'],
      ['回数の制限は、ない。', '好きな順に回っていい。選ぶものは、何もない。'],
      ['階は、右の見出しで切りかえる。', ''],
    ],
    goal: '全員と話したら、厨房で夕食の支度。そのあと、食堂へ（18時）。',
  },
  search: {
    heading: 'ミナトさんを、さがす',
    rules: [
      ['地図で、場所を選ぶ。', 'そこでさがしている人と話せる。'],
      ['回数の制限は、ない。', '話していると、地図に、行ける場所がふえることがある。'],
      ['見つけたら、そのまま先へ。', '最後は、わたしが3つの中から選ぶ。まちがえても、選びなおせる。'],
    ],
    goal: 'ミナトさんの居場所への、入り口を見つける。',
  },
  x1: {
    heading: '討論の前に、探偵に手がかりを',
    rules: [
      ['地図で、場所を選ぶ。', '探偵が1人ついてくる（わたしひとりで行く場所もある）。'],
      ['紙芝居のあと、わたしが言うヒントを3つから選ぶ。', '相手が自分で気づけるヒントなら、その探偵が手がかりを持つ。次の討論で、その人が自分で気づける。言いすぎ・関係ない話は、はずれ。'],
      ['ひとりで行く場所は、選ぶものはない。', '手がかりが、わたしの手もとに入る（討論で、わたしが渡す）。'],
      [`動ける回数は、${MOVES.x1}回。`, 'はずれても、回数が残っていれば、もう一度行ける。'],
    ],
    goal: '回数がなくなるか、全部手に入れたら、討論へ。',
  },
  x2: {
    heading: '討論の前に、探偵に手がかりを',
    rules: [
      ['地図で、場所を選ぶ。', '探偵が1人ついてくる（わたしひとりで行く場所もある）。'],
      ['紙芝居のあと、わたしが言うヒントを3つから選ぶ。', '相手が自分で気づけるヒントなら、その探偵が手がかりを持つ。次の討論やエンディングで、その人が自分で気づける。言いすぎ・関係ない話は、はずれ。'],
      ['ひとりで行く場所は、選ぶものはない。', '手がかりが、わたしの手もとに入る。'],
      [`動ける回数は、${MOVES.x2}回。`, 'はずれても、回数が残っていれば、もう一度行ける。'],
    ],
    goal: '回数がなくなるか、全部手に入れたら、討論へ。',
  },
};

/** エンディングで、その探偵が推理に使う手がかり（エンディングの文にそろえた。月城＝動機、雨宮＝靴）。持っていないと、真の探偵になれない */
export const ENDING_NEEDS: Record<Det, string[]> = { kiryu: [], kamishiro: ['shoes'], tsukishiro: ['clip', 'note', 'resume'] };

export interface ExploreState {
  x: ExploreId;
  /** 使った回数 */
  used: number;
  /** 手に入れたもの → だれが持っているか */
  got: Record<string, Holder>;
  /** 行った場所 → はずれた回数 */
  misses: Record<string, number>;
  /** 話した場所（talk の場所） */
  seen?: string[];
  /** 地図に出た場所（hidden の場所のうち、opens で出たもの） */
  open?: string[];
}

export const newExplore = (x: ExploreId): ExploreState => ({ x, used: 0, got: {}, misses: {}, seen: [], open: [] });
export const spotsOf = (x: ExploreId): Spot[] => SPOTS.filter((s) => s.x === x);
export const left = (s: ExploreState): number => MOVES[s.x] - s.used;
/** 地図に出ているか */
export const shown = (s: ExploreState, spot: Spot): boolean => !spot.hidden || (s.open ?? []).includes(spot.id);
/** 話した・手に入れた（地図で○） */
export const done = (s: ExploreState, spot: Spot): boolean => (spot.talk ? (s.seen ?? []).includes(spot.id) : s.got[spot.item] !== undefined);
/** その場所に行けるか（地図に出ていて、まだ話していない・手に入れていない・動ける回数が残っている） */
export const canGo = (s: ExploreState, spot: Spot): boolean => shown(s, spot) && !spot.sealed && !spot.watch && left(s) > 0 && !done(s, spot);
/** もう行くところがない（全部手に入れた）か、動けない。ミナトさがしは、入り口を見つけたら */
export const finished = (s: ExploreState): boolean => {
  const spots = spotsOf(s.x);
  const end = spots.find((sp) => sp.ends);
  if (end) return s.got[end.item] !== undefined;
  return left(s) <= 0 || spots.filter((sp) => !sp.sealed && !sp.watch).every((sp) => done(s, sp));
};
/** ここにいた人が、もういない（away の場所が地図に出た） */
export const goneFrom = (s: ExploreState, spot: Spot): boolean => !!spot.away && (s.open ?? []).includes(spot.away);
/** 話した・行ったあとに、after の条件がそろって地図に出る場所 */
function openAfter(s: ExploreState): string[] {
  const spots = spotsOf(s.x);
  const fin = (id: string) => spots.some((sp) => sp.id === id && done(s, sp));
  return spots.filter((sp) => sp.after?.every(fin)).map((sp) => sp.id);
}

/**
 * その場所に行って、choice を選んだ（氷室ひとりの場所・話すだけの場所は choice なし）。
 * 当たりなら、ついてきた探偵（氷室ひとりなら氷室）が手がかりを持つ。話すだけの場所は、話したことになる。opens の場所が地図に出る
 */
export function visit(s: ExploreState, spot: Spot, choice?: number): { state: ExploreState; ok: boolean } {
  if (!canGo(s, spot)) return { state: s, ok: false };
  const ok = spot.ok === undefined || choice === spot.ok;
  const open = ok && spot.opens ? [...new Set([...(s.open ?? []), ...spot.opens])] : (s.open ?? []);
  if (spot.talk) {
    const next = { ...s, used: s.used + 1, seen: [...(s.seen ?? []), spot.id], open };
    return { ok: true, state: { ...next, open: [...new Set([...open, ...openAfter(next)])] } };
  }
  return {
    ok,
    state: {
      ...s,
      used: s.used + 1,
      got: ok ? { ...s.got, [spot.item]: spot.with ?? 'himuro' } : s.got,
      misses: ok ? s.misses : { ...s.misses, [spot.id]: (s.misses[spot.id] ?? 0) + 1 },
      open,
    },
  };
}
/** その探索で、地図に出す階（自由行動は地下を出さない。ミナトさがしは、地下が開いてから） */
export const floorsOf = (s: ExploreState): Floor[] => (['f2', 'f1', 'b1'] as Floor[]).filter((f) => s.x === 'x1' || s.x === 'x2' || spotsOf(s.x).some((sp) => sp.floor === f && shown(s, sp)));

/** はずれを選んだとき、どちらの「だめ」の話か（explore.txt に書いた、はずれの順。1 か 2） */
export const missNo = (spot: Spot, choice: number): 1 | 2 => ([0, 1, 2].filter((i) => i !== spot.ok).indexOf(choice) === 0 ? 1 : 2);

/** 討論で、探偵が持っていないもの（討論の held のうち、探索で手に入らなかったもの） → Debate の lack */
export function lackFor(held: Record<Det, string[]>, ...states: (ExploreState | null | undefined)[]): string[] {
  const got = Object.assign({}, ...states.map((s) => s?.got ?? {})) as Record<string, Holder>;
  return Object.entries(held).flatMap(([d, items]) => items.filter((i) => got[i] !== d));
}

/** エンディングの手がかりを持っていない探偵（真の探偵になれない） */
export function missingEnding(...states: (ExploreState | null | undefined)[]): Det[] {
  const got = Object.assign({}, ...states.map((s) => s?.got ?? {})) as Record<string, Holder>;
  return (Object.keys(ENDING_NEEDS) as Det[]).filter((d) => ENDING_NEEDS[d].some((i) => got[i] !== d));
}
