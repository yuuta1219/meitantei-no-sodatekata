/**
 * 記録の「BGM」（音楽室）とエンドロール（src/story/bgmRoom.ts。12/23 本人「記録に BGM のランも追加して聞けるようにして欲しい。初期は？？？で、エンドロールも見れるようにして欲しい」）
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HAVE } from '../src/story/bgm';
import { BGM_TRACKS, backfillBgm, isEdSeen, isHeard, markEdSeen, markHeard, resetBgmRoomCache, unlockAllBgm } from '../src/story/bgmRoom';

const mem = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
const w = globalThis as unknown as Record<string, unknown>;
beforeEach(() => {
  mem.clear();
  w.localStorage = fakeStorage;
  resetBgmRoomCache();
});
afterEach(() => {
  delete w.localStorage;
});

describe('記録の BGM（音楽室）', () => {
  it('曲は bgm.ts の HAVE と同じ19曲。題と場面がある。名前は重ならない', () => {
    expect(BGM_TRACKS.map((t) => t.name).sort()).toEqual([...HAVE].sort());
    expect(new Set(BGM_TRACKS.map((t) => t.name)).size).toBe(BGM_TRACKS.length);
    for (const t of BGM_TRACKS) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.scene.length).toBeGreaterThan(0);
    }
    // 本人の題（12/21「The Laughing Waltz」）
    expect(BGM_TRACKS.find((t) => t.name === 'himuro-laugh')?.title).toBe('The Laughing Waltz');
  });

  it('はじめは、どれも聞いていない（？？？）。エンドロールも見ていない', () => {
    for (const t of BGM_TRACKS) expect(isHeard(t.name)).toBe(false);
    expect(isEdSeen()).toBe(false);
  });

  it('鳴らした曲だけ開く。localStorage に残る（読みなおしても開いたまま）。HAVE にない名前は残さない', () => {
    markHeard('dinner');
    markHeard('titledrop');
    expect(isHeard('dinner')).toBe(true);
    expect(isHeard('dawn')).toBe(false);
    expect(JSON.parse(mem.get('smaho.bgm')!)).toEqual(['dinner']);
    resetBgmRoomCache();
    expect(isHeard('dinner')).toBe(true);
  });

  it('ED の動画が流れたら、エンドロールが開く', () => {
    markEdSeen();
    resetBgmRoomCache();
    expect(isEdSeen()).toBe(true);
  });

  it('全部開放（/play/?go=all・なにもしないEND）で、19曲とエンドロールが全部開く', () => {
    unlockAllBgm();
    for (const t of BGM_TRACKS) expect(isHeard(t.name)).toBe(true);
    expect(isEdSeen()).toBe(true);
  });

  it('前に遊んだ人: 見たエンディングから、通った場面の曲を1回だけ開く（真エンドなら笑いの曲とエンドロールも）', () => {
    backfillBgm(['true']);
    expect(isHeard('himuro-laugh')).toBe(true);
    expect(isHeard('debate-2')).toBe(true);
    expect(isEdSeen()).toBe(true);
    // 2回目は何もしない
    mem.set('smaho.bgm', '[]');
    resetBgmRoomCache();
    backfillBgm(['true']);
    expect(isHeard('himuro-laugh')).toBe(false);
  });

  it('船（バッドエンド）だけ見た人には、笑いの曲・エンドロールは開かない', () => {
    backfillBgm(['bad']);
    expect(isHeard('dawn')).toBe(true);
    expect(isHeard('himuro-laugh')).toBe(false);
    expect(isEdSeen()).toBe(false);
  });
});

describe('playBgm で鳴らすと、記録の BGM で開く', () => {
  it('FALLBACK のあとの、本当に鳴る曲が開く（mansion-day → dinner）', async () => {
    vi.resetModules();
    w.window = globalThis;
    w.Audio = class {
      src = '';
      loop = false;
      volume = 1;
      paused = true;
      ended = false;
      error = null;
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
      load() {}
    };
    w.addEventListener = () => undefined;
    w.removeEventListener = () => undefined;
    vi.doMock('../src/story/script', () => ({ soundIsOn: () => true }));
    vi.doMock('../src/ui/settings', () => ({ volOf: () => 1, subscribeSettings: () => () => undefined }));
    const room = await import('../src/story/bgmRoom');
    room.resetBgmRoomCache();
    const bgm = await import('../src/story/bgm');
    bgm.playBgm('mansion-day');
    expect(room.isHeard('dinner')).toBe(true);
    clearInterval((w as { __bgmWatch?: number }).__bgmWatch);
    delete w.window;
    delete w.Audio;
    delete w.addEventListener;
    delete w.removeEventListener;
  });
});
