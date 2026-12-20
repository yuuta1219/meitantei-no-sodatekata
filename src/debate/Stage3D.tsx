/**
 * 討論の舞台（three.js）。夜のリビングに、立ち絵を輪にならべて、話す人へカメラが回りこんで寄る。
 * - 背景: story/bg/living-night.jpg を、大きな筒の内がわに、鏡うつしで4枚つないで貼る（ぐるっと回っても切れ目が目立たない）
 * - 立ち絵: public/sprite/<id>.webp を板にして、いつもカメラのほうを向かせる。手前に台（名札つき）
 * - 黒田は物置の中なので、台だけがある（名札だけ）
 * - カメラ: 話す人が変わるたびに、輪のまん中を軸に回りこんで、アップ・あおり・横から・押しこみ のどれかで寄る。だれも話していないときは、高いところからゆっくり回る
 * - 強調の言葉は、3Dの文字になって画面を横切る（押すと、とっておける）
 * - 人を押すと onPick。名前の札・「言いたそう」などの札は、HTML を立ち絵の頭の上に重ねる
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type StageWho = 'himuro' | 'kiryu' | 'kamishiro' | 'tsukishiro' | 'yanikawa';
export type Tone = 'say' | 'good' | 'claim' | 'crack' | 'inner' | 'sys' | 'record' | 'idle';
export interface StageLabel {
  chip?: { t: string; c: string } | null;
  pips?: number;
}
interface Props {
  speaker: StageWho | null;
  /** セリフが変わるたびに増える（カメラを切りかえる合図） */
  cue: number;
  tone: Tone;
  float: { text: string; claim?: string; gold?: boolean } | null;
  labels: Partial<Record<StageWho, StageLabel>>;
  /** カードを選んでいて、見せる相手を選ぶところ */
  targeting: boolean;
  clickable: boolean;
  onPick: (who: StageWho) => void;
  onFloat?: (claim: string) => void;
}

interface Cast {
  who: StageWho | 'kuroda';
  name: string;
  deg: number;
  /** 立ち絵の高さ（3D の単位） */
  h: number;
  /** 顔の高さ（立ち絵の下からの割合） */
  face: number;
  /** 踏み台（背が低くて、台に顔がかくれる人） */
  stool?: number;
}
const CAST: Cast[] = [
  { who: 'himuro', name: '氷室', deg: 0, h: 3.3, face: 0.86 },
  { who: 'kiryu', name: '霧生', deg: 120, h: 3.35, face: 0.85 },
  { who: 'kamishiro', name: '雨宮', deg: 150, h: 3.4, face: 0.86 },
  { who: 'yanikawa', name: 'やにかわ', deg: 180, h: 2.3, face: 0.62, stool: 0.7 },
  { who: 'tsukishiro', name: '月城', deg: 210, h: 3.05, face: 0.85 },
  { who: 'kuroda', name: '黒田', deg: 240, h: 0, face: 0 },
];
const R = 6.2; // 立ち位置の輪
const PODIUM_R = 5.55;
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
  /** 時間とともに、少しずつ動く（1秒あたり） */
  drift?: THREE.Vector3;
  orbit?: boolean;
}

function castPos(c: Cast) {
  const t = THREE.MathUtils.degToRad(c.deg);
  return new THREE.Vector3(Math.sin(t) * R, 0, Math.cos(t) * R);
}

/**
 * 話す人へのカメラ（いくつかの撮り方から選ぶ）。
 * 画面の下の4割には、セリフと手持ちが重なる。顔が画面の上から3割くらいに来るように、見る点を顔より下にずらす。
 * v = 画面のたてに映したい高さ（3D の単位）。やにかわは小さいので、立ち絵の高さに合わせて縮める
 */
function shotFor(c: Cast, tone: Tone, n: number): Shot {
  const p = castPos(c);
  const inward = p.clone().multiplyScalar(-1).normalize();
  const side = new THREE.Vector3(inward.z, 0, -inward.x);
  const face = c.h * c.face + (c.stool ?? 0);
  const k = Math.max(0.85, c.h / 3.3);
  const sgn = n % 2 ? 1 : -1;
  const kind = tone === 'claim' || tone === 'good' ? 'push' : tone === 'crack' ? 'low' : tone === 'inner' ? 'close' : (['close', 'side', 'low', 'wide', 'close', 'side'] as const)[n % 6];
  const frame = (v: number, fov: number, sideOff: number, lift: number, roll: number, drift?: THREE.Vector3): Shot => {
    // 全画面で使うので、少し引いて撮る
    const vv = v * k * 1.4;
    const d = vv / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    const lookY = face - 0.2 * vv;
    return {
      pos: p.clone().addScaledVector(inward, d).addScaledVector(side, sideOff * k).setY(lookY + lift * k),
      look: p.clone().setY(lookY),
      fov,
      roll,
      drift,
    };
  };
  switch (kind) {
    case 'push':
      return frame(3.1, 30, 0.3 * sgn, 0.15, 0.05 * sgn, inward.clone().multiplyScalar(-0.12));
    case 'low':
      return frame(3.4, 40, 0.6 * sgn, -1.2, 0.07 * sgn);
    case 'side':
      return frame(3.0, 34, 1.9 * sgn, 0.25, 0, side.clone().multiplyScalar(-0.1 * sgn));
    case 'wide':
      return frame(5.2, 42, 0, 0.9, -0.03 * sgn, side.clone().multiplyScalar(0.12 * sgn));
    default:
      return frame(2.8, 32, 0.45 * sgn, 0.05, 0.03 * sgn, inward.clone().multiplyScalar(-0.06));
  }
}

/**
 * だれも話していないとき: 氷室の目の高さから、輪を見わたす（プレイヤーの目線。氷室の立ち絵は消す）。
 * たて長の画面（スマホ）では、うしろに下がって、なるべく全員が入るようにする
 */
function overview(aspect = 16 / 9): Shot {
  const tall = aspect < 1.2;
  return tall
    ? { pos: new THREE.Vector3(0, 4.1, 10.2), look: new THREE.Vector3(0, 1.0, -4.5), fov: 56, roll: 0, orbit: true }
    : { pos: new THREE.Vector3(0, 3.0, 4.2), look: new THREE.Vector3(0, 1.0, -4), fov: 54, roll: 0, orbit: true };
}

/** 名札・浮かぶ文字の絵（canvas） */
function textTexture(text: string, opt: { w: number; h: number; font: string; color: string; stroke?: string; bg?: string; border?: string }) {
  const cv = document.createElement('canvas');
  cv.width = opt.w;
  cv.height = opt.h;
  const g = cv.getContext('2d')!;
  if (opt.bg) {
    g.fillStyle = opt.bg;
    g.fillRect(0, 0, opt.w, opt.h);
  }
  if (opt.border) {
    g.strokeStyle = opt.border;
    g.lineWidth = 6;
    g.strokeRect(6, 6, opt.w - 12, opt.h - 12);
  }
  g.font = opt.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (opt.stroke) {
    g.lineJoin = 'round';
    g.lineWidth = 14;
    g.strokeStyle = opt.stroke;
    g.strokeText(text, opt.w / 2, opt.h / 2);
  }
  g.fillStyle = opt.color;
  g.fillText(text, opt.w / 2, opt.h / 2);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 床の絵: 暗い赤のじゅうたんに、金の輪 */
function floorTexture() {
  const s = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, '#3a1420');
  grd.addColorStop(0.32, '#2a0f18');
  grd.addColorStop(0.55, '#170a10');
  grd.addColorStop(1, '#07050a');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(217,181,106,0.55)';
  g.lineWidth = 5;
  for (const r of [0.165, 0.178]) {
    g.beginPath();
    g.arc(s / 2, s / 2, s * r, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(217,181,106,0.18)';
  g.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(s / 2 + Math.cos(a) * s * 0.06, s / 2 + Math.sin(a) * s * 0.06);
    g.lineTo(s / 2 + Math.cos(a) * s * 0.16, s / 2 + Math.sin(a) * s * 0.16);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 立ち絵の形だけを金色で光らせる（見せる相手を選ぶとき・押せるところ） */
function glowMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, color: { value: new THREE.Color('#ffd98a') }, opacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform sampler2D map; uniform vec3 color; uniform float opacity; varying vec2 vUv; void main(){ float a = texture2D(map, vUv).a; if (a < 0.05) discard; gl_FragColor = vec4(color, a * opacity); }',
    transparent: true,
    depthWrite: false,
  });
}

export default function Stage3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const labelBox = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const api = useRef<{ cut: (p: Props) => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#07050a');
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#0b0a12', 20, 60);
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 120);
    scene.add(camera);
    const loader = new THREE.TextureLoader();
    const disposables: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

    // ---- 光
    scene.add(new THREE.AmbientLight('#b8a8d8', 0.55));
    const warm = new THREE.PointLight('#ffcf8a', 30, 22, 1.6);
    warm.position.set(0, 4.2, 0);
    scene.add(warm);
    const rim = new THREE.DirectionalLight('#7f9cff', 0.5);
    rim.position.set(-6, 8, -4);
    scene.add(rim);

    // ---- 背景（リビングの絵を、筒の内がわに）
    const bgTex = loader.load(A('story/bg/living-night.jpg'));
    bgTex.colorSpace = THREE.SRGBColorSpace;
    bgTex.wrapS = THREE.MirroredRepeatWrapping;
    bgTex.repeat.set(4, 1);
    const wall = new THREE.Mesh(
      keep(new THREE.CylinderGeometry(30, 30, 26, 64, 1, true)),
      keep(new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.BackSide, color: '#8f89a0', fog: false })),
    );
    wall.position.y = 12.4;
    scene.add(wall);
    keep(bgTex);

    // ---- 床と、まん中の小さなテーブル
    const ftex = keep(floorTexture());
    const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(30, 72)), keep(new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.9, metalness: 0 })));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.setScalar(1);
    // 床の絵の金の輪が、台の輪（PODIUM_R）に重なるように
    ftex.repeat.set(1, 1);
    scene.add(floor);
    const table = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.05, 1.15, 0.7, 40)), keep(new THREE.MeshStandardMaterial({ color: '#24151a', roughness: 0.5, metalness: 0.2 })));
    table.position.y = 0.35;
    scene.add(table);
    const tableRing = new THREE.Mesh(keep(new THREE.TorusGeometry(1.06, 0.03, 8, 48)), keep(new THREE.MeshStandardMaterial({ color: '#d9b56a', metalness: 0.9, roughness: 0.3, emissive: '#3a2a10' })));
    tableRing.rotation.x = Math.PI / 2;
    tableRing.position.y = 0.7;
    scene.add(tableRing);
    const candle = new THREE.PointLight('#ffb35a', 6, 8, 2);
    candle.position.set(0, 1.1, 0);
    scene.add(candle);

    // ---- ほこり（金色の小さな光）
    const N = 260;
    const dustGeo = keep(new THREE.BufferGeometry());
    const dp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1 + Math.random() * 13;
      dp[i * 3] = Math.sin(a) * r;
      dp[i * 3 + 1] = Math.random() * 8;
      dp[i * 3 + 2] = Math.cos(a) * r;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dust = new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ color: '#ffd98a', size: 0.05, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
    scene.add(dust);

    // ---- 立ち絵と台
    const podiumGeo = keep(new THREE.CylinderGeometry(0.58, 0.66, 1.05, 32));
    const podiumMat = keep(new THREE.MeshStandardMaterial({ color: '#2b1a1d', roughness: 0.55, metalness: 0.15 }));
    const ringGeo = keep(new THREE.TorusGeometry(0.6, 0.025, 8, 40));
    const ringMat = keep(new THREE.MeshStandardMaterial({ color: '#d9b56a', metalness: 0.9, roughness: 0.3, emissive: '#3a2a10' }));
    interface Actor {
      c: Cast;
      sprite?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      glow?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
      base: THREE.Vector3;
      bob: number;
    }
    const actors: Actor[] = [];
    for (const c of CAST) {
      const base = castPos(c);
      const inward = base.clone().multiplyScalar(-1).normalize();
      const pod = new THREE.Mesh(podiumGeo, podiumMat);
      const podPos = inward.clone().multiplyScalar(-PODIUM_R);
      pod.position.set(podPos.x, 0.525, podPos.z);
      scene.add(pod);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(podPos.x, 1.05, podPos.z);
      scene.add(ring);
      // 名札（台の、輪のまん中がわ）
      const plateTex = keep(textTexture(c.name, { w: 256, h: 96, font: '700 54px "Noto Serif JP", serif', color: c.who === 'kuroda' ? '#8a8296' : '#f3e2b8', bg: 'rgba(10,8,16,0.92)', border: 'rgba(217,181,106,0.7)' }));
      const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.62, 0.23)), keep(new THREE.MeshBasicMaterial({ map: plateTex, transparent: true })));
      const pp = podPos.clone().addScaledVector(inward, 0.67);
      plate.position.set(pp.x, 0.72, pp.z);
      plate.lookAt(0, 0.72, 0);
      scene.add(plate);
      const a: Actor = { c, base, bob: Math.random() * 10 };
      if (c.h > 0) {
        const tex = loader.load(A(`sprite/${c.who}.webp`));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        keep(tex);
        const w = c.h * (854 / 1280);
        const geo = keep(new THREE.PlaneGeometry(w, c.h));
        const sprite = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, fog: false })));
        sprite.position.set(base.x, c.h / 2 + (c.stool ?? 0), base.z);
        sprite.userData.who = c.who;
        const glow = new THREE.Mesh(geo, keep(glowMaterial(tex)));
        glow.scale.setScalar(1.07);
        glow.renderOrder = -1;
        scene.add(glow, sprite);
        a.sprite = sprite;
        a.glow = glow;
      }
      actors.push(a);
    }

    // ---- 浮かぶ文字（カメラにくっつける）
    let floater: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; t0: number; claim?: string } | null = null;
    const clearFloat = () => {
      if (!floater) return;
      camera.remove(floater.mesh);
      floater.mesh.geometry.dispose();
      floater.mesh.material.map?.dispose();
      floater.mesh.material.dispose();
      floater = null;
    };

    // ---- カメラ
    const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50, roll: 0 };
    let from = { ...overview(), pos: overview().pos.clone(), look: overview().look.clone() };
    let to: Shot = overview();
    let tStart = performance.now();
    let dur = 1;
    let orbitA = 0;
    let shake = 0;
    let flash = 0;
    let cuts = 0;
    cam.pos.copy(to.pos);
    cam.look.copy(to.look);

    const cut = (p: Props) => {
      const speaker = p.speaker ? actors.find((a) => a.c.who === p.speaker) : undefined;
      const next = speaker && p.tone !== 'sys' && p.tone !== 'record' ? shotFor(speaker.c, p.tone, cuts++) : overview(camera.aspect);
      from = { pos: cam.pos.clone(), look: cam.look.clone(), fov: cam.fov, roll: cam.roll };
      // 同じ人が続けて話すときは、すばやく。人が変わるときは、輪のまん中を軸に回りこむ
      const sameSide = Math.abs(lerpAng(angOf(from.pos), angOf(next.pos), 1) - angOf(from.pos)) < 0.5;
      dur = next.orbit ? 1.4 : sameSide ? 0.45 : 0.75;
      to = next;
      tStart = performance.now();
      if (p.tone === 'crack') {
        shake = 1;
        flash = 1;
      } else if (p.tone === 'claim' || p.tone === 'good') {
        shake = 0.35;
      }
      clearFloat();
      if (p.float && p.float.text) {
        const txt = p.float.text;
        const w = Math.min(2048, 160 + txt.length * 118);
        const tex = textTexture(txt, { w, h: 200, font: '900 120px "Noto Sans JP", sans-serif', color: p.float.gold ? '#ffe3a8' : '#ffd0d8', stroke: p.float.gold ? '#3a2408' : '#5a0f22' });
        // 画面の幅の 8 割をこえない大きさにする（スマホのたて画面でも、はみ出さないように）
        const viewW = 2 * 2.2 * Math.tan(THREE.MathUtils.degToRad(next.fov / 2)) * camera.aspect;
        const hgt = Math.min(0.13, (viewW * 0.6) / (w / 200));
        const geo = new THREE.PlaneGeometry((w / 200) * hgt, hgt);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0 }));
        mesh.renderOrder = 10;
        mesh.position.set(viewW * 0.1, 0.42, -2.2);
        mesh.userData.speed = viewW * 0.06;
        mesh.rotation.y = -0.3;
        camera.add(mesh);
        floater = { mesh, t0: performance.now(), claim: p.float.claim };
      }
    };
    api.current = { cut };

    // ---- 押す
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let hover: StageWho | null = null;
    const hit = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (floater?.claim) {
        const f = ray.intersectObject(floater.mesh)[0];
        if (f) return { float: floater.claim };
      }
      const list = actors.filter((a) => a.sprite).map((a) => a.sprite!);
      for (const h of ray.intersectObjects(list)) {
        // すきとおったところは、押したことにしない
        const uv = h.uv;
        const img = (h.object as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.map?.image as HTMLImageElement | undefined;
        if (uv && img && alphaAt(img, uv) < 0.1) continue;
        return { who: h.object.userData.who as StageWho };
      }
      return null;
    };
    const alphaCv = document.createElement('canvas');
    const alphaCache = new Map<HTMLImageElement, ImageData>();
    const alphaAt = (img: HTMLImageElement, uv: THREE.Vector2) => {
      let data = alphaCache.get(img);
      if (!data) {
        const w = 128;
        const h = Math.round((img.height / img.width) * w) || 192;
        alphaCv.width = w;
        alphaCv.height = h;
        const g = alphaCv.getContext('2d', { willReadFrequently: true })!;
        g.clearRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        data = g.getImageData(0, 0, w, h);
        alphaCache.set(img, data);
      }
      const x = Math.min(data.width - 1, Math.max(0, Math.floor(uv.x * data.width)));
      const y = Math.min(data.height - 1, Math.max(0, Math.floor((1 - uv.y) * data.height)));
      return data.data[(y * data.width + x) * 4 + 3] / 255;
    };
    const onMove = (e: PointerEvent) => {
      const h = live.current.clickable ? hit(e) : null;
      hover = h && 'who' in h ? (h.who ?? null) : null;
      renderer.domElement.style.cursor = h ? 'pointer' : 'default';
    };
    const onClick = (e: PointerEvent) => {
      const h = hit(e);
      if (!h) return;
      if ('float' in h && h.float) live.current.onFloat?.(h.float);
      else if ('who' in h && h.who && live.current.clickable) live.current.onPick(h.who);
    };
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('click', onClick as (e: MouseEvent) => void);

    // ---- 大きさ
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

    // ---- 毎フレーム
    const tmp = new THREE.Vector3();
    const proj = new THREE.Vector3();
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = live.current;
      // カメラ
      const k = Math.min(1, (now - tStart) / 1000 / dur);
      const e = ease(k);
      let target = to;
      if (to.orbit) {
        // 目線が、ゆっくり左右にゆれる
        orbitA += dt * 0.22;
        const o = overview(camera.aspect);
        target = { ...o, look: o.look.clone().setX(Math.sin(orbitA) * (camera.aspect < 1.2 ? 2.2 : 0.9)) };
      }
      const held = (now - tStart) / 1000;
      const tp = target.pos.clone();
      if (target.drift) tp.addScaledVector(target.drift, Math.min(held, 3));
      // 輪のまん中を軸に回りこむ（角度・距離・高さで補間）
      const fa = angOf(from.pos);
      const ta = angOf(tp);
      const fr = Math.hypot(from.pos.x, from.pos.z);
      const tr = Math.hypot(tp.x, tp.z);
      const a = lerpAng(fa, ta, e);
      // 回りこむあいだは、輪のまん中へ少し引いて、上へ持ち上げる（となりの人の目の前を通らないように）
      const turn = Math.min(1, Math.abs(lerpAng(fa, ta, 1) - fa) / 1.2);
      const arc = Math.sin(Math.PI * e) * turn;
      const r = Math.max(0.3, THREE.MathUtils.lerp(fr, tr, e) - arc * 1.4);
      cam.pos.set(Math.sin(a) * r, THREE.MathUtils.lerp(from.pos.y, tp.y, e) + arc * 0.9, Math.cos(a) * r);
      cam.look.lerpVectors(from.look, target.look, e);
      cam.fov = THREE.MathUtils.lerp(from.fov, target.fov, e);
      cam.roll = THREE.MathUtils.lerp(from.roll, target.roll, e);
      shake = Math.max(0, shake - dt * 1.8);
      const sx = (Math.random() - 0.5) * shake * 0.18;
      const sy = (Math.random() - 0.5) * shake * 0.18;
      camera.position.set(cam.pos.x + sx, cam.pos.y + sy, cam.pos.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(cam.look);
      camera.rotateZ(cam.roll);
      if (Math.abs(camera.fov - cam.fov) > 0.01) {
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
      }
      // 光のゆらぎ
      candle.intensity = 5.5 + Math.sin(now / 130) * 0.6 + Math.random() * 0.5;
      flash = Math.max(0, flash - dt * 2.2);
      warm.intensity = 30 + flash * 160;
      // ほこり
      const arr = dustGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < N; i++) {
        arr[i * 3 + 1] += dt * 0.12;
        if (arr[i * 3 + 1] > 8) arr[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
      // 立ち絵（カメラを向く・話す人は明るく・選ぶときは光る）
      for (const ac of actors) {
        if (!ac.sprite || !ac.glow) continue;
        const who = ac.c.who as StageWho;
        ac.sprite.lookAt(camera.position.x, ac.sprite.position.y, camera.position.z);
        ac.glow.quaternion.copy(ac.sprite.quaternion);
        tmp.copy(camera.position).sub(ac.sprite.position).setY(0).normalize().multiplyScalar(-0.02);
        ac.glow.position.copy(ac.sprite.position).add(tmp);
        const talking = p.speaker === who;
        const dim = p.speaker && !talking ? 0.55 : 1;
        const col = ac.sprite.material.color;
        col.setScalar(THREE.MathUtils.lerp(col.r, dim, dt * 6));
        // カメラがすぐうしろにいる人（氷室の目線のとき）は、消す
        const near = Math.hypot(camera.position.x - ac.base.x, camera.position.z - ac.base.z) < 1.8 || (who === 'himuro' && !!to.orbit);
        const mat = ac.sprite.material;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, near ? 0 : 1, dt * 10);
        ac.sprite.visible = mat.opacity > 0.02;
        const breathe = 1 + Math.sin(now / 900 + ac.bob) * 0.006;
        ac.sprite.scale.set(1, breathe, 1);
        ac.sprite.position.y = (ac.c.h * breathe) / 2 + (ac.c.stool ?? 0);
        const want = !ac.sprite.visible ? 0 : p.targeting && p.clickable ? 0.75 + Math.sin(now / 220) * 0.25 : hover === who && p.clickable ? 0.6 : 0;
        const u = ac.glow.material.uniforms.opacity;
        u.value = THREE.MathUtils.lerp(u.value as number, want, dt * 8);
      }
      // 浮かぶ文字
      if (floater && !p.float) {
        // 討論を止めたときなどは、すぐ消す
        floater.mesh.material.opacity -= dt * 4;
        if (floater.mesh.material.opacity <= 0) clearFloat();
      } else if (floater) {
        const ft = (now - floater.t0) / 1000;
        floater.mesh.position.x -= dt * (floater.mesh.userData.speed as number);
        floater.mesh.material.opacity = Math.min(1, ft * 3) * Math.max(0, Math.min(1, (5.5 - ft) * 2));
      }
      renderer.render(scene, camera);
      // 頭の上の札（HTML）
      const box = labelBox.current;
      if (box) {
        for (const node of Array.from(box.children) as HTMLElement[]) {
          const ac = actors.find((x) => x.c.who === node.dataset.who);
          if (!ac?.sprite) continue;
          proj.copy(ac.sprite.position).setY(ac.c.h * 0.98 + (ac.c.stool ?? 0));
          proj.project(camera);
          const visible = proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1;
          node.style.opacity = visible ? '1' : '0';
          node.style.transform = `translate(-50%, -100%) translate(${((proj.x + 1) / 2) * el.clientWidth}px, ${((1 - proj.y) / 2) * el.clientHeight}px)`;
        }
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('click', onClick as (e: MouseEvent) => void);
      clearFloat();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, []);

  // セリフが変わるたびに、カメラを切りかえる
  useEffect(() => {
    api.current?.cut(live.current);
  }, [props.cue]);

  return (
    <div className="st3">
      <div className="st3-gl" ref={host} />
      <div className="st3-labels" ref={labelBox}>
        {(['kiryu', 'kamishiro', 'tsukishiro'] as StageWho[]).map((w) => {
          const l = props.labels[w];
          return (
            <span key={w} data-who={w} className={`st3-l ${l?.chip?.c ?? ''}`}>
              <span className="st3-pips" aria-hidden>
                {[0, 1].map((i) => (
                  <i key={i} className={i < (l?.pips ?? 0) ? 'on' : ''} />
                ))}
              </span>
              {l?.chip && <b>{l.chip.t}</b>}
            </span>
          );
        })}
      </div>
    </div>
  );
}
