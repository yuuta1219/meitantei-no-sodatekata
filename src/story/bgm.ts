/**
 * BGM（12/21。Suno で本人が作った曲。public/bgm/<名前>.mp3。音量は loudnorm I=-18 でそろえてある）。
 *
 * - 鳴らすのは playBgm(名前) だけ。同じ曲がもう鳴っていれば、そのまま続ける（ページをめくるたびに頭から鳴りなおさない）
 * - 曲を変えるときは、前の曲を 0.8 秒で小さくしながら、次の曲を大きくする（重ねて切りかえる）
 * - 開発中のホットリロードで2つ鳴らないように、鳴っている曲は window に持たせる
 * - 再生を止められても、見張り役と「どこかを押したとき」で、いまの曲にもどす（下の installBgmWatch。12/22）
 * - まだ無い曲は FALLBACK の曲で代わりに鳴らす。代わりも無い（null）ときは、いま鳴っている曲をそのまま続ける
 * - 紙芝居の右上のスピーカー（smaho.sound）を切ると、BGM も止まる
 * - どの場面・どのページで、どの曲にするかは bgmCues.ts
 */
import { soundIsOn } from './script';
import { subscribeSettings, volOf } from '../ui/settings';
import { markHeard } from './bgmRoom';
import { spareAudio } from '../ui/iosAudio';

/** BGM の音量（声は 1、効果音は SFX_VOLUME）。うるさいと言われたら、ここだけ下げる（曲ごとにいじらない）。遊ぶ人の設定（src/ui/settings.ts）は、これにかける */
export const BGM_VOLUME = 0.2;
/** いまかける音量（設定の全体×BGM） */
const target = () => BGM_VOLUME * volOf('bgm');
const FADE_MS = 800;

/** public/bgm にある曲。本人から曲が来たら、ここに足す（tests/bgm.test.ts で、ファイルがあるか確かめる） */
export const HAVE = [
  'title',
  'island-day',
  'dusk-terrace',
  'dinner',
  'night-calm',
  'incident',
  'search-night',
  'basement',
  'yanikawa-theory',
  'himuro-theme',
  'memory',
  'explore',
  'debate-1',
  'debate-2',
  'truth-approach',
  'choice',
  'answer',
  'himuro-laugh',
  'dawn',
] as const;

/** まだ無い曲の代わり（12/21 本人「answer と true-confession は同じでいい」）。null = 曲を変えない */
export const FALLBACK: Record<string, string | null> = {
  'true-confession': 'answer',
  'mansion-day': 'dinner',
  'live-stream': 'night-calm',
  'bad-end': 'himuro-theme',
  'ship-end': 'dawn',
  titledrop: null,
};

/** 1回だけ流して、くり返さない曲（短いジングル） */
const ONCE = new Set(['incident', 'titledrop']);

/** 名前を、実際に鳴らす曲にする。null = いまの曲のまま */
export function resolveBgm(name: string): string | null {
  let n: string | null = name;
  for (let i = 0; n && i < 5; i++) {
    if ((HAVE as readonly string[]).includes(n)) return n;
    n = FALLBACK[n] ?? null;
  }
  return null;
}

/**
 * 12/22 本人「たまに BGM 切りかわらない」。前は、新しい曲の再生をブラウザに止められる（読みこみの失敗・押したとき以外の再生をきらうブラウザ）と、
 * 次に画面を押すまで鳴らなかった（オートで進めていると、ずっと鳴らない。ボタンの帯や選択肢は押したことを外に伝えないので、そこを押しても鳴らない）。
 * いまは、次の4つで、かならず「いまの曲」にもどる:
 *   - 見張り役（WATCH_MS ごと）: いまの曲が止まっていたら鳴らしなおす。読みこみに失敗していたら読みなおす（RELOAD_MAX 回まで）。
 *     消えるはずの前の曲が、まだ鳴っていたら止める。音量が設定とずれていたら直す
 *   - どこを押しても（ほかの処理より先に受けとる）、いまの曲が止まっていたら鳴らす
 *   - 曲の入れ物（Audio）は使いまわす（一度鳴らせた入れ物は、押したとき以外でも鳴らせるブラウザがある）
 *   - 音を消しているあいだは、同じ曲でも音量をもどさない
 */
const WATCH_MS = 1000;
const RELOAD_MAX = 5;
/** 前の曲を小さくしはじめてから、これだけたっても鳴っていたら、見張り役が止める */
const RETIRE_GRACE_MS = FADE_MS + 1500;

type Slot = { name: string; src: string; el: HTMLAudioElement; fade?: number; retiredAt?: number; reloads?: number };
type State = {
  /** いまの曲 */
  __bgm?: Slot | null;
  /** 小さくしている途中の、前の曲 */
  __bgmOld?: Slot[];
  /** 使いまわす入れ物 */
  __bgmPool?: HTMLAudioElement[];
  __bgmWatch?: number;
  __bgmKick?: () => void;
};
/** 鳴っている曲（window に持たせる。テストでは window が無いので、使うときに読む） */
const g = (): State => window as unknown as State;

function fadeTo(s: Slot, to: number, done?: () => void) {
  window.clearInterval(s.fade);
  const from = s.el.volume;
  const t0 = performance.now();
  s.fade = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / FADE_MS);
    s.el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) {
      window.clearInterval(s.fade);
      s.fade = undefined;
      done?.();
    }
  }, 40);
}

/** 鳴っているはずか（音を出す設定で、1回だけの曲なら、まだ終わっていない） */
const shouldPlay = (s: Slot) => soundIsOn() && !(ONCE.has(s.name) && s.el.ended);

/** 止まっていたら鳴らす。読みこみに失敗していたら、読みなおしてから（失敗は、見張り役が次にまた試す） */
function kick(s: Slot) {
  if (!shouldPlay(s)) return;
  if (s.el.error) {
    if ((s.reloads ?? 0) >= RELOAD_MAX) return;
    s.reloads = (s.reloads ?? 0) + 1;
    s.el.src = s.src;
    s.el.load();
  }
  if (s.el.paused) void s.el.play().catch(() => undefined);
}

/** 前の曲を、小さくしてから止める。止めた入れ物は、使いまわしにもどす */
function retire(s: Slot) {
  const st = g();
  s.retiredAt = performance.now();
  (st.__bgmOld ??= []).push(s);
  fadeTo(s, 0, () => drop(s));
}
function drop(s: Slot) {
  const st = g();
  window.clearInterval(s.fade);
  s.fade = undefined;
  s.el.volume = 0;
  s.el.pause();
  st.__bgmOld = (st.__bgmOld ?? []).filter((o) => o !== s);
  const pool = (st.__bgmPool ??= []);
  if (pool.length < 3 && !pool.includes(s.el) && st.__bgm?.el !== s.el) pool.push(s.el);
}

/** 見張り役（WATCH_MS ごと） */
function watch() {
  const st = g();
  const now = performance.now();
  for (const o of [...(st.__bgmOld ?? [])]) if (now - (o.retiredAt ?? now) > RETIRE_GRACE_MS) drop(o);
  const cur = st.__bgm;
  if (!cur || !shouldPlay(cur)) return;
  kick(cur);
  if (cur.fade === undefined && Math.abs(cur.el.volume - Math.min(1, target())) > 0.01) cur.el.volume = Math.min(1, target());
}

/** 曲を鳴らす（base = public/ への道のり。ゲームは /play/ にあるので '../'） */
export function playBgm(name: string, base = '../'): void {
  const real = resolveBgm(name);
  if (!real) return;
  // 記録の「BGM」で、聞いた曲として開く（src/story/bgmRoom.ts。12/23）
  markHeard(real);
  const st = g();
  const cur = st.__bgm;
  if (cur && cur.name === real) {
    // 同じ曲: 止まっていたら鳴らして、消えかけていたら、もどす（音を消しているあいだは、もどさない）
    if (!soundIsOn()) return;
    kick(cur);
    fadeTo(cur, target());
    return;
  }
  if (cur) retire(cur);
  const src = `${base}bgm/${real}.mp3`;
  // iPhone では、押した瞬間に用意した入れ物から（src/ui/iosAudio.ts。PC・Android は new Audio）
  const el = st.__bgmPool?.pop() ?? spareAudio();
  el.loop = !ONCE.has(real);
  el.volume = 0;
  el.src = src;
  const s: Slot = { name: real, src, el };
  st.__bgm = s;
  if (!soundIsOn()) return;
  kick(s);
  fadeTo(s, target());
}

/** 曲を止める（ED の動画・最後のページなど） */
export function stopBgm(): void {
  const cur = g().__bgm;
  if (!cur) return;
  g().__bgm = null;
  retire(cur);
}

/** 音を止める・音量を変えたとき（設定）。止めたら一時停止、出したら続きから */
export function applyBgmSettings(): void {
  const cur = g().__bgm;
  if (!cur || (ONCE.has(cur.name) && cur.el.ended)) return;
  if (soundIsOn()) {
    kick(cur);
    window.clearInterval(cur.fade);
    cur.fade = undefined;
    cur.el.volume = Math.min(1, target());
  } else fadeTo(cur, 0, () => cur.el.pause());
}

/** 見張り役と、押したときの鳴らしなおしを、1回だけつける（開発中のホットリロードでは、前のを外してから） */
export function installBgmWatch(): void {
  const st = g();
  const EVENTS = ['pointerdown', 'keydown', 'touchend'] as const;
  window.clearInterval(st.__bgmWatch);
  if (st.__bgmKick) for (const e of EVENTS) window.removeEventListener(e, st.__bgmKick, true);
  st.__bgmWatch = window.setInterval(watch, WATCH_MS);
  st.__bgmKick = () => {
    const cur = g().__bgm;
    if (cur) kick(cur);
  };
  // capture: ボタンの帯や選択肢が、押したことを外に伝えなくても受けとれるように
  for (const e of EVENTS) window.addEventListener(e, st.__bgmKick, true);
}
if (typeof window !== 'undefined') {
  subscribeSettings(applyBgmSettings);
  installBgmWatch();
}
