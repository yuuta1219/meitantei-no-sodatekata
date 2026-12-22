/**
 * 設定（12/22 本人「右下に、どの画面でも常に音量とか BGM 音量とかいじれるやつ」。β版の感想「音量調節・オート」）。
 * localStorage の smaho.settings に残す。前の「音あり／なし」（smaho.sound）は、はじめて読むときに mute へ引きつぐ。
 * どの画面で開いても同じ。画面は src/ui/SystemHost.tsx（設定・セーブ・ロード・ログ・メモのパネル）。
 */
import { useSyncExternalStore } from 'react';

export type TextSpeed = 'slow' | 'normal' | 'fast' | 'instant';
export interface Settings {
  /** 全体の音量（0〜1） */
  master: number;
  bgm: number;
  voice: number;
  sfx: number;
  /** 音を全部止める（紙芝居のスピーカー・設定のチェック） */
  mute: boolean;
  /** 文字の出る速さ */
  text: TextSpeed;
  /** オート（声が終わったら、自動で次へ） */
  auto: boolean;
  /** オートで、1行を読み終えてから次へ進むまでの待ち（秒） */
  autoWait: number;
  /**
   * 速さ（12/23 本人「討論パート、紙芝居、探索パートすべて 1.2倍、1.5倍、2倍、4倍速を選べるように」）。
   * 紙芝居の文字・オートの待ち・声（playbackRate）・場面の切りかえ、討論の流れるセリフの待ち・カットイン・赤い糸にかける。BGM・効果音・ED の動画にはかけない
   */
  speed: number;
}

const KEY = 'smaho.settings';
const DEFAULT: Settings = { master: 1, bgm: 1, voice: 1, sfx: 1, mute: false, text: 'normal', auto: false, autoWait: 1.2, speed: 1 };
/** 1文字を出す間隔（ミリ秒）。0 = すぐ全部 */
export const TYPE_MS: Record<TextSpeed, number> = { slow: 48, normal: 28, fast: 12, instant: 0 };
export const TEXT_NAME: Record<TextSpeed, string> = { slow: 'おそい', normal: 'ふつう', fast: 'はやい', instant: 'すぐ' };

function load(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object') return { ...DEFAULT, ...s };
    return { ...DEFAULT, mute: localStorage.getItem('smaho.sound') === 'off' };
  } catch {
    return { ...DEFAULT };
  }
}

let cur: Settings | null = null;
const listeners = new Set<() => void>();
export const getSettings = (): Settings => (cur ??= load());
export function setSettings(patch: Partial<Settings>): void {
  cur = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cur));
  } catch {
    /* 保存できなくても、このあいだは効く */
  }
  listeners.forEach((f) => f());
}
export function subscribeSettings(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
export const useSettings = (): Settings => useSyncExternalStore(subscribeSettings, getSettings, getSettings);

/** 選べる速さ（押すたびに、この順でかわる） */
export const SPEEDS = [1, 1.2, 1.5, 2, 4] as const;
/** いまの速さ（おかしな値なら 1） */
export const speedNow = (): number => {
  const v = getSettings().speed;
  return (SPEEDS as readonly number[]).includes(v) ? v : 1;
};
/** 待ちの時間（ミリ秒）を、いまの速さで割る */
export const bySpeed = (ms: number): number => ms / speedNow();
/** 次の速さ（×4 のつぎは ×1） */
export const nextSpeed = (v: number): number => SPEEDS[((SPEEDS as readonly number[]).indexOf(v) + 1) % SPEEDS.length];
export const speedLabel = (v: number): string => `×${v}`;

/** 実際にかける音量（ミュート・全体の音量もかけたもの） */
export function volOf(kind: 'bgm' | 'voice' | 'sfx' | 'master'): number {
  const s = getSettings();
  if (s.mute) return 0;
  return kind === 'master' ? s.master : s.master * s[kind];
}

// ---------------------------------------------------------------- どのパネルを開いているか
export type PanelName = 'settings' | 'save' | 'load' | 'log' | 'memo';
let panel: PanelName | null = null;
const panelListeners = new Set<() => void>();
export const getPanel = (): PanelName | null => panel;
export function openPanel(p: PanelName | null): void {
  panel = p;
  panelListeners.forEach((f) => f());
}
/** パネルが開いた・閉じたら呼ぶ（画面の操作の音。src/ui/uiSound.ts） */
export const subscribePanel = (f: () => void) => {
  panelListeners.add(f);
  return () => panelListeners.delete(f);
};
export const usePanel = (): PanelName | null => useSyncExternalStore(subscribePanel, getPanel, getPanel);
