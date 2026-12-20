/**
 * 討論の舞台（three.js）。夜のリビングの円卓（12/21 本人: 「リビングなので、中央は円卓テーブルで座ってるっぽい感じ。今は裁判やん」）。
 * - 背景: story/bg/living-night.jpg を、大きな筒の内がわに、鏡うつしで4枚つないで貼る
 * - 床・円卓・椅子の素材は Codex で描いた（public/debate/*.jpg。もとの PNG は art/debate-tex/）
 * - 円卓の奥がわに、霧生・雨宮・やにかわ・月城が座る（立ち絵を、腰から下が円卓にかくれる高さに下げる）。黒田の椅子は空いたまま
 * - 氷室はスタッフなので座らない。手前に立っている。だれも話していないときは、氷室の目線で円卓を見る
 * - 話す人が変わるたびに、円卓のまん中を軸に回りこんで寄る（アップ・あおり・横から・押しこみ）
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type StageWho = 'himuro' | 'kiryu' | 'kamishiro' | 'tsukishiro' | 'yanikawa';
export type Tone = 'say' | 'good' | 'claim' | 'crack' | 'inner' | 'sys' | 'record' | 'idle' | 'cutin';
interface Props {
  speaker: StageWho | null;
  /** セリフが変わるたびに増える（カメラを切りかえる合図） */
  cue: number;
  tone: Tone;
}

interface Seat {
  who: StageWho | 'kuroda';
  name: string;
  deg: number;
  /** 立ち絵の高さ（3D の単位） */
  h: number;
  /** 顔の高さ（立ち絵の下からの割合） */
  face: number;
  /** 座って見えるように、立ち絵を下げる量 */
  sink: number;
  /** 立ち位置の、円卓のまん中からの距離 */
  r: number;
  /** 椅子に座るか */
  chair: boolean;
}
const SEATS: Seat[] = [
  { who: 'kiryu', name: '霧生', deg: 104, h: 3.35, face: 0.85, sink: 1.05, r: 3.85, chair: true },
  { who: 'kamishiro', name: '雨宮', deg: 142, h: 3.4, face: 0.86, sink: 1.05, r: 3.85, chair: true },
  { who: 'yanikawa', name: 'やにかわ', deg: 180, h: 2.3, face: 0.62, sink: -0.35, r: 3.75, chair: true },
  { who: 'tsukishiro', name: '月城', deg: 218, h: 3.05, face: 0.85, sink: 0.85, r: 3.85, chair: true },
  { who: 'kuroda', name: '黒田', deg: 256, h: 0, face: 0, sink: 0, r: 3.85, chair: true },
  { who: 'himuro', name: '氷室', deg: 0, h: 3.3, face: 0.86, sink: 0, r: 5.6, chair: false },
];
const TABLE_R = 2.6;
const TABLE_Y = 0.98;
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
      return frame(2.2, 30, 0.3 * sgn, 0.25, 0.05 * sgn, inward.clone().multiplyScalar(-0.1));
    case 'low':
      return frame(2.6, 40, 0.6 * sgn, -0.3, 0.07 * sgn);
    case 'side':
      return frame(2.4, 34, 1.5 * sgn, 0.35, 0, side.clone().multiplyScalar(-0.08 * sgn));
    case 'wide':
      return frame(3.8, 42, 0, 0.8, -0.03 * sgn, side.clone().multiplyScalar(0.1 * sgn));
    default:
      return frame(2.0, 32, 0.4 * sgn, 0.25, 0.03 * sgn, inward.clone().multiplyScalar(-0.05));
  }
}

/** だれも話していないとき: 立っている氷室の目線から、円卓を見る */
const overview = (): Shot => ({ pos: new THREE.Vector3(0, 2.7, 6.4), look: new THREE.Vector3(0, 0.95, -2.2), fov: 50, roll: 0, pov: true });

function textTexture(text: string, w: number, h: number, font: string, color: string, bg?: string) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(217,181,106,0.8)';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
  }
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Stage3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const api = useRef<{ cut: (p: Props) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#07050a');
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#0b0a12', 18, 60);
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
    const chandelier = new THREE.PointLight('#ffcf8a', 36, 20, 1.5);
    chandelier.position.set(0, 4.6, 0);
    scene.add(chandelier);
    const rim = new THREE.DirectionalLight('#7f9cff', 0.45);
    rim.position.set(-6, 8, -4);
    scene.add(rim);
    const candle = new THREE.PointLight('#ffb35a', 7, 7, 2);
    candle.position.set(0, 1.5, 0);
    scene.add(candle);

    // ---- 背景（リビングの絵）
    const bg = tex('story/bg/living-night.jpg');
    bg.wrapS = THREE.MirroredRepeatWrapping;
    bg.repeat.set(4, 1);
    const wall = new THREE.Mesh(keep(new THREE.CylinderGeometry(30, 30, 26, 64, 1, true)), keep(new THREE.MeshBasicMaterial({ map: bg, side: THREE.BackSide, color: '#8f89a0', fog: false })));
    wall.position.y = 12.4;
    scene.add(wall);

    // ---- 床（じゅうたん）
    const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(30, 72)), keep(new THREE.MeshStandardMaterial({ map: tex('debate/carpet.jpg', 9, 9), roughness: 0.95 })));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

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
    const leg = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.28, 0.42, TABLE_Y - 0.3, 24)), woodMat);
    leg.position.y = (TABLE_Y - 0.3) / 2 + 0.06;
    scene.add(leg);
    const foot = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.9, 1.05, 0.12, 32)), woodMat);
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
    for (const c of SEATS.filter((s) => s.chair)) {
      const p = seatPos(c, TABLE_R - 0.5);
      const saucer = new THREE.Mesh(saucerGeo, cupMat);
      saucer.position.set(p.x, TABLE_Y + 0.01, p.z);
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(p.x, TABLE_Y + 0.07, p.z);
      const tea = new THREE.Mesh(teaGeo, teaMat);
      tea.rotation.x = -Math.PI / 2;
      tea.position.set(p.x, TABLE_Y + 0.115, p.z);
      scene.add(saucer, cup, tea);
      // 名前の札（食卓の席札のように、円卓のふちに立てる）
      const pc = seatPos(c, TABLE_R - 0.22);
      const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.42, 0.15)), keep(new THREE.MeshBasicMaterial({ map: keep(textTexture(c.name, 256, 92, '700 50px "Noto Serif JP", serif', c.who === 'kuroda' ? '#8a8296' : '#3a2410', '#f3ead6')) })));
      plate.position.set(pc.x, TABLE_Y + 0.1, pc.z);
      plate.lookAt(0, TABLE_Y + 0.1, 0);
      plate.rotateY(Math.PI);
      plate.rotateX(-0.35);
      scene.add(plate);
    }

    // ---- 椅子（背の高いひじかけ椅子。円卓のほうを向く）
    const velvet = keep(new THREE.MeshStandardMaterial({ map: tex('debate/velvet.jpg', 1, 1), roughness: 0.85 }));
    const frameMat = keep(new THREE.MeshStandardMaterial({ map: tex('debate/wood.jpg', 1, 1), roughness: 0.45 }));
    const chairGroup = (c: Seat) => {
      const g = new THREE.Group();
      const back = new THREE.Mesh(keep(new THREE.BoxGeometry(1.25, 2.0, 0.16)), [frameMat, frameMat, frameMat, frameMat, velvet, frameMat]);
      back.position.set(0, 1.55, -0.45);
      const crest = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 24, 1, false, -Math.PI / 2, Math.PI)), frameMat);
      crest.rotation.x = Math.PI / 2;
      crest.position.set(0, 2.55, -0.45);
      const seat = new THREE.Mesh(keep(new THREE.BoxGeometry(1.15, 0.2, 0.95)), velvet);
      seat.position.set(0, 0.55, 0);
      const armL = new THREE.Mesh(keep(new THREE.BoxGeometry(0.12, 0.35, 0.9)), frameMat);
      armL.position.set(-0.62, 0.82, 0);
      const armR = armL.clone();
      armR.position.x = 0.62;
      g.add(back, crest, seat, armL, armR);
      for (const [x, z] of [
        [-0.5, -0.4],
        [0.5, -0.4],
        [-0.5, 0.4],
        [0.5, 0.4],
      ]) {
        const legM = new THREE.Mesh(keep(new THREE.BoxGeometry(0.09, 0.5, 0.09)), frameMat);
        legM.position.set(x, 0.25, z);
        g.add(legM);
      }
      const p = seatPos(c, c.r + 0.35);
      g.position.set(p.x, 0, p.z);
      g.lookAt(0, 0, 0);
      return g;
    };

    // ---- 立ち絵
    interface Actor {
      c: Seat;
      sprite?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      base: THREE.Vector3;
      bob: number;
    }
    const actors: Actor[] = [];
    for (const c of SEATS) {
      if (c.chair) scene.add(chairGroup(c));
      const base = seatPos(c);
      const a: Actor = { c, base, bob: Math.random() * 10 };
      if (c.h > 0) {
        const t = loader.load(A(`sprite/${c.who}.webp`));
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        keep(t);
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
      dur = next.pov ? 1.2 : sameSide ? 0.45 : 0.75;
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
    api.current = { cut };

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
      chandelier.intensity = 36 + flash * 160;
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

  return (
    <div className="st3">
      <div className="st3-gl" ref={host} />
    </div>
  );
}
