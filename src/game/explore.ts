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
 * 画面は src/ui/Explore.tsx。テストは tests/explore.test.ts
 */
import type { Det } from '../debate/data';

export type ExploreId = 'x1' | 'x2';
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
  /** 当たりの選択肢（0〜2。explore.txt に書いた順） */
  ok?: number;
  /** 地図（public/map/<floor>.jpg）の上で、立ち絵の足もとを置くところ（絵の左上からの %）。12/21 本人「2D キャラをマップの上に配置」 */
  at: [number, number];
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
};

export const SPOTS: Spot[] = [
  // ---- 探索1（討論1「地下の密室」の前）
  { id: 'x1-doors', x: 'x1', floor: 'b1', place: '地下の廊下', with: 'kiryu', item: 'K4', ok: 0, at: [49.7, 57] },
  { id: 'x1-kitchen', x: 'x1', floor: 'f1', place: '厨房', with: null, item: 'K1', at: [30.4, 45] },
  { id: 'x1-clip', x: 'x1', floor: 'f1', place: 'リビングの機械', with: 'tsukishiro', item: 'clip', ok: 0, at: [14, 64] },
  // ---- 探索2（討論2「やにかわの説を崩す」の前）
  { id: 'x2-reserve', x: 'x2', floor: 'f1', place: 'リビングの機械', with: null, item: 'E1', at: [11, 58] },
  { id: 'x2-cam', x: 'x2', floor: 'f2', place: '2階の廊下', with: 'kamishiro', item: 'E2', ok: 0, at: [33, 57] },
  { id: 'x2-phone', x: 'x2', floor: 'f1', place: 'リビングのテーブル', with: 'kamishiro', item: 'E4', ok: 0, at: [22, 74] },
  { id: 'x2-blood', x: 'x2', floor: 'f1', place: '離れ', with: 'kiryu', item: 'E3', ok: 1, at: [83, 61] },
  { id: 'x2-word', x: 'x2', floor: 'f1', place: '物置の前', with: 'tsukishiro', item: 'E5', ok: 2, at: [46, 51] },
  { id: 'x2-note', x: 'x2', floor: 'f2', place: 'ミナトの控室', with: 'tsukishiro', item: 'note', ok: 1, at: [49.7, 71] },
  { id: 'x2-resume', x: 'x2', floor: 'f2', place: '氷室の控室', with: 'tsukishiro', item: 'resume', ok: 2, at: [12.3, 71] },
  { id: 'x2-shoes', x: 'x2', floor: 'f1', place: '玄関', with: 'kamishiro', item: 'shoes', ok: 2, at: [33, 80] },
];

/** 動ける回数（はずれても、もう一度行けるように、少しだけ多め） */
export const MOVES: Record<ExploreId, number> = { x1: 4, x2: 10 };
export const EXPLORE_NAME: Record<ExploreId, string> = { x1: '探索1', x2: '探索2' };
/** 時刻（入りの紙芝居と合わせる） */
export const EXPLORE_TIME: Record<ExploreId, string> = { x1: '22:30', x2: '23:30' };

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
}

export const newExplore = (x: ExploreId): ExploreState => ({ x, used: 0, got: {}, misses: {} });
export const spotsOf = (x: ExploreId): Spot[] => SPOTS.filter((s) => s.x === x);
export const left = (s: ExploreState): number => MOVES[s.x] - s.used;
/** その場所に行けるか（まだ手に入れていない・動ける回数が残っている） */
export const canGo = (s: ExploreState, spot: Spot): boolean => left(s) > 0 && s.got[spot.item] === undefined;
/** もう行くところがない（全部手に入れた）か、動けない */
export const finished = (s: ExploreState): boolean => left(s) <= 0 || spotsOf(s.x).every((sp) => s.got[sp.item] !== undefined);

/**
 * その場所に行って、choice を選んだ（氷室ひとりの場所は choice なし）。
 * 当たりなら、ついてきた探偵（氷室ひとりなら氷室）が手がかりを持つ
 */
export function visit(s: ExploreState, spot: Spot, choice?: number): { state: ExploreState; ok: boolean } {
  if (!canGo(s, spot)) return { state: s, ok: false };
  const ok = spot.with === null || choice === spot.ok;
  return {
    ok,
    state: {
      ...s,
      used: s.used + 1,
      got: ok ? { ...s.got, [spot.item]: spot.with ?? 'himuro' } : s.got,
      misses: ok ? s.misses : { ...s.misses, [spot.id]: (s.misses[spot.id] ?? 0) + 1 },
    },
  };
}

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
