/**
 * 記録の「BGM」（音楽室）と「エンドロール」（12/23 本人「記録に BGM のランも追加して聞けるようにして欲しい。初期は？？？で、エンドロールも見れるようにして欲しい」）。
 * - 曲は bgm.ts の HAVE（本人が Suno で作った19曲）を、ゲームで出てくる順にならべる。題は日本語の場面の名前（本人の題があるものは、それ。himuro-laugh＝The Laughing Waltz）
 * - 聞いた曲だけ開く（まだのものは「？？？」で押せない）。playBgm が鳴らした曲（FALLBACK のあとの、本当に鳴る曲）を localStorage の smaho.bgm に残す
 * - エンドロール（真エンドの ED の動画）は、一度流れたら開く（smaho.ed）
 * - この仕組みを入れる前に遊んだ人は、見たエンディングから、通った場面の曲を1回だけうめる（backfillBgm。gallery.ts の backfillCg と同じ考え）
 * - 全部開放（/play/?go=all）では、曲とエンドロールも全部開く（unlockAllBgm）
 * 画面は src/ui/Records.tsx。ここは、ほかの画面の部品を読みこまない（bgm.ts から呼ぶので、軽く）
 */
import { useSyncExternalStore } from 'react';

export interface BgmTrack {
  /** public/bgm/<name>.mp3 */
  name: string;
  /** 題 */
  title: string;
  /** どの場面の曲か */
  scene: string;
}

/** ゲームで出てくる順 */
export const BGM_TRACKS: BgmTrack[] = [
  { name: 'title', title: '名探偵の育てかた', scene: 'タイトル' },
  { name: 'himuro-theme', title: '氷室', scene: 'プロローグ・20時30分、わたしは離れへ向かう' },
  { name: 'island-day', title: '島の昼', scene: '1章・桟橋に、小さな船が着く' },
  { name: 'dinner', title: '白い館', scene: '1章・館の中と、夕食の席' },
  { name: 'dusk-terrace', title: '夕方のテラス', scene: '1章・テラスで一服する、やにかわさん' },
  { name: 'night-calm', title: '夜のリビング', scene: '1章・配信を待つ夜' },
  { name: 'incident', title: '事件', scene: '1章・配信の中に、覆面の人' },
  { name: 'search-night', title: 'ミナトをさがせ', scene: '2章・離れへ走る' },
  { name: 'basement', title: '地下室', scene: '2章・鉄の扉の小さな窓' },
  { name: 'yanikawa-theory', title: 'やにかわの推理', scene: '2章・練習の討論「やにかわの推理」' },
  { name: 'memory', title: '思い出', scene: '3章・カフェと、ひなのの思い出' },
  { name: 'explore', title: '探索', scene: '探索の地図' },
  { name: 'debate-1', title: '地下の密室', scene: '討論1「地下の密室」' },
  { name: 'truth-approach', title: '真相に近づく', scene: '3章・ボタン／最後の討論' },
  { name: 'choice', title: 'だれに、まかせる？', scene: '3章・選択と、真実をまかせる相手' },
  { name: 'debate-2', title: 'やにかわの説を崩す', scene: '討論2「やにかわの説を崩す」' },
  { name: 'answer', title: '答え', scene: 'エンディング・答え合わせ' },
  { name: 'himuro-laugh', title: 'The Laughing Waltz', scene: '真エンド・わたしは、笑っていた' },
  { name: 'dawn', title: '朝の桟橋', scene: 'エンディング・朝7時の船' },
];

// ---------------------------------------------------------------- 聞いた曲・エンドロール（localStorage）
const KEY = 'smaho.bgm';
const ED_KEY = 'smaho.ed';
let heard: string[] | null = null;
let edSeen: boolean | null = null;
const listeners = new Set<() => void>();
const store = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
function all(): string[] {
  if (heard) return heard;
  try {
    const v = JSON.parse(store()?.getItem(KEY) ?? '[]');
    heard = Array.isArray(v) ? v : [];
  } catch {
    heard = [];
  }
  return heard;
}
function seen(): boolean {
  if (edSeen !== null) return edSeen;
  try {
    edSeen = store()?.getItem(ED_KEY) === '1';
  } catch {
    edSeen = false;
  }
  return edSeen;
}
function save() {
  try {
    store()?.setItem(KEY, JSON.stringify(all()));
    if (seen()) store()?.setItem(ED_KEY, '1');
  } catch {
    /* 残せなくても遊べる */
  }
  snap = { heard: all(), ed: seen() };
  listeners.forEach((f) => f());
}

/** playBgm が曲を鳴らしたとき（bgm.ts から。FALLBACK のあとの、本当に鳴る曲の名前） */
export function markHeard(name: string): void {
  if (!BGM_TRACKS.some((t) => t.name === name) || all().includes(name)) return;
  heard = [...all(), name];
  save();
}
/** 真エンドの ED の動画が流れたとき（EdMovie から） */
export function markEdSeen(): void {
  if (seen()) return;
  edSeen = true;
  save();
}
/** 全部開放（/play/?go=all。なにもしないEND での開放は 12/24 にやめた） */
export function unlockAllBgm(): void {
  heard = [...new Set([...all(), ...BGM_TRACKS.map((t) => t.name)])];
  edSeen = true;
  save();
}
/** テスト用: 読みこんだものを捨てる */
export function resetBgmRoomCache(): void {
  heard = null;
  edSeen = null;
  snap = null;
}

/**
 * この仕組みを入れる前に遊んだ人のために（1回だけ）: 見たエンディングから、通ったはずの場面の曲を開く。
 * 探索・討論の曲は、エンディングまで行けば必ず通る。船（bad）は討論1の時間切れでも来るので、そこまで
 */
const UNTIL_D1 = ['title', 'himuro-theme', 'island-day', 'dinner', 'dusk-terrace', 'night-calm', 'incident', 'search-night', 'basement', 'yanikawa-theory', 'memory', 'explore', 'debate-1'];
const UNTIL_D2 = [...UNTIL_D1, 'truth-approach', 'choice', 'debate-2'];
export function backfillBgm(endings: string[]): void {
  try {
    const s = store();
    if (!s || s.getItem(`${KEY}.bf`)) return;
    s.setItem(`${KEY}.bf`, '1');
  } catch {
    return;
  }
  const add = new Set<string>();
  const story = ['true', 'kiryu', 'kamishiro', 'tsukishiro'];
  if (endings.some((e) => story.includes(e))) [...UNTIL_D2, 'answer', 'dawn'].forEach((n) => add.add(n));
  if (endings.includes('true')) add.add('himuro-laugh');
  if (endings.includes('mad')) [...UNTIL_D1, 'truth-approach', 'choice'].forEach((n) => add.add(n));
  if (endings.includes('bad')) [...UNTIL_D1, 'dawn'].forEach((n) => add.add(n));
  if (endings.includes('nothing')) ['title', 'himuro-theme', 'night-calm', 'answer', 'memory', 'dawn'].forEach((n) => add.add(n));
  const more = [...add].filter((n) => !all().includes(n));
  const ed = endings.includes('true') && !seen();
  if (!more.length && !ed) return;
  heard = [...all(), ...more];
  if (ed) edSeen = true;
  save();
}

let snap: { heard: string[]; ed: boolean } | null = null;
const snapshot = () => (snap ??= { heard: all(), ed: seen() });
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
/** 記録の画面で使う（聞いた曲・エンドロールを見たか） */
export const useBgmRoom = (): { heard: string[]; ed: boolean } => useSyncExternalStore(subscribe, snapshot, snapshot);
export const isHeard = (name: string): boolean => all().includes(name);
export const isEdSeen = (): boolean => seen();
