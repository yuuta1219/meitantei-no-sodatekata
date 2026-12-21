/**
 * セーブ（12/22。β版の感想「セーブのスロットがほしい（10個くらい）」「途中で保存したい・どこから再開かわかりにくい」）。
 * 10個のスロットを localStorage の smaho.saves に残す。章の頭の自動の「つづきから」（App.tsx の CHECKPOINT）とは別。
 * - 紙芝居: そのページから（page・line）
 * - 探索の地図: 行った場所・手に入れたものごと（explore）
 * - 討論: 討論の頭から（討論の途中は残せない。スロットに「討論1の頭から」と出す）
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Det } from '../debate/data';
import type { GState } from '../debate/rounds';
import type { ExploreState } from './explore';
import type { Ending } from './mystery';

export const SLOTS = 10;

/** ゲームの進み具合（App.tsx が持っているもの） */
export interface SaveBase {
  screen: string;
  x1: ExploreState | null;
  x2: ExploreState | null;
  d1: GState | null;
  grown: Det[];
  end: Ending;
}
/** いまの画面が足すもの（どこから再開するか） */
export interface SaveWhere {
  /** スロットに出す、再開する場所（例:「1章 ページ12」「探索1の地図」「討論1の頭から」） */
  where: string;
  /** そのとき画面に出ていた文（スロットに少しだけ出す） */
  text?: string;
  page?: number;
  line?: number;
  explore?: ExploreState;
}
export interface SaveData extends SaveBase, SaveWhere {
  at: number;
}

const KEY = 'smaho.saves';
function load(): (SaveData | null)[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (Array.isArray(v)) return Array.from({ length: SLOTS }, (_, i) => v[i] ?? null);
  } catch {
    /* こわれていたら、空にする */
  }
  return Array(SLOTS).fill(null);
}
let slots: (SaveData | null)[] | null = null;
const listeners = new Set<() => void>();
const all = () => (slots ??= load());
export function writeSlot(i: number, d: SaveData | null): boolean {
  const next = [...all()];
  next[i] = d;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  slots = next;
  listeners.forEach((f) => f());
  return true;
}
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const useSlots = (): (SaveData | null)[] => useSyncExternalStore(subscribe, all, all);

// ---------------------------------------------------------------- いまの画面の「どこから」
/**
 * いま出ている画面が、セーブするときの「どこから」を返す関数を登録する（紙芝居・探索・討論）。
 * 重なっているとき（探索の地図の上の、場所ごとの紙芝居）は、上のものから聞いて、null なら下のものに聞く
 */
const stack: { fn: () => SaveWhere | null }[] = [];
export const currentWhere = (): SaveWhere | null => {
  for (let i = stack.length - 1; i >= 0; i--) {
    const w = stack[i].fn();
    if (w) return w;
  }
  return null;
};
/** 画面のコンポーネントで使う。fn は毎回新しくてよい（いちばん新しいものを使う） */
export function useSaveWhere(fn: () => SaveWhere | null): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const item = { fn: () => ref.current() };
    stack.push(item);
    return () => {
      const i = stack.indexOf(item);
      if (i >= 0) stack.splice(i, 1);
    };
  }, []);
}
