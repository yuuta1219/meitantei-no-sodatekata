/**
 * 討論の舞台（Stage3D.tsx）の、人の立ち位置・円卓の大きさ・カメラ。three.js の計算だけ（画面は出さない。テストは tests/stage.test.ts）。
 *
 * 立ち絵は、どれも太ももで切れている。切れめは、円卓のうしろに立たせて、円卓でかくす。
 * 黒田（練習の討論で5人目）は、前は円卓の横（270°）に立っていて、氷室の目線から見ると、切れめが床の上に見えていた
 * （12/22 本人「黒田いる時だけ黒田の下半身斬られてるように見えるから、テーブル特別に広くするとか、カメラアングル考えて」）。
 * それで、5人のときは円卓を広くして、5人とも円卓の奥がわにならべる。4人のとき（討論1・2）は、前のまま。
 */
import * as THREE from 'three';

export type StageWho = 'himuro' | 'kiryu' | 'kamishiro' | 'tsukishiro' | 'yanikawa' | 'kuroda';
export type Tone = 'say' | 'good' | 'claim' | 'crack' | 'inner' | 'sys' | 'record' | 'idle' | 'cutin';

export interface Seat {
  who: StageWho;
  name: string;
  /** 円卓のまん中から見た向き（0° = 手前の氷室。180° = いちばん奥） */
  deg: number;
  /** 立ち絵の高さ（3D の単位） */
  h: number;
  /** 顔の高さ（立ち絵の下からの割合） */
  face: number;
  /** 立ち絵を下げる量（やにかわは小さいので、マイナス＝台にのる） */
  sink: number;
  /** 立ち位置の、円卓のまん中からの距離 */
  r: number;
}

/** 人ごとの立ち絵の大きさと、円卓のふちから、どれだけ離れて立つか（gap） */
const PEOPLE: Record<StageWho, { name: string; h: number; face: number; sink: number; gap: number }> = {
  kiryu: { name: '霧生', h: 3.35, face: 0.85, sink: 0, gap: 1.0 },
  yanikawa: { name: 'やにかわ', h: 2.3, face: 0.62, sink: -0.95, gap: 0.9 },
  kamishiro: { name: '雨宮', h: 3.4, face: 0.86, sink: 0, gap: 1.0 },
  tsukishiro: { name: '月城', h: 3.05, face: 0.85, sink: 0, gap: 1.0 },
  // 黒田は大きいので、少しうしろに立つ
  kuroda: { name: '黒田', h: 3.5, face: 0.86, sink: 0, gap: 1.2 },
  himuro: { name: '氷室', h: 3.3, face: 0.86, sink: 0, gap: 3.6 },
};
/** 円卓の奥に立つ順（氷室の目線で、右から左） */
const RING: StageWho[] = ['kiryu', 'yanikawa', 'kamishiro', 'tsukishiro', 'kuroda'];
/** ふだん円卓に立つ人（討論1・2。黒田は物置にいる） */
export const DEFAULT_CAST: StageWho[] = ['kiryu', 'yanikawa', 'kamishiro', 'tsukishiro'];
export const TABLE_Y = 1.45;

export interface Layout {
  /** 円卓の半径 */
  tableR: number;
  /** 立つ人（氷室は、いつも手前） */
  seats: Seat[];
  /** だれも話していないときの、氷室の目線 */
  overview: Shot;
  /** みんなのうしろの壁に貼るリビングの絵が、まわる角度（のこりは暗い壁） */
  backDeg: number;
}

/**
 * 円卓に立つ人から、円卓の大きさと立ち位置を決める。
 * - 4人まで: 半径 4.4 の円卓。奥がわに 36° おき（前のまま）
 * - 5人（練習の討論で黒田も立つ）: 円卓を半径 5.0 に広げて、奥がわに 31° おき。みんな円卓のふちに 0.2 寄って立つ。
 *   氷室の目線は、少しうしろ・上へ引く。右のコメント欄にかからないように、見る点を少し右へずらす（5人が少し左へ寄る）。
 *   両はしの人（霧生・黒田）のアップで、うしろの絵が切れて暗い壁が見えないように、壁の絵も広くまわす
 */
export function layoutFor(cast: readonly string[] = DEFAULT_CAST): Layout {
  const ring = RING.filter((w) => cast.includes(w));
  const wide = ring.length >= 5;
  const tableR = wide ? 5.0 : 4.4;
  const step = wide ? 31 : 36;
  const near = wide ? 0.2 : 0;
  const seats: Seat[] = ring.map((who, i) => {
    const p = PEOPLE[who];
    return { who, name: p.name, deg: 180 + (i - (ring.length - 1) / 2) * step, h: p.h, face: p.face, sink: p.sink, r: tableR + p.gap - near };
  });
  const hi = PEOPLE.himuro;
  seats.push({ who: 'himuro', name: hi.name, deg: 0, h: hi.h, face: hi.face, sink: hi.sink, r: tableR + hi.gap });
  // 4人のときは、前のまま。5人のときは、両はしの人の太ももの切れめまで円卓にかくれるように、少し引いて上から
  const overview: Shot = wide
    ? { pos: new THREE.Vector3(0, 4.2, 11.4), look: new THREE.Vector3(0.4, 1.9, -3.6), fov: 48, roll: 0, pov: true }
    : { pos: new THREE.Vector3(0, 3.9, 10.4), look: new THREE.Vector3(0, 2.0, -3.4), fov: 48, roll: 0, pov: true };
  return { tableR, seats, overview, backDeg: wide ? 196 : 170 };
}

export interface Shot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  roll: number;
  drift?: THREE.Vector3;
  pov?: boolean;
}

export const seatPos = (c: Seat, r = c.r) => {
  const t = THREE.MathUtils.degToRad(c.deg);
  return new THREE.Vector3(Math.sin(t) * r, 0, Math.cos(t) * r);
};
export const faceY = (c: Seat) => c.h * c.face - c.sink;

/** 話す人へのカメラ。v = 画面のたてに映したい高さ。顔が画面の上から3割くらいに来るように、見る点を顔より下にずらす */
export function shotFor(c: Seat, tone: Tone, n: number): Shot {
  const p = seatPos(c);
  const inward = p.clone().multiplyScalar(-1).normalize();
  const side = new THREE.Vector3(inward.z, 0, -inward.x);
  const face = faceY(c);
  const k = Math.max(0.85, c.h / 3.3);
  const sgn = n % 2 ? 1 : -1;
  const kind = tone === 'claim' || tone === 'good' || tone === 'cutin' ? 'push' : tone === 'crack' ? 'low' : tone === 'inner' ? 'close' : (['close', 'side', 'low', 'wide', 'close', 'side'] as const)[n % 6];
  const frame = (v: number, fov: number, sideOff: number, lift: number, roll: number, drift?: THREE.Vector3): Shot => {
    const vv = v * k;
    const d = vv / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    const lookY = face - 0.16 * vv;
    return { pos: p.clone().addScaledVector(inward, d).addScaledVector(side, sideOff * k).setY(Math.max(TABLE_Y + 0.5, lookY + lift * k)), look: p.clone().setY(lookY), fov, roll, drift };
  };
  switch (kind) {
    case 'push':
      return frame(2.7, 30, 0.3 * sgn, 0.25, 0.05 * sgn, inward.clone().multiplyScalar(-0.08));
    case 'low':
      return frame(2.6, 40, 0.6 * sgn, -0.3, 0.07 * sgn);
    case 'side':
      return frame(2.4, 34, 1.5 * sgn, 0.35, 0, side.clone().multiplyScalar(-0.08 * sgn));
    case 'wide':
      return frame(3.8, 42, 0, 0.8, -0.03 * sgn, side.clone().multiplyScalar(0.1 * sgn));
    default:
      return frame(2.4, 32, 0.4 * sgn, 0.25, 0.03 * sgn, inward.clone().multiplyScalar(-0.05));
  }
}

/**
 * 画面の縦横の比に合わせた、たての画角（度）。スマホの縦持ち（12/23）のような縦長の画面では、横が見えなさすぎるので、たての画角を広げる。
 * 横の画角が、正方形の画面のときと同じになるまで広げる（広げすぎると、ゆがむので、tan で 1.8 倍まで）。横長の画面（aspect >= 1）は、そのまま
 */
export function fitFov(fov: number, aspect: number): number {
  if (aspect >= 1) return fov;
  const k = Math.min(1 / aspect, 1.8);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
}

/**
 * 立ち絵の下のはし（太ももの切れめ）のうち、カメラから見えてしまう点の数（円卓にかくれていない・画面に入っている）。
 * lift = 切れめより、どれだけ上の線で見るか（ゆとりを見るとき）。立ち絵は、たての軸だけカメラのほうを向く（Stage3D と同じ）。テストと、配置を決めるときに使う
 */
export function bottomShowing(c: Seat, cam: Shot, tableR: number, lift = 0.03, aspect = 1280 / 800): number {
  const camera = new THREE.PerspectiveCamera(cam.fov, aspect, 0.1, 120);
  camera.position.copy(cam.pos);
  camera.lookAt(cam.look);
  camera.rotateZ(cam.roll);
  camera.updateMatrixWorld();
  const base = seatPos(c);
  const toCam = new THREE.Vector3(cam.pos.x - base.x, 0, cam.pos.z - base.z).normalize();
  const right = new THREE.Vector3(toCam.z, 0, -toCam.x);
  const w = c.h * (854 / 1280);
  let n = 0;
  for (let i = 0; i <= 20; i++) {
    // 絵の横はばの、まん中7割（人が描いてあるところ）
    const P = base.clone().addScaledVector(right, (-0.35 + (0.7 * i) / 20) * w).setY(-c.sink + lift);
    const ndc = P.clone().project(camera);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1 || ndc.z > 1) continue;
    // カメラから点までの線が、円卓の天板（高さ TABLE_Y）を通るなら、かくれている
    const k = (cam.pos.y - TABLE_Y) / (cam.pos.y - P.y);
    const hidden = k > 0 && k < 1 && Math.hypot(cam.pos.x + (P.x - cam.pos.x) * k, cam.pos.z + (P.z - cam.pos.z) * k) < tableR;
    if (!hidden) n++;
  }
  return n;
}
