/** 討論の舞台（src/debate/stage.ts）: 立ち絵の太ももの切れめが、円卓にかくれているか（12/22 本人「黒田いる時だけ黒田の下半身斬られてるように見える」） */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DEBATES } from '../src/debate/rounds';
import { DEFAULT_CAST, bottomShowing, faceY, fitFov, layoutFor, seatPos, shotFor, type Shot } from '../src/debate/stage';

const casts = Object.values(DEBATES).map((d) => ({ id: d.id, cast: d.cast ?? DEFAULT_CAST }));
/** 氷室の目線は、見る点が左右に ±0.8 ゆれる（Stage3D の sway） */
const sways = (o: Shot) => [-0.8, 0, 0.8].map((x) => ({ ...o, look: o.look.clone().setX(o.look.x + x) }));

describe('討論の舞台', () => {
  it('4人（討論1・2）は、前のままの円卓と立ち位置', () => {
    const L = layoutFor(DEFAULT_CAST);
    expect(L.tableR).toBe(4.4);
    expect(L.backDeg).toBe(170);
    expect(L.seats.map((s) => [s.who, s.deg, +s.r.toFixed(2)])).toEqual([
      ['kiryu', 126, 5.4],
      ['yanikawa', 162, 5.3],
      ['kamishiro', 198, 5.4],
      ['tsukishiro', 234, 5.4],
      ['himuro', 0, 8],
    ]);
    expect(L.overview.pos.toArray()).toEqual([0, 3.9, 10.4]);
    expect(L.overview.look.toArray()).toEqual([0, 2.0, -3.4]);
    expect(L.overview.fov).toBe(48);
  });

  it('練習の討論は黒田も円卓に立つ。5人とも円卓の奥がわで、円卓は広い', () => {
    const L = layoutFor(DEBATES.d0.cast!);
    expect(L.seats.map((s) => s.who)).toContain('kuroda');
    expect(L.tableR).toBeGreaterThan(layoutFor(DEFAULT_CAST).tableR);
    for (const s of L.seats.filter((x) => x.who !== 'himuro')) {
      expect(s.deg).toBeGreaterThan(100);
      expect(s.deg).toBeLessThan(260);
      // うしろの壁の絵が、両はしの人のうしろまで来ている（左右 20° 以上のゆとり）
      expect(Math.abs(s.deg - 180)).toBeLessThan(L.backDeg / 2 - 20);
    }
  });

  it('氷室の目線から、だれの切れめも見えない（切れめより少し上の線まで、円卓にかくれる）', () => {
    for (const { id, cast } of casts) {
      const L = layoutFor(cast);
      for (const s of L.seats.filter((x) => x.who !== 'himuro')) {
        for (const o of sways(L.overview)) expect(bottomShowing(s, o, L.tableR, 0.3), `${id} ${s.who}`).toBe(0);
      }
    }
  });

  it('氷室の目線で、みんなの顔が画面に入り、右のコメント欄（x > 1000）にかからない', () => {
    for (const { id, cast } of casts) {
      const L = layoutFor(cast);
      for (const o of sways(L.overview)) {
        const cam = new THREE.PerspectiveCamera(o.fov, 1280 / 800, 0.1, 120);
        cam.position.copy(o.pos);
        cam.lookAt(o.look);
        cam.updateMatrixWorld();
        for (const s of L.seats.filter((x) => x.who !== 'himuro')) {
          const p = seatPos(s).setY(faceY(s)).project(cam);
          const x = (p.x + 1) * 640;
          expect(x, `${id} ${s.who}`).toBeGreaterThan(120);
          expect(x, `${id} ${s.who}`).toBeLessThan(1000);
        }
      }
    }
  });

  it('スマホの縦持ち（390×844）では、たての画角を広げる。横長の画面は、そのまま（12/23）', () => {
    expect(fitFov(50, 1280 / 800)).toBe(50);
    expect(fitFov(50, 1)).toBe(50);
    const p = fitFov(50, 390 / 844);
    expect(p).toBeGreaterThan(70);
    expect(p).toBeLessThan(90);
  });

  it('スマホの縦持ちで画角を広げても、氷室の目線・話す人へのカットで、切れめは円卓にかくれる（氷室のアップは広げない＝Stage3D の wide）', () => {
    const aspect = 390 / 844;
    const wide = (o: Shot): Shot => ({ ...o, fov: fitFov(o.fov, aspect) });
    for (const { id, cast } of casts) {
      const L = layoutFor(cast);
      for (const s of L.seats.filter((x) => x.who !== 'himuro')) {
        for (const o of sways(L.overview)) expect(bottomShowing(s, wide(o), L.tableR, 0.3, aspect), `${id} ${s.who}`).toBe(0);
      }
      for (const sp of L.seats) {
        for (const [tone, n] of [['say', 0], ['say', 1], ['say', 2], ['say', 3], ['say', 4], ['say', 5], ['claim', 0], ['crack', 0], ['inner', 0]] as const) {
          const shot = sp.who === 'himuro' ? shotFor(sp, tone, n) : wide(shotFor(sp, tone, n));
          for (const o of L.seats) {
            if (o.who === 'himuro' && sp.who !== 'himuro') continue;
            if (Math.hypot(shot.pos.x - seatPos(o).x, shot.pos.z - seatPos(o).z) < 1.4) continue;
            expect(bottomShowing(o, shot, L.tableR, 0.03, aspect), `${id} ${sp.who} ${tone}${n} → ${o.who}`).toBe(0);
          }
        }
      }
    }
  });

  it('話す人へのどのカットでも、画面に入る人の切れめは円卓にかくれる', () => {
    for (const { id, cast } of casts) {
      const L = layoutFor(cast);
      for (const sp of L.seats) {
        for (const [tone, n] of [['say', 0], ['say', 1], ['say', 2], ['say', 3], ['say', 4], ['say', 5], ['claim', 0], ['claim', 1], ['crack', 0], ['inner', 0]] as const) {
          const shot = shotFor(sp, tone, n);
          for (const o of L.seats) {
            // 氷室は、自分のカットでだけ映る。カメラのすぐそばの人は消える（Stage3D）
            if (o.who === 'himuro' && sp.who !== 'himuro') continue;
            if (Math.hypot(shot.pos.x - seatPos(o).x, shot.pos.z - seatPos(o).z) < 1.4) continue;
            expect(bottomShowing(o, shot, L.tableR), `${id} ${sp.who} ${tone}${n} → ${o.who}`).toBe(0);
          }
        }
      }
    }
  });
});
