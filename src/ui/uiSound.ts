/**
 * 画面の操作の音（12/22 本人「タイトル画面、カーソルをそれぞれに合わせたら音が鳴ってほしい。クリックも。シャンみたいな音。
 * 設定をいじる時とかも、全体的にそれに合った音」）。
 * ボタンひとつずつに書かなくても鳴るように、document でまとめて受ける（installUiSound。src/main.tsx で1回だけ呼ぶ）。
 *
 * - カーソルを合わせる → hover（短い「シャン」）。キーボードで選ぶ（タイトルの ↑↓・Tab）ときも
 * - 押す → decide（「シャン」＋「チリン」）。もどる・閉じる → back（低くこもった「シャン」）
 * - 切りかえ（オート・音・チェック・タブ・文字の速さ）→ toggle。スライダーを動かす → tick（小さく）
 * - パネル（ログ・セーブ・ロード・メモ・設定・記録）を開く → open。セーブ・ロードできた → save
 * - はじめの「クリックして はじめる」→ start（「しゃらーん」）。押せないボタン → buzz
 *
 * 鳴らさないもの: 紙芝居の絵・文を押して進む（.ks はボタンではないので、もともと鳴らない）、
 *   討論の赤い言葉（.fl-red。討論の音がある）、討論で見せる記録を押したとき（.dg-gi。当たり・まちがいの音がある）、ED の動画のあいだ（.ed）
 * ボタンごとに変えたいときは data-sfx="none|hover|decide|back|close|open|toggle|tick|save|start"（close は back と同じ音）
 *
 * 音は効果音ラボ（どこから取って、どう切ったかは templates/sfx-sources.md）。public/sfx/ui-*.mp3。
 * 音量は、ほかの効果音と同じ（SFX_VOLUME × 設定の効果音の音量。音を止めていたら鳴らさない）に、種類ごとの GAIN をかける
 */
import { SFX_VOLUME, soundIsOn } from '../story/script';
import { getPanel, subscribePanel, volOf } from './settings';

export type UiKind = 'hover' | 'decide' | 'back' | 'open' | 'toggle' | 'tick' | 'save' | 'start' | 'buzz';
export const UI_KINDS: UiKind[] = ['hover', 'decide', 'back', 'open', 'toggle', 'tick', 'save', 'start', 'buzz'];

/** 種類 → 鳴らすファイル（public/sfx/<名前>.mp3） */
export const UI_FILE: Record<UiKind, string> = {
  hover: 'ui-hover',
  decide: 'ui-decide',
  back: 'ui-back',
  open: 'ui-open',
  toggle: 'ui-tick',
  tick: 'ui-tick',
  save: 'ui-save',
  start: 'ui-start',
  buzz: 'ui-buzz',
};
/** 種類ごとの音量（SFX_VOLUME にかける）。カーソルとスライダーは何度も鳴るので小さく。うるさい・小さいと言われたら、ここを変える */
const GAIN: Record<UiKind, number> = { hover: 0.45, decide: 0.7, back: 0.6, open: 0.65, toggle: 0.6, tick: 0.3, save: 0.8, start: 0.9, buzz: 0.45 };
/** 同じときに鳴りそうになったら、大きいほうを1つだけ鳴らす（例: 「セーブ」を押す＝decide と、パネルが開く＝open → open） */
const PRIORITY: Record<UiKind, number> = { hover: 0, tick: 1, buzz: 1, toggle: 2, decide: 2, back: 3, open: 3, save: 4, start: 5 };
/** data-sfx の値 → 種類 */
const ATTR: Record<string, UiKind | null> = { none: null, hover: 'hover', decide: 'decide', back: 'back', close: 'back', open: 'open', toggle: 'toggle', tick: 'tick', save: 'save', start: 'start' };

// ---------------------------------------------------------------- どの音にするか（DOM を使わずに決める。tests/ui-sound.test.ts）

/** 押した・カーソルを合わせた要素から、上へたどった1つずつ（[0] が要素そのもの） */
export interface UiNode {
  tag: string;
  /** class 属性そのまま（空白区切り） */
  cls?: string;
  /** input の type */
  type?: string;
  role?: string;
  /** data-sfx */
  sfx?: string;
  disabled?: boolean;
}
const hasClass = (n: UiNode, c: string) => ` ${n.cls ?? ''} `.includes(` ${c} `);
const CONTROL_ROLES = new Set(['button', 'tab', 'menuitem', 'option', 'checkbox', 'switch', 'link']);
const isControl = (n: UiNode) =>
  n.tag === 'button' || n.tag === 'a' || n.tag === 'select' || n.tag === 'summary' || n.tag === 'input' || (!!n.role && CONTROL_ROLES.has(n.role)) || n.sfx !== undefined;

/**
 * ev: hover = カーソルを合わせた／click = 押した／down = 押しはじめた（押せないボタンのブザーだけ）。
 * 鳴らさないときは null
 */
export function uiKindOf(path: UiNode[], ev: 'hover' | 'click' | 'down'): UiKind | null {
  // ED の動画のあいだは、何も鳴らさない
  if (path.some((n) => hasClass(n, 'ed'))) return null;
  const c = path.find(isControl);
  if (!c) return null;
  // 討論の赤い言葉は、討論の音（糸・まちがい）だけ
  if (hasClass(c, 'fl-red')) return null;
  if (c.disabled) return ev === 'down' ? 'buzz' : null;
  if (ev === 'down') return null;
  if (c.sfx === 'none') return null;
  const textInput = c.tag === 'input' && !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(c.type ?? 'text');
  if (ev === 'hover') return c.tag === 'input' && (c.type === 'range' || textInput) ? null : 'hover';
  // スライダーは、動かしているあいだの tick（installUiSound の input）。文字を打つ欄は鳴らさない
  if (c.tag === 'input' && (c.type === 'range' || textInput)) return null;
  if (c.sfx !== undefined && c.sfx in ATTR) return ATTR[c.sfx];
  // 討論で見せる記録: 当たり・まちがいの音がある
  if (hasClass(c, 'dg-gi')) return null;
  if (c.tag === 'input' && (c.type === 'checkbox' || c.type === 'radio')) return 'toggle';
  if (hasClass(c, 'hub-close')) return 'back';
  return 'decide';
}

/** いくつか同時に鳴りそうなとき、どれを鳴らすか（優先の高いもの。同じなら、あとから来たもの） */
export function pickUi(kinds: UiKind[]): UiKind | null {
  let best: UiKind | null = null;
  for (const k of kinds) if (best === null || PRIORITY[k] >= PRIORITY[best]) best = k;
  return best;
}

// ---------------------------------------------------------------- 鳴らす

const BASE = '../sfx/';
/** 同じ音を続けて鳴らせるように、1つの音に数個ずつ（カーソルは速く動かすので多め） */
const pool = new Map<string, HTMLAudioElement[]>();
const poolIdx = new Map<string, number>();
function audioOf(file: string): HTMLAudioElement {
  let list = pool.get(file);
  if (!list) {
    list = Array.from({ length: file === 'ui-hover' || file === 'ui-tick' ? 4 : 2 }, () => {
      const a = new Audio(`${BASE}${file}.mp3`);
      a.preload = 'auto';
      return a;
    });
    pool.set(file, list);
  }
  // 止まっているものを使う。全部鳴っていたら、いちばん前に鳴らしたもの
  const free = list.find((a) => a.paused || a.ended);
  if (free) return free;
  const i = ((poolIdx.get(file) ?? -1) + 1) % list.length;
  poolIdx.set(file, i);
  return list[i];
}

function play(kind: UiKind): void {
  if (!soundIsOn()) return;
  // ED の動画のあいだは鳴らさない（動画の歌にかぶる）
  if (typeof document !== 'undefined' && document.querySelector('.ed')) return;
  const vol = SFX_VOLUME * volOf('sfx') * GAIN[kind];
  if (vol <= 0) return;
  try {
    const a = audioOf(UI_FILE[kind]);
    a.pause();
    a.currentTime = 0;
    a.volume = Math.min(1, vol);
    void a.play().catch(() => undefined);
  } catch {
    /* 音が鳴らなくても、遊べる */
  }
}

/** 同じ1回の操作（クリック → パネルが開く など）で来た音を集めて、1つだけ鳴らす */
let pending: UiKind[] = [];
let flushTimer = 0;
/** 大きい音のすぐあとは、カーソルの音を鳴らさない（押したあと、出てきたボタンの上にカーソルがあるとき） */
let quietUntil = 0;
let lastHoverAt = 0;
let lastTickAt = 0;
const hoverAt = new WeakMap<object, number>();
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function flush() {
  flushTimer = 0;
  const k = pickUi(pending);
  pending = [];
  if (!k) return;
  const t = now();
  if (k === 'hover') {
    if (t < quietUntil || t - lastHoverAt < 50) return;
    lastHoverAt = t;
  } else if (k === 'tick') {
    if (t - lastTickAt < 70) return;
    lastTickAt = t;
  } else {
    quietUntil = t + (k === 'start' ? 700 : 150);
  }
  play(k);
}

/** 画面の操作の音を1つ鳴らす（キーボードで選んだ・セーブできた など、クリックでないときに呼ぶ） */
export function uiSound(kind: UiKind): void {
  pending.push(kind);
  if (!flushTimer) flushTimer = window.setTimeout(flush, 0);
}

// ---------------------------------------------------------------- document でまとめて受ける

function pathOf(target: EventTarget | null): { path: UiNode[]; control: Element | null } {
  const path: UiNode[] = [];
  let control: Element | null = null;
  let el = target instanceof Element ? target : null;
  for (let i = 0; el && i < 14; i++, el = el.parentElement) {
    const n: UiNode = {
      tag: el.tagName.toLowerCase(),
      cls: el.getAttribute('class') ?? undefined,
      type: el.tagName === 'INPUT' ? (el as HTMLInputElement).type : undefined,
      role: el.getAttribute('role') ?? undefined,
      sfx: el.getAttribute('data-sfx') ?? undefined,
      disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
    };
    path.push(n);
    if (!control && isControl(n)) control = el;
  }
  return { path, control };
}

let installed = false;
/** 画面の操作の音を入れる（ゲームの /play/ で1回だけ。src/main.tsx） */
export function installUiSound(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  // 先に読みこんでおく（はじめのカーソルで、音がおくれないように）
  for (const f of new Set(Object.values(UI_FILE))) audioOf(f);

  // カーソルを合わせた（マウス・ペンだけ。指でさわったときは、押したときの音だけ）
  let lastControl: Element | null = null;
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return;
      const { path, control } = pathOf(e.target);
      if (control === lastControl) return;
      lastControl = control;
      if (!control || uiKindOf(path, 'hover') !== 'hover') return;
      const t = now();
      if (t - (hoverAt.get(control) ?? -1e9) < 150) return;
      hoverAt.set(control, t);
      uiSound('hover');
    },
    true,
  );
  // 押した（キーボードの Enter・Space でボタンを押したときも click が来る）
  document.addEventListener(
    'click',
    (e) => {
      const k = uiKindOf(pathOf(e.target).path, 'click');
      if (k) uiSound(k);
    },
    true,
  );
  // 押せないボタンを押した
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (uiKindOf(pathOf(e.target).path, 'down') === 'buzz') uiSound('buzz');
    },
    true,
  );
  // スライダーを動かしている
  document.addEventListener(
    'input',
    (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.type === 'range' && el.getAttribute('data-sfx') !== 'none') uiSound('tick');
    },
    true,
  );
  // Tab でボタンを選んだ（マウスで押したときのフォーカスでは鳴らさない）
  document.addEventListener(
    'focusin',
    (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      try {
        if (!el.matches(':focus-visible')) return;
      } catch {
        return;
      }
      const { path, control } = pathOf(el);
      if (control === lastControl) return;
      lastControl = control;
      if (control && uiKindOf(path, 'hover') === 'hover') uiSound('hover');
    },
    true,
  );
  // パネル（ログ・セーブ・ロード・メモ・設定）が開いた・閉じた（src/ui/settings.ts の openPanel）
  let prev = getPanel();
  subscribePanel(() => {
    const p = getPanel();
    if (p && p !== prev) uiSound('open');
    else if (!p && prev) uiSound('back');
    prev = p;
  });
}
