/**
 * BGM（12/21。Suno で本人が作った曲。public/bgm/<名前>.mp3。音量は loudnorm I=-18 でそろえてある）。
 *
 * - 鳴らすのは playBgm(名前) だけ。同じ曲がもう鳴っていれば、そのまま続ける（ページをめくるたびに頭から鳴りなおさない）
 * - 曲を変えるときは、前の曲を 0.8 秒で小さくしながら、次の曲を大きくする（重ねて切りかえる）
 * - 開発中のホットリロードで2つ鳴らないように、鳴っている曲は window に持たせる
 * - まだ無い曲は FALLBACK の曲で代わりに鳴らす。代わりも無い（null）ときは、いま鳴っている曲をそのまま続ける
 * - 紙芝居の右上のスピーカー（smaho.sound）を切ると、BGM も止まる
 * - どの場面・どのページで、どの曲にするかは bgmCues.ts
 */
import { soundIsOn } from './script';
import { subscribeSettings, volOf } from '../ui/settings';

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

type Slot = { name: string; el: HTMLAudioElement; fade?: number };
/** 鳴っている曲（window に持たせる。テストでは window が無いので、使うときに読む） */
const g = (): { __bgm?: Slot | null } => window as unknown as { __bgm?: Slot | null };

function fadeTo(s: Slot, to: number, done?: () => void) {
  window.clearInterval(s.fade);
  const from = s.el.volume;
  const t0 = performance.now();
  s.fade = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / FADE_MS);
    s.el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) {
      window.clearInterval(s.fade);
      done?.();
    }
  }, 40);
}

/** 自動再生が止められたら、次に画面を押したときに鳴らしなおす */
function tryPlay(el: HTMLAudioElement) {
  el.play().catch(() => {
    const again = () => {
      window.removeEventListener('pointerdown', again);
      window.removeEventListener('keydown', again);
      if (g().__bgm?.el === el && soundIsOn()) void el.play().catch(() => undefined);
    };
    window.addEventListener('pointerdown', again);
    window.addEventListener('keydown', again);
  });
}

/** 曲を鳴らす（base = public/ への道のり。ゲームは /play/ にあるので '../'） */
export function playBgm(name: string, base = '../'): void {
  const real = resolveBgm(name);
  if (!real) return;
  const cur = g().__bgm;
  if (cur && cur.name === real) {
    // 同じ曲: 消えかけていたら、もどす
    if (soundIsOn() && cur.el.paused && !ONCE.has(real)) tryPlay(cur.el);
    fadeTo(cur, target());
    return;
  }
  if (cur) {
    const old = cur;
    fadeTo(old, 0, () => old.el.pause());
  }
  const el = new Audio(`${base}bgm/${real}.mp3`);
  el.loop = !ONCE.has(real);
  el.volume = 0;
  const s: Slot = { name: real, el };
  g().__bgm = s;
  if (!soundIsOn()) return;
  tryPlay(el);
  fadeTo(s, target());
}

/** 曲を止める（ED の動画・最後のページなど） */
export function stopBgm(): void {
  const cur = g().__bgm;
  if (!cur) return;
  g().__bgm = null;
  fadeTo(cur, 0, () => cur.el.pause());
}

/** 音を止める・音量を変えたとき（設定）。止めたら一時停止、出したら続きから */
export function applyBgmSettings(): void {
  const cur = g().__bgm;
  if (!cur || cur.el.ended) return;
  if (soundIsOn()) {
    if (cur.el.paused) tryPlay(cur.el);
    window.clearInterval(cur.fade);
    cur.el.volume = Math.min(1, target());
  } else fadeTo(cur, 0, () => cur.el.pause());
}
if (typeof window !== 'undefined') subscribeSettings(applyBgmSettings);
