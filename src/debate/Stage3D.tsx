/**
 * 討論の舞台（three.js）。夜のリビングの円卓（12/21 本人: 「リビングなので、中央は円卓テーブルで座ってるっぽい感じ。今は裁判やん」）。
 * - 背景: story/bg/living-night.jpg を、大きな筒の内がわに、鏡うつしで4枚つないで貼る
 * - 床・円卓の素材は Codex で描いた（public/debate/*.jpg。もとの PNG は art/debate-tex/）
 * - 広い円卓の奥がわを、霧生・やにかわ・雨宮・月城が立ってかこむ（12/21 本人: 「椅子はおかしいので、テーブルを囲んで立ってるだけでいい」「テーブルは広めに」）
 * - 氷室は手前に立っている。だれも話していないときは、氷室の目線で円卓を見る
 * - 話す人が変わるたびに、円卓のまん中を軸に回りこんで寄る（アップ・あおり・横から・押しこみ）
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FACES, spriteName } from './faces';

export type StageWho = 'himuro' | 'kiryu' | 'kamishiro' | 'tsukishiro' | 'yanikawa' | 'kuroda';
export type Tone = 'say' | 'good' | 'claim' | 'crack' | 'inner' | 'sys' | 'record' | 'idle' | 'cutin';
interface Props {
  speaker: StageWho | null;
  /** セリフが変わるたびに増える（カメラを切りかえる合図） */
  cue: number;
  tone: Tone;
  /** 人ごとの、いまの立ち絵の差分（faces.ts。'' か、ないときは、ふだんの立ち絵） */
  faces?: Partial<Record<StageWho, string>>;
  /** 円卓に立つ人（氷室は、いつも手前）。ないときは DEFAULT_CAST */
  cast?: string[];
}

interface Seat {
  who: StageWho | 'kuroda';
  name: string;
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
const SEATS: Seat[] = [
  { who: 'kiryu', name: '霧生', deg: 126, h: 3.35, face: 0.85, sink: 0, r: 5.4 },
  { who: 'yanikawa', name: 'やにかわ', deg: 162, h: 2.3, face: 0.62, sink: -0.95, r: 5.3 },
  { who: 'kamishiro', name: '雨宮', deg: 198, h: 3.4, face: 0.86, sink: 0, r: 5.4 },
  { who: 'tsukishiro', name: '月城', deg: 234, h: 3.05, face: 0.85, sink: 0, r: 5.4 },
  { who: 'himuro', name: '氷室', deg: 0, h: 3.3, face: 0.86, sink: 0, r: 8.0 },
  // 練習の討論（やにかわの推理）だけ、黒田も円卓に立つ（cast に kuroda があるとき）
  { who: 'kuroda', name: '黒田', deg: 270, h: 3.5, face: 0.86, sink: 0, r: 5.6 },
];
/** ふだん円卓に立つ人（討論1・2。黒田は物置にいる） */
const DEFAULT_CAST = ['kiryu', 'yanikawa', 'kamishiro', 'tsukishiro'];
const TABLE_R = 4.4;
const TABLE_Y = 1.45;
const A = (p: string) => `../${p}`;

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const angOf = (v: THREE.Vector3) => Math.atan2(v.x, v.z);
const lerpAng = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

interface Shot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  roll: number;
  drift?: THREE.Vector3;
  pov?: boolean;
}

const seatPos = (c: Seat, r = c.r) => {
  const t = THREE.MathUtils.degToRad(c.deg);
  return new THREE.Vector3(Math.sin(t) * r, 0, Math.cos(t) * r);
};
const faceY = (c: Seat) => c.h * c.face - c.sink;

/** 話す人へのカメラ。v = 画面のたてに映したい高さ。顔が画面の上から3割くらいに来るように、見る点を顔より下にずらす */
function shotFor(c: Seat, tone: Tone, n: number): Shot {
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

/** だれも話していないとき: 立っている氷室の目線から、円卓を見る */
const overview = (): Shot => ({ pos: new THREE.Vector3(0, 3.9, 10.4), look: new THREE.Vector3(0, 2.0, -3.4), fov: 48, roll: 0, pov: true });

export default function Stage3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const api = useRef<{ cut: (p: Props) => void; face: (f: Partial<Record<StageWho, string>>) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#07050a');
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 120);
    scene.add(camera);
    const loader = new THREE.TextureLoader();
    const disposables: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
    const tex = (path: string, rx = 1, ry = 1) => {
      const t = keep(loader.load(A(path)));
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 8;
      return t;
    };

    // ---- 光（シャンデリアの暖かい光と、ろうそく）
    scene.add(new THREE.AmbientLight('#b8a8d8', 0.5));
    const chandelier = new THREE.PointLight('#ffcf8a', 44, 24, 1.5);
    chandelier.position.set(0, 5.2, 0);
    scene.add(chandelier);
    const rim = new THREE.DirectionalLight('#7f9cff', 0.45);
    rim.position.set(-6, 8, -4);
    scene.add(rim);
    const candle = new THREE.PointLight('#ffb35a', 7, 7, 2);
    candle.position.set(0, TABLE_Y + 0.6, 0);
    scene.add(candle);

    // ---- 部屋（12/21 本人: 「絨毯が広すぎる。床はもうちょい狭く、壁はちゃんと画像をいい感じに背景に」）
    // 壁: みんなのうしろがわに、リビングの絵を1枚、ゆるく曲げて貼る（くり返さない）。氷室のうしろがわは、暗い壁
    const ROOM_R = 12.5;
    const BACK_SPAN = THREE.MathUtils.degToRad(170);
    const BACK_H = (ROOM_R * BACK_SPAN) / 1.5; // 絵のたて横（3:2）のまま
    const bg = keep(loader.load(A('story/bg/living-night.jpg')));
    bg.colorSpace = THREE.SRGBColorSpace;
    bg.wrapS = THREE.RepeatWrapping;
    bg.repeat.x = -1; // 内がわから見るので、左右を正しく
    bg.offset.x = 1;
    const backdrop = new THREE.Mesh(
      keep(new THREE.CylinderGeometry(ROOM_R, ROOM_R, BACK_H, 64, 1, true, Math.PI - BACK_SPAN / 2, BACK_SPAN)),
      keep(new THREE.MeshBasicMaterial({ map: bg, side: THREE.BackSide, color: '#b2acc0', fog: false })),
    );
    // 絵の下の2割ちょっと（ソファの脚より下）は、3D の床の下にしずめる。のこりの絵の中の床は、3D の床と同じ色なので、ひと続きに見える
    backdrop.position.y = BACK_H / 2 - BACK_H * 0.23;
    scene.add(backdrop);
    const darkWall = new THREE.Mesh(
      keep(new THREE.CylinderGeometry(ROOM_R + 0.01, ROOM_R + 0.01, BACK_H, 64, 1, true, Math.PI + BACK_SPAN / 2, Math.PI * 2 - BACK_SPAN)),
      keep(new THREE.MeshStandardMaterial({ map: tex('debate/wood.jpg', 8, 3), color: '#4a3a40', side: THREE.BackSide, roughness: 0.7 })),
    );
    darkWall.position.y = backdrop.position.y;
    scene.add(darkWall);

    // 床: 壁の絵の中のじゅうたんを切り出して敷く（壁の絵の床と、ひと続きに見えるように。光の当たり方も壁の絵と同じにする）
    const floorTex = tex('debate/floor.jpg', 8, 17);
    floorTex.wrapS = floorTex.wrapT = THREE.MirroredRepeatWrapping;
    const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(ROOM_R, 72)), keep(new THREE.MeshBasicMaterial({ map: floorTex, color: '#b2acc0' })));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const rugEdge = new THREE.Mesh(keep(new THREE.PlaneGeometry(16.6, 13.4)), keep(new THREE.MeshStandardMaterial({ color: '#2a1416', roughness: 0.95 })));
    rugEdge.rotation.x = -Math.PI / 2;
    rugEdge.position.set(0, 0.008, -0.8);
    scene.add(rugEdge);
    const rug = new THREE.Mesh(keep(new THREE.PlaneGeometry(16, 12.8)), keep(new THREE.MeshStandardMaterial({ map: tex('debate/carpet.jpg', 4, 3.2), roughness: 0.95 })));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.016, -0.8);
    scene.add(rug);

    // ---- 円卓（天板・ふち・脚）
    const woodMat = keep(new THREE.MeshStandardMaterial({ map: tex('debate/wood.jpg', 3, 1), roughness: 0.45, metalness: 0.05 }));
    const topTex = keep(loader.load(A('debate/tabletop.jpg')));
    topTex.colorSpace = THREE.SRGBColorSpace;
    const topMat = keep(new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.35, metalness: 0.05 }));
    const table = new THREE.Mesh(keep(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.12, 72)), [woodMat, topMat, woodMat]);
    table.position.y = TABLE_Y - 0.06;
    scene.add(table);
    const apron = new THREE.Mesh(keep(new THREE.CylinderGeometry(TABLE_R - 0.15, TABLE_R - 0.25, 0.22, 72, 1, true)), woodMat);
    apron.position.y = TABLE_Y - 0.23;
    scene.add(apron);
    const leg = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.6, TABLE_Y - 0.3, 24)), woodMat);
    leg.position.y = (TABLE_Y - 0.3) / 2 + 0.06;
    scene.add(leg);
    const foot = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.2, 1.4, 0.12, 32)), woodMat);
    foot.position.y = 0.06;
    scene.add(foot);

    // ---- 円卓の上: 燭台と、ティーカップ（氷室がならべたお茶）
    const gold = keep(new THREE.MeshStandardMaterial({ color: '#d9b56a', metalness: 0.9, roughness: 0.3, emissive: '#2a1d08' }));
    const wax = keep(new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.8 }));
    const flame = keep(new THREE.MeshBasicMaterial({ color: '#ffcf7a' }));
    const tray = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.42, 0.46, 0.05, 32)), gold);
    tray.position.y = TABLE_Y + 0.025;
    scene.add(tray);
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rr = i === 0 ? 0 : 0.24;
      const x = Math.sin(a) * rr;
      const z = Math.cos(a) * rr;
      const tall = i === 0 ? 0.22 : 0.12 + (i % 2) * 0.05;
      const c = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.045, 0.045, tall, 12)), wax);
      c.position.set(x, TABLE_Y + 0.05 + tall / 2, z);
      const f = new THREE.Mesh(keep(new THREE.SphereGeometry(0.03, 8, 8)), flame);
      f.position.set(x, TABLE_Y + 0.08 + tall, z);
      f.scale.y = 1.8;
      scene.add(c, f);
      flames.push(f);
    }
    const cupMat = keep(new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.4 }));
    const teaMat = keep(new THREE.MeshStandardMaterial({ color: '#6b3a1c', roughness: 0.2 }));
    const cupGeo = keep(new THREE.CylinderGeometry(0.085, 0.065, 0.1, 20));
    const saucerGeo = keep(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24));
    const teaGeo = keep(new THREE.CircleGeometry(0.078, 20));
    const cast = new Set(props.cast ?? DEFAULT_CAST);
    const seats = SEATS.filter((x) => x.who === 'himuro' || cast.has(x.who));
    for (const c of seats.filter((x) => x.who !== 'himuro')) {
      const p = seatPos(c, TABLE_R - 0.5);
      const saucer = new THREE.Mesh(saucerGeo, cupMat);
      saucer.position.set(p.x, TABLE_Y + 0.01, p.z);
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(p.x, TABLE_Y + 0.07, p.z);
      const tea = new THREE.Mesh(teaGeo, teaMat);
      tea.rotation.x = -Math.PI / 2;
      tea.position.set(p.x, TABLE_Y + 0.115, p.z);
      scene.add(saucer, cup, tea);
    }

    // ---- 立ち絵
    interface Actor {
      c: Seat;
      sprite?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      base: THREE.Vector3;
      bob: number;
      tex?: Record<string, THREE.Texture>;
    }
    const actors: Actor[] = [];
    for (const c of seats) {
      const base = seatPos(c);
      const a: Actor = { c, base, bob: Math.random() * 10 };
      if (c.h > 0) {
        // ふだんの立ち絵と、表情・しぐさの差分（faces.ts）を、はじめに全部読んでおく（切りかえたときに、ちらつかないように）
        const load = (name: string) => {
          const t = loader.load(A(`sprite/${name}.webp`));
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          return keep(t);
        };
        const t = load(c.who);
        a.tex = { '': t };
        for (const f of FACES[c.who as StageWho] ?? []) if (f !== 'cutin') a.tex[f] = load(spriteName(c.who, f));
        const sprite = new THREE.Mesh(keep(new THREE.PlaneGeometry(c.h * (854 / 1280), c.h)), keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.08, fog: false })));
        sprite.position.set(base.x, c.h / 2 - c.sink, base.z);
        scene.add(sprite);
        a.sprite = sprite;
      }
      actors.push(a);
    }

    // ---- ほこり
    const N = 220;
    const dustGeo = keep(new THREE.BufferGeometry());
    const dp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1 + Math.random() * 12;
      dp[i * 3] = Math.sin(a) * r;
      dp[i * 3 + 1] = Math.random() * 7;
      dp[i * 3 + 2] = Math.cos(a) * r;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    scene.add(new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ color: '#ffd98a', size: 0.04, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))));

    // ---- カメラ
    const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50, roll: 0 };
    let from: Shot = overview();
    let to: Shot = overview();
    let tStart = performance.now();
    let dur = 1;
    let sway = 0;
    let shake = 0;
    let flash = 0;
    let cuts = 0;
    cam.pos.copy(to.pos);
    cam.look.copy(to.look);

    const cut = (p: Props) => {
      const sp = p.speaker ? actors.find((a) => a.c.who === p.speaker) : undefined;
      const next = sp && p.tone !== 'sys' && p.tone !== 'record' && p.tone !== 'idle' ? shotFor(sp.c, p.tone, cuts++) : overview();
      from = { pos: cam.pos.clone(), look: cam.look.clone(), fov: cam.fov, roll: cam.roll };
      const sameSide = Math.abs(lerpAng(angOf(from.pos), angOf(next.pos), 1) - angOf(from.pos)) < 0.5;
      // 話す人が変わったら、すばやく回りこむ（遅いと、話しはじめてもカメラが前の人を映していて、おかしく見える）
      dur = next.pov ? 1.0 : sameSide ? 0.35 : 0.5;
      to = next;
      tStart = performance.now();
      if (p.tone === 'crack') {
        shake = 1;
        flash = 1;
      } else if (p.tone === 'cutin') {
        shake = 0.6;
        flash = 0.7;
      } else if (p.tone === 'claim' || p.tone === 'good') shake = 0.3;
    };
    const face = (f: Partial<Record<StageWho, string>>) => {
      for (const a of actors) {
        if (!a.sprite || !a.tex) continue;
        const t = a.tex[f[a.c.who as StageWho] ?? ''] ?? a.tex[''];
        if (a.sprite.material.map !== t) {
          a.sprite.material.map = t;
          a.sprite.material.needsUpdate = true;
        }
      }
    };
    api.current = { cut, face };

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = live.current;
      const e = ease(Math.min(1, (now - tStart) / 1000 / dur));
      let target = to;
      if (to.pov) {
        sway += dt * 0.2;
        target = { ...to, look: to.look.clone().setX(Math.sin(sway) * 0.8) };
      }
      const tp = target.pos.clone();
      if (target.drift) tp.addScaledVector(target.drift, Math.min((now - tStart) / 1000, 3));
      // 円卓のまん中を軸に回りこむ。回りこむあいだは、少し上へ持ち上げる
      const fa = angOf(from.pos);
      const ta = angOf(tp);
      const turn = Math.min(1, Math.abs(lerpAng(fa, ta, 1) - fa) / 1.2);
      const arc = Math.sin(Math.PI * e) * turn;
      const a = lerpAng(fa, ta, e);
      const r = Math.max(0.3, THREE.MathUtils.lerp(Math.hypot(from.pos.x, from.pos.z), Math.hypot(tp.x, tp.z), e) - arc * 1.0);
      cam.pos.set(Math.sin(a) * r, THREE.MathUtils.lerp(from.pos.y, tp.y, e) + arc * 0.9, Math.cos(a) * r);
      cam.look.lerpVectors(from.look, target.look, e);
      cam.fov = THREE.MathUtils.lerp(from.fov, target.fov, e);
      cam.roll = THREE.MathUtils.lerp(from.roll, target.roll, e);
      shake = Math.max(0, shake - dt * 1.8);
      camera.position.set(cam.pos.x + (Math.random() - 0.5) * shake * 0.16, cam.pos.y + (Math.random() - 0.5) * shake * 0.16, cam.pos.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(cam.look);
      camera.rotateZ(cam.roll);
      if (Math.abs(camera.fov - cam.fov) > 0.01) {
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
      }
      candle.intensity = 6.5 + Math.sin(now / 130) * 0.7 + Math.random() * 0.5;
      for (const f of flames) f.scale.set(1, 1.6 + Math.random() * 0.5, 1);
      flash = Math.max(0, flash - dt * 2.2);
      chandelier.intensity = 44 + flash * 160;
      const arr = dustGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < N; i++) {
        arr[i * 3 + 1] += dt * 0.1;
        if (arr[i * 3 + 1] > 7) arr[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
      for (const ac of actors) {
        if (!ac.sprite) continue;
        ac.sprite.lookAt(camera.position.x, ac.sprite.position.y, camera.position.z);
        const talking = p.speaker === ac.c.who;
        const col = ac.sprite.material.color;
        col.setScalar(THREE.MathUtils.lerp(col.r, p.speaker && !talking ? 0.6 : 1, dt * 6));
        // 氷室は、目線のカメラのときと、カメラのすぐうしろにいるときは消す
        const hide = (ac.c.who === 'himuro' && !!to.pov) || Math.hypot(camera.position.x - ac.base.x, camera.position.z - ac.base.z) < 1.4;
        const mat = ac.sprite.material;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, hide ? 0 : 1, dt * 10);
        ac.sprite.visible = mat.opacity > 0.02;
        const breathe = 1 + Math.sin(now / 900 + ac.bob) * 0.006;
        ac.sprite.scale.set(1, breathe, 1);
        ac.sprite.position.y = (ac.c.h * breathe) / 2 - ac.c.sink;
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, []);

  useEffect(() => {
    api.current?.cut(live.current);
  }, [props.cue]);

  const faceKey = JSON.stringify(props.faces ?? {});
  useEffect(() => {
    api.current?.face(props.faces ?? {});
  }, [faceKey]);

  return (
    <div className="st3">
      <div className="st3-gl" ref={host} />
    </div>
  );
}
