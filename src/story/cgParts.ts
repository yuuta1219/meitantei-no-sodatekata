/**
 * 部品ごとに動かす一枚絵（Live2D 風）。12/21 本人「cg-true-end なら髪の毛がゆれる、cg-carrot なら耳がぴこぴこして、フォークでニンジンを動かす動作を続ける」
 * 部品の絵は Codex で分ける（art/parts/PROMPT.md）→ scripts/parts.sh で public/story/<絵>.<部品>.webp（奥 bg は .jpg）にする。
 * parts は、うしろから順（あとのものほど手前）。anim は src/ui/styles.css の .ks-a-<anim>、origin は回す軸（部品の絵の中の位置。絵ぜんたいに対する %）。
 * scene は絵ぜんたいの動き（.ks-scene-<scene>）、fx は上に重ねる光など（.ks-fx-<fx>）。
 */
export interface CgPart {
  id: string;
  anim?: string;
  origin?: string;
  /** 絵の形式（ない時は、bg と base（部品を抜いた絵ぜんたい）が jpg、ほかは webp） */
  ext?: 'jpg' | 'webp';
  /**
   * 網の目で曲げる（髪・布など。HairWind.tsx）。root = 根もと（1536×1024 の中の px）、d0 = 曲がりはじめる距離、d1 = 毛先までの距離、
   * amp = 曲がる大きさ（MV の髪は 0.5〜1.25）、ph = ゆれのずれ
   */
  bend?: { root: [number, number]; d0: number; d1: number; amp: number; ph?: number };
}
/**
 * 上に重ねる動き（部品を分けなくても使える）。x・y は中心、w・h は大きさ（どれも絵ぜんたいに対する %）
 *   candle = ろうそく・ランプの炎のゆらぎ／noise = 監視カメラ・録画の映像のノイズ／dust = 光の中を舞うほこり／
 *   clouds = 流れる雲の影／screen = 画面のちらつき／lightning = 遠くのいなずま／glint = 海のきらめき／dapple = 木もれ日／
 *   sparkle = きらっと光る点／smoke = たちのぼる煙（x・y は煙の出るところ）／rain = 降る雨
 */
export interface Fx {
  id: 'candle' | 'noise' | 'dust' | 'clouds' | 'screen' | 'lightning' | 'glint' | 'dapple' | 'sparkle' | 'smoke' | 'rain';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}
export interface CgDef {
  parts?: CgPart[];
  /** 風になびく髪（HairWind.tsx。src/story/hair/<名前>.json と public/story/<絵>-hair/）。部品の上に重ねる */
  hair?: string;
  scene?: string;
  fx?: Fx[];
}

export const CG_PARTS: Record<string, CgDef> = {
  // ---- 重ねる動きだけの絵（部品は動かさない。12/21 本人「パーツを動かす方針に。すべる動きはやめて」）
  'c1/cg-bloodstain': { fx: [{ id: 'candle', x: 50, y: 45, w: 110, h: 90 }] },
  'c1/cg-cctv': { fx: [{ id: 'noise' }, { id: 'candle', x: 46, y: 12, w: 7, h: 6 }, { id: 'candle', x: 67, y: 6, w: 4 }, { id: 'candle', x: 83.5, y: 43, w: 3 }, { id: 'candle', x: 32, y: 23, w: 3 }] },
  'c1/cg-minato-back': { fx: [{ id: 'screen', x: 58.5, y: 62, w: 5, h: 4 }] },
  'c1/cg-red-rain': { fx: [{ id: 'candle', x: 10, y: 24, w: 4 }] },
  'c1/cg-window-minato': { fx: [{ id: 'candle', x: 50, y: 45, w: 30, h: 25 }] },
  'c2/cg-cctv-button': { fx: [{ id: 'noise' }, { id: 'candle', x: 51.3, y: 22, w: 4 }] },
  'c2/cg-closed-door': { fx: [{ id: 'screen', x: 50, y: 54.5, w: 14, h: 2 }] },
  'c2/cg-edit-photo': { fx: [{ id: 'screen', x: 22, y: 38, w: 30, h: 32 }, { id: 'candle', x: 22.5, y: 15, w: 6 }] },
  'c2/cg-kuroda-sand': { fx: [{ id: 'candle', x: 8.5, y: 24, w: 4 }] },
  'c2/cg-photo-cake': { fx: [{ id: 'candle', x: 50, y: 46, w: 8, h: 5 }, { id: 'candle', x: 44, y: 10, w: 6 }] },
  'c2/cg-photo-park': { fx: [{ id: 'dapple', x: 50, y: 70, w: 100, h: 60 }] },
  'c2/cg-photo-sea': { fx: [{ id: 'glint', x: 50, y: 85, w: 100, h: 30 }] },
  'c2/cg-pit': { fx: [{ id: 'candle', x: 47, y: 45, w: 22, h: 18 }] },
  'end/cg-footage': { fx: [{ id: 'noise' }, { id: 'clouds' }] },
  'end/cg-handcuff': { fx: [{ id: 'dust', x: 26, y: 28, w: 34, h: 50 }, { id: 'candle', x: 82.4, y: 22.5, w: 3 }] },
  'end/cg-himuro-smile': { fx: [{ id: 'screen', x: 70, y: 30, w: 34, h: 30 }, { id: 'candle', x: 46, y: 6, w: 8, h: 6 }] },
  'end/cg-key': { fx: [{ id: 'sparkle', x: 47, y: 42, w: 4 }] },
  'end/cg-pulse': { fx: [{ id: 'candle', x: 50, y: 3, w: 10, h: 6 }] },
  'ep1/cg-courtyard': { fx: [{ id: 'clouds' }] },
  'ep1/cg-fall': { fx: [{ id: 'noise' }] },
  'ep1/cg-hit': { fx: [{ id: 'noise' }] },
  'ep1/cg-island': { fx: [{ id: 'glint', x: 50, y: 82, w: 100, h: 34 }, { id: 'clouds' }] },
  'ep1/cg-masked': { fx: [{ id: 'noise' }] },
  'ep1/cg-terrace-two': { fx: [{ id: 'smoke', x: 83.5, y: 58.5 }, { id: 'clouds' }] },
  'ep1/cg-terrace': { fx: [{ id: 'smoke', x: 83.5, y: 58.5 }, { id: 'lightning', x: 45, y: 38 }, { id: 'clouds' }] },
  'x/cg-clip': { fx: [{ id: 'rain' }, { id: 'noise' }] },
  // やにかわが黒田を指さす: 前足でビシッ、ビシッ。黒田は両手を前に出して「ちがう、ちがう」。シャンデリアのろうそく、窓のいなずま、うしろの画面のちらつき
  'c1/cg-accuse': {
    parts: [
      { id: 'base' },
      { id: 'hands', anim: 'flail', origin: '76% 46.7%' },
      { id: 'paw', anim: 'jab', origin: '28% 50.8%' },
    ],
    fx: [
      { id: 'candle', x: 48.5, y: 6, w: 22, h: 8 },
      { id: 'lightning', x: 8, y: 25, w: 12, h: 45 },
      { id: 'screen', x: 54, y: 31, w: 30, h: 29 },
    ],
  },
  // 頭をかかえる氷室: ときどき、体がふるえる。うしろのソファのやにかわは止まったまま。シャンデリアのろうそく
  'c1/cg-himuro-head': {
    parts: [{ id: 'bg' }, { id: 'yani' }, { id: 'himuro', anim: 'shiver', origin: '73% 100%' }],
    fx: [{ id: 'candle', x: 36, y: 6, w: 20, h: 8 }],
  },
  // カフェで、スマホを見せるひなの: 長い巻き髪の毛先がゆれて、スマホを持った腕が、ひじを軸にゆっくり左右に。窓ぎわの木もれ日
  'c2/cg-cafe-phone': {
    parts: [
      { id: 'base' },
      { id: 'hair', bend: { root: [846, 180], d0: 180, d1: 470, amp: 0.3, ph: 0.5 } },
      { id: 'arm', anim: 'show', origin: '38.4% 56.3%' },
    ],
    fx: [{ id: 'dapple', x: 18, y: 50, w: 40, h: 70 }],
  },
  // 落ちたケーキの前で、下げた両手が、小さくふるえる
  'c2/cg-cake-drop': { parts: [{ id: 'base' }, { id: 'hands', anim: 'tremble' }] },
  // ドアの前の黒田: ドアにふれた指が、とん、とん（いらいら）。壁のランプのゆらぎ
  'c1/cg-kuroda-wall': {
    parts: [{ id: 'base' }, { id: 'hand', anim: 'tap', origin: '79.1% 46.7%' }],
    fx: [{ id: 'candle', x: 51, y: 19, w: 5 }],
  },
  // 内ポケットのスマホ: 手袋の手が、ポケットの口を軸に、スマホを少しかたむけて、出し入れしかける
  // （スマホの下はポケットの口で切れているので、上下には動かさない）
  'c1/cg-phone': { parts: [{ id: 'base' }, { id: 'hand', anim: 'tilt', origin: '48.8% 55.7%' }] },
  // カフェで手をふるひなの: 手をふる腕が、ひじを軸に左右に。長い巻き髪の毛先がゆれる。窓ぎわの木もれ日
  'c2/cg-cafe-wave': {
    parts: [
      { id: 'base' },
      { id: 'hair', bend: { root: [770, 110], d0: 150, d1: 360, amp: 0.35, ph: 1.3 } },
      { id: 'arm', anim: 'wave', origin: '38.4% 24.9%' },
    ],
    fx: [{ id: 'dapple', x: 22, y: 70, w: 44, h: 50 }],
  },
  // 夜の会社でキーボードを打つ氷室: 指が細かく動く。画面のちらつき
  'c2/cg-office': {
    parts: [{ id: 'base' }, { id: 'hands', anim: 'type' }],
    fx: [{ id: 'screen', x: 17.5, y: 27, w: 9, h: 26 }],
  },

  // ミナトのノート: 白い手袋の手が、ページのはしに指をかけて、めくろうとしては止まる（袖は画面の右はしから出ているので、右はしを軸に回すだけ）
  'x/cg-note': {
    parts: [{ id: 'base' }, { id: 'hand', anim: 'page', origin: '100% 63.5%' }],
    fx: [{ id: 'candle', x: 28, y: 2, w: 22, h: 8 }],
  },
  // 夕食のやにかわ: 耳がときどきぴこぴこ（左右で少しずらす）、フォークを持った前足が手首を軸に行ったり来たりして、ニンジン1切れをつついて動かしつづける。
  // 耳は帽子のうしろ（体より奥）、前足とニンジンは手前。体は息をさせない（耳の根もとがずれるので）。ろうそくがゆらぐ
  'ep1/cg-carrot': {
    parts: [
      { id: 'bg' },
      { id: 'ear-l', anim: 'ear', origin: '51% 19.5%' },
      { id: 'ear-r', anim: 'ear2', origin: '62% 20.7%' },
      { id: 'body' },
      { id: 'carrot', anim: 'nudge' },
      { id: 'arm', anim: 'poke', origin: '37.4% 41%' },
    ],
    fx: [
      { id: 'candle', x: 39.7, y: 6, w: 9, h: 6 },
      { id: 'candle', x: 12.4, y: 13, w: 4 },
      { id: 'candle', x: 94.7, y: 13.3, w: 4 },
    ],
  },
  // 真エンド: 船の上で、目をとじて風に吹かれる氷室。髪は、エンディングMVと同じく、うしろ髪・前髪・耳の前の毛がぜんぶ風になびく
  // （12/21 本人「後ろ髪が動かないのは違和感。MV みたいに。細かい髪は嫌」）。土台は髪を抜いた絵。船がゆっくりゆれて、海がきらめく
  'end/cg-true-end': {
    parts: [{ id: 'nohair', ext: 'jpg' }],
    hair: 'true-end',
    scene: 'rock',
    fx: [
      { id: 'glint', x: 76, y: 82, w: 50, h: 30 },
      { id: 'glint', x: 14, y: 75, w: 24, h: 9 },
    ],
  },

};
