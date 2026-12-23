/**
 * iPhone・iPad の音（12/23 本人「スマホ対応いけたりできる？縦持ち横持ち」）。
 * iOS のブラウザ（全部 WebKit）は、PC・Android とちがって:
 *   1. 画面を押した瞬間でないと、新しく作った Audio を鳴らせない（オートの声・討論の声・時間で鳴る効果音が鳴らない）
 *   2. Audio の volume を変えられない（いつも 1。BGM が声と同じ大きさになり、設定の音量も効かない）
 * 1 は、画面を押したときに、使いまわす Audio を何個か作って、その場で無音を1回鳴らしておく（押した瞬間に鳴らした Audio は、あとで時間で鳴らせる）。
 *   声・効果音は channelAudio で、この使いまわしの Audio を借りる（声は1つ、効果音は4つを順に）。BGM の入れ物も spareAudio から
 * 2 は、volume を Web Audio の音量（GainNode）に通す。iOS のときだけ HTMLMediaElement の volume と play を差しかえるので、ほかのコードは、そのまま volume を使ってよい。
 *   Web Audio に通すと、マナーモードで鳴らなくなるので、navigator.audioSession.type = 'playback'（iOS 17〜）。Web Audio が動いていないときは通さない（ふつうに鳴る。音量は 1 のまま）
 * PC・Android では、なにもしない（IOS_AUDIO が false。channelAudio は new Audio と同じ）。
 * 開発サーバーでは /play/?iosaudio で、PC の Chrome でも、この形で動かせる（確かめる用）
 */

/** volume を変えられないブラウザ（iOS）か。開発中は ?iosaudio でも */
export const IOS_AUDIO: boolean = (() => {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
  try {
    if (import.meta.env?.DEV && new URLSearchParams(location.search).has('iosaudio')) return true;
    const a = new Audio();
    a.volume = 0.5;
    return Math.abs(a.volume - 0.5) > 0.01;
  } catch {
    return false;
  }
})();

type Ch = 'voice' | 'sfx';
/** 使いまわしの数（声は1つ＝前の声は止めてから次を鳴らすので。効果音は重なるので4つ） */
const SIZE: Record<Ch, number> = { voice: 1, sfx: 4 };
/** 押したときに作っておく、予備の Audio の数（声1・効果音4・BGM の入れ物2＋ゆとり） */
const SPARE = 9;

/** 押した瞬間に無音を鳴らして、あとで鳴らせるようになった Audio */
const spare: HTMLAudioElement[] = [];
let unlocking = 0;
const channels: Record<Ch, { list: HTMLAudioElement[]; i: number }> = { voice: { list: [], i: 0 }, sfx: { list: [], i: 0 } };
let ctx: AudioContext | null = null;
const gains = new WeakMap<HTMLMediaElement, GainNode>();
const vols = new WeakMap<HTMLMediaElement, number>();
let nativePlay: HTMLMediaElement['play'] | null = null;

/** 10ミリ秒の無音（WAV）。押した瞬間に1回鳴らすだけ */
let silent = '';
function silentWav(): string {
  if (silent) return silent;
  const n = 80;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const s = (o: number, t: string) => [...t].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  s(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  s(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  s(36, 'data');
  v.setUint32(40, n, true);
  b.fill(128, 44);
  silent = `data:audio/wav;base64,${btoa(String.fromCharCode(...b))}`;
  return silent;
}

/** Web Audio の音量に通す（1回だけ。動画と、Web Audio が動いていないときは通さない） */
function route(el: HTMLMediaElement): void {
  if (gains.has(el) || !ctx || ctx.state !== 'running' || (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement)) return;
  try {
    const src = ctx.createMediaElementSource(el);
    const g = ctx.createGain();
    g.gain.value = vols.get(el) ?? 1;
    src.connect(g).connect(ctx.destination);
    gains.set(el, g);
  } catch {
    /* 通せなくても、ふつうに鳴る */
  }
}

/** 画面を押したとき: Web Audio を動かす・予備の Audio を作って、無音を鳴らしておく */
function onGesture(): void {
  try {
    if (!ctx) {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = 'playback';
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (C) ctx = new C();
    }
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  } catch {
    ctx = null;
  }
  const lent = channels.voice.list.length + channels.sfx.list.length;
  while (spare.length + unlocking + lent < SPARE) {
    const a = new Audio();
    a.src = silentWav();
    unlocking++;
    const p = (nativePlay ?? HTMLMediaElement.prototype.play).call(a);
    const ok = () => {
      unlocking--;
      // 無音のままなら止める（もう借りられて、べつの音を鳴らしていたら、さわらない）
      if (a.src.startsWith('data:audio/wav')) a.pause();
      spare.push(a);
    };
    if (p && typeof p.then === 'function') p.then(ok, () => unlocking--);
    else ok();
  }
}

/** iOS のときだけ: 押したときの下ごしらえと、volume・play の差しかえ（main.tsx で1回） */
export function installIosAudio(): void {
  if (!IOS_AUDIO || nativePlay) return;
  const P = HTMLMediaElement.prototype;
  nativePlay = P.play;
  const np = nativePlay;
  Object.defineProperty(P, 'volume', {
    configurable: true,
    get(this: HTMLMediaElement) {
      return vols.get(this) ?? 1;
    },
    set(this: HTMLMediaElement, v: number) {
      const x = Math.max(0, Math.min(1, Number(v) || 0));
      vols.set(this, x);
      const g = gains.get(this);
      if (g) g.gain.value = x;
    },
  });
  P.play = function (this: HTMLMediaElement) {
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    route(this);
    return np.call(this);
  };
  // touchend・click・keydown が、iOS で「押した瞬間」として音を鳴らせるもの
  for (const e of ['touchend', 'click', 'keydown'] as const) document.addEventListener(e, onGesture, { capture: true, passive: true });
  // ほかのアプリから戻ったとき、止まった Web Audio を動かしなおす
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  });
  // 開発用: いまの様子（__iosAudio.state()）
  if (import.meta.env?.DEV) {
    const info = (a: HTMLAudioElement) => ({ src: a.src.slice(-40), paused: a.paused, t: +a.currentTime.toFixed(2), vol: vols.get(a) ?? 1, gain: gains.get(a)?.gain.value ?? null });
    (window as unknown as { __iosAudio: object }).__iosAudio = {
      state: () => ({ ctx: ctx?.state ?? null, spare: spare.length, voice: channels.voice.list.map(info), sfx: channels.sfx.list.map(info) }),
    };
  }
}

/**
 * 声・効果音の Audio。PC・Android は new Audio(src)。iOS は、押した瞬間に鳴らしておいた Audio を使いまわす
 * （まだ一度も押されていなければ new Audio）。借りた Audio の onended・onerror・ontimeupdate は、ここで外してから渡す
 */
export function channelAudio(ch: Ch, src: string): HTMLAudioElement {
  if (!IOS_AUDIO) return new Audio(src);
  const c = channels[ch];
  while (c.list.length < SIZE[ch] && spare.length) c.list.push(spare.pop()!);
  if (!c.list.length) return new Audio(src);
  let a = c.list.find((x) => x.paused || x.ended);
  if (!a) {
    c.i = (c.i + 1) % c.list.length;
    a = c.list[c.i];
  }
  a.pause();
  a.onended = a.onerror = a.ontimeupdate = null;
  a.src = src;
  return a;
}

/** BGM の入れ物。iOS は、押した瞬間に鳴らしておいた予備から（無ければ new Audio） */
export function spareAudio(): HTMLAudioElement {
  return (IOS_AUDIO && spare.pop()) || new Audio();
}
