/**
 * BGM を鳴らすしくみ（src/story/bgm.ts）。12/22 本人「たまに BGM 切りかわらない」。
 * 本物の音は鳴らせないので、にせものの Audio（再生を止められる・読みこみに失敗する、をまねできる）で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeAudio {
  static made: FakeAudio[] = [];
  /** true のあいだ、play() をことわる（押したとき以外の再生をきらうブラウザ・読みこみ中の中断） */
  static block = false;
  src = '';
  loop = false;
  volume = 1;
  paused = true;
  ended = false;
  error: { code: number } | null = null;
  loads = 0;
  constructor(src = '') {
    this.src = src;
    FakeAudio.made.push(this);
  }
  play() {
    if (FakeAudio.block) return Promise.reject(new Error('NotAllowedError'));
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {
    this.loads++;
    this.error = null;
  }
}

let muted = false;
let onSettings: (() => void) | undefined;
const listeners: Record<string, Array<() => void>> = {};
type Bgm = typeof import('../src/story/bgm');
let bgm: Bgm;
const w = globalThis as unknown as Record<string, unknown>;
const cur = () => (w.__bgm as { name: string; el: FakeAudio } | null | undefined) ?? null;
const press = () => listeners.pointerdown?.forEach((f) => f());
/** 曲の名前ごとの、いま鳴っている入れ物 */
const playing = () => FakeAudio.made.filter((a) => !a.paused && a.volume > 0.001).map((a) => a.src.replace(/^.*\//, ''));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'performance', 'Date'] });
  vi.resetModules();
  FakeAudio.made = [];
  FakeAudio.block = false;
  muted = false;
  for (const k of Object.keys(listeners)) delete listeners[k];
  for (const k of ['__bgm', '__bgmOld', '__bgmPool', '__bgmWatch', '__bgmKick']) delete w[k];
  w.window = globalThis;
  w.Audio = FakeAudio;
  w.addEventListener = (e: string, f: () => void) => (listeners[e] ??= []).push(f);
  w.removeEventListener = (e: string, f: () => void) => (listeners[e] = (listeners[e] ?? []).filter((x) => x !== f));
  vi.doMock('../src/story/script', () => ({ soundIsOn: () => !muted }));
  vi.doMock('../src/ui/settings', () => ({
    volOf: () => (muted ? 0 : 1),
    subscribeSettings: (f: () => void) => {
      onSettings = f;
      return () => undefined;
    },
  }));
  bgm = await import('../src/story/bgm');
});
afterEach(() => {
  vi.useRealTimers();
  delete w.window;
  delete w.Audio;
});

describe('BGM を鳴らすしくみ', () => {
  it('曲を変えると、前の曲は小さくなって止まり、次の曲だけが鳴る', async () => {
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1000);
    expect(playing()).toEqual(['dinner.mp3']);
    bgm.playBgm('dawn');
    await vi.advanceTimersByTimeAsync(1000);
    expect(playing()).toEqual(['dawn.mp3']);
    expect(cur()?.el.volume).toBeCloseTo(bgm.BGM_VOLUME);
  });

  it('再生をことわられても、見張り役が鳴らしなおす（押さなくても。オートで進めているとき）', async () => {
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1000);
    FakeAudio.block = true;
    bgm.playBgm('dawn');
    await vi.advanceTimersByTimeAsync(1500);
    expect(playing()).toEqual([]); // 前の曲は消えて、次の曲はまだ鳴れない
    FakeAudio.block = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(playing()).toEqual(['dawn.mp3']);
  });

  it('再生をことわられたあと、どこかを押すと、いまの曲が鳴る（ことわられた曲ではなく、いまの曲）', async () => {
    FakeAudio.block = true;
    bgm.playBgm('dinner');
    bgm.playBgm('dawn');
    await vi.advanceTimersByTimeAsync(100);
    FakeAudio.block = false;
    press();
    await vi.advanceTimersByTimeAsync(900);
    expect(playing()).toEqual(['dawn.mp3']);
  });

  it('押したことは、ほかの処理より先に受けとる（capture）', () => {
    expect(listeners.pointerdown?.length).toBe(1);
    expect(listeners.keydown?.length).toBe(1);
    // ホットリロードで読みなおしても、ふえない
    bgm.installBgmWatch();
    expect(listeners.pointerdown?.length).toBe(1);
  });

  it('読みこみに失敗したら、読みなおして鳴らす（5回まで）', async () => {
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1000);
    const el = cur()!.el;
    el.error = { code: 2 };
    el.paused = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(el.loads).toBe(1);
    expect(playing()).toEqual(['dinner.mp3']);
    // ずっと失敗するときは、5回でやめる
    const failing = () => {
      el.error = { code: 2 };
      el.paused = true;
    };
    for (let i = 0; i < 8; i++) {
      failing();
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(el.loads).toBe(5);
  });

  it('1回だけの曲（incident）は、終わったら鳴らしなおさない', async () => {
    bgm.playBgm('incident');
    await vi.advanceTimersByTimeAsync(1000);
    const el = cur()!.el;
    expect(el.loop).toBe(false);
    el.ended = true;
    el.paused = true;
    await vi.advanceTimersByTimeAsync(3000);
    expect(el.paused).toBe(true);
    bgm.playBgm('incident'); // 同じ合図がまた来ても
    await vi.advanceTimersByTimeAsync(1000);
    expect(el.paused).toBe(true);
  });

  it('前の曲が止まりきらなかったら、見張り役が止める', async () => {
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1000);
    const old = cur()!.el;
    bgm.playBgm('dawn');
    await vi.advanceTimersByTimeAsync(1000);
    // 止めたはずの前の曲が、なぜかまた鳴りだした（入れ物は使いまわしにもどっているので、もう見張らない）
    expect(old.paused).toBe(true);
    // 小さくしている途中で、時間が飛んだとき（タブを裏にしていた）も、止まる
    bgm.playBgm('dinner');
    const before = cur()!.el;
    bgm.playBgm('memory');
    vi.setSystemTime(Date.now() + 10_000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(before.paused).toBe(true);
    expect(playing()).toEqual(['memory.mp3']);
  });

  it('音を消した直後に同じ曲の合図が来ても、音量をもどさない', async () => {
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1000);
    muted = true;
    onSettings?.();
    await vi.advanceTimersByTimeAsync(200);
    bgm.playBgm('dinner');
    await vi.advanceTimersByTimeAsync(1500);
    expect(playing()).toEqual([]);
    muted = false;
    onSettings?.();
    await vi.advanceTimersByTimeAsync(100);
    expect(playing()).toEqual(['dinner.mp3']);
  });

  it('入れ物は使いまわす（曲を何回変えても、ふえつづけない）', async () => {
    for (const n of ['dinner', 'dawn', 'memory', 'answer', 'dinner', 'dawn', 'memory', 'answer']) {
      bgm.playBgm(n);
      await vi.advanceTimersByTimeAsync(1200);
    }
    expect(FakeAudio.made.length).toBeLessThanOrEqual(3);
    expect(playing()).toEqual(['answer.mp3']);
  });

  it('すばやく何回も変えても、最後の曲だけが鳴る', async () => {
    for (const n of ['dinner', 'dawn', 'memory', 'dinner', 'answer', 'dawn']) {
      bgm.playBgm(n);
      await vi.advanceTimersByTimeAsync(120);
    }
    await vi.advanceTimersByTimeAsync(2500);
    expect(playing()).toEqual(['dawn.mp3']);
    bgm.stopBgm();
    await vi.advanceTimersByTimeAsync(1000);
    expect(playing()).toEqual([]);
  });
});
