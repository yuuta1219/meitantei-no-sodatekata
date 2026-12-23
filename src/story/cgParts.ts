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
  scene?: string;
  fx?: Fx[];
}

export const CG_PARTS: Record<string, CgDef> = {
  // ---- 重ねる動きだけの絵（部品は動かさない。12/21 本人「パーツを動かす方針に。すべる動きはやめて」）
  // 12/23 の描きなおし（/remake/ で本人が「新しい絵にする」を選んだ絵）で、光の位置を新しい絵に合わせなおした
  // 血の絵（c1/cg-bloodstain・c2/cg-pit）には、ろうそくの光を重ねない（12/21 本人「血があるシーン、点滅してるし赤くない」。オレンジの光が血の上でちらついていた）
  'c1/cg-cctv': { fx: [{ id: 'noise' }, { id: 'candle', x: 47.5, y: 9, w: 9, h: 6 }, { id: 'candle', x: 24, y: 33, w: 2.5 }, { id: 'candle', x: 38, y: 24, w: 2 }, { id: 'candle', x: 84, y: 33, w: 2.5 }, { id: 'candle', x: 89, y: 51, w: 2.5 }] },
  'c1/cg-minato-back': { fx: [{ id: 'screen', x: 60, y: 60.5, w: 3.5, h: 4 }] },
  'c1/cg-red-rain': { fx: [{ id: 'candle', x: 68, y: 49.5, w: 2 }] },
  'c1/cg-window-minato': { fx: [{ id: 'candle', x: 50, y: 24, w: 4 }, { id: 'candle', x: 49, y: 50, w: 26, h: 14 }] },
  'c2/cg-cctv-button': { fx: [{ id: 'noise' }, { id: 'candle', x: 33.5, y: 8, w: 3 }] },
  'c2/cg-closed-door': { fx: [{ id: 'screen', x: 50, y: 54.5, w: 14, h: 2 }] },
  'c2/cg-edit-photo': { fx: [{ id: 'screen', x: 22, y: 38, w: 30, h: 32 }, { id: 'candle', x: 22.5, y: 15, w: 6 }] },
  'c2/cg-kuroda-sand': { fx: [{ id: 'candle', x: 63.4, y: 42, w: 2.5 }, { id: 'candle', x: 9.1, y: 26.4, w: 2.5 }] },
  'c2/cg-photo-cake': { fx: [{ id: 'candle', x: 53.5, y: 53, w: 22, h: 7 }, { id: 'candle', x: 51, y: 8, w: 7 }] },
  'c2/cg-photo-park': { fx: [{ id: 'dapple', x: 50, y: 70, w: 100, h: 60 }] },
  'c2/cg-photo-sea': { fx: [{ id: 'glint', x: 7, y: 35, w: 14, h: 30 }, { id: 'glint', x: 93, y: 35, w: 14, h: 30 }, { id: 'glint', x: 50, y: 96, w: 100, h: 8 }] },
  'end/cg-footage': { fx: [{ id: 'noise' }, { id: 'clouds' }] },
  'end/cg-handcuff': { fx: [{ id: 'dust', x: 14, y: 22, w: 28, h: 40 }, { id: 'candle', x: 82.8, y: 28, w: 3 }] },
  'end/cg-himuro-smile': { fx: [{ id: 'screen', x: 82, y: 45, w: 34, h: 50 }, { id: 'candle', x: 11.7, y: 4.5, w: 3 }] },
  'end/cg-key': { fx: [{ id: 'sparkle', x: 53, y: 54, w: 4 }] },
  // 天井の穴から落ちる青白い光の柱に、ほこりが舞う（6回目の絵。ろうそくの光はない）
  'end/cg-pulse': { fx: [{ id: 'dust', x: 23, y: 15, w: 16, h: 30 }] },
  'ep1/cg-courtyard': { fx: [{ id: 'clouds' }] },
  'ep1/cg-fall': { fx: [{ id: 'noise' }] },
  'ep1/cg-hit': { fx: [{ id: 'noise' }] },
  'ep1/cg-island': { fx: [{ id: 'glint', x: 60, y: 76, w: 80, h: 14 }, { id: 'clouds' }] },
  'ep1/cg-masked': { fx: [{ id: 'noise' }] },
  'ep1/cg-terrace-two': { fx: [{ id: 'smoke', x: 79.2, y: 66.4 }, { id: 'clouds' }] },
  'ep1/cg-terrace': { fx: [{ id: 'smoke', x: 36, y: 63 }, { id: 'lightning', x: 22, y: 30 }, { id: 'clouds' }] },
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
  // 頭をかかえる氷室（手前の左）: ときどき、体がふるえる。うしろのソファのやにかわは止まったまま（土台の絵に残す）。シャンデリアのろうそく
  'c1/cg-himuro-head': {
    parts: [{ id: 'base' }, { id: 'himuro', anim: 'shiver', origin: '35% 100%' }],
    fx: [{ id: 'candle', x: 80, y: 8, w: 12, h: 8 }],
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
    parts: [{ id: 'base' }, { id: 'hand', anim: 'tap', origin: '72.3% 53.7%' }],
    fx: [{ id: 'candle', x: 58, y: 13, w: 3 }],
  },
  // 黒田の内ポケットのスマホ: 正面に立つ霧生の黒い手袋の手。左手が上着の前を開き、右手が、ポケットの口を軸に、スマホを少しかたむけて出しかける
  // （12/23 本人「これって霧生のうでのはず。正面に立ってるから右腕左腕ぎゃく」で9回目に。スマホの下はポケットの口で切れているので、上下には動かさない。
  //   部品は、ななめのポケットの口＝スマホの左はしで上から605px・右はしで570px より下を切ってある）
  'c1/cg-phone': { parts: [{ id: 'base' }, { id: 'hand', anim: 'tilt', origin: '65.9% 57.4%' }] },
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
    parts: [{ id: 'base' }, { id: 'hand', anim: 'page', origin: '100% 24%' }],
    fx: [{ id: 'candle', x: 7, y: 6, w: 12, h: 10 }],
  },
  // 夕食のやにかわ: 耳がときどきぴこぴこ（左右で少しずらす）、フォークを持った前足が手首を軸に行ったり来たりして、ニンジン1切れをつついて動かしつづける。
  // 耳は帽子のうしろ（体より奥）、前足とニンジンは手前。体は息をさせない（耳の根もとがずれるので）。ろうそくがゆらぐ
  'ep1/cg-carrot': {
    parts: [
      { id: 'bg' },
      { id: 'ear-l', anim: 'ear', origin: '50.1% 34.2%' },
      { id: 'ear-r', anim: 'ear2', origin: '73.6% 40%' },
      { id: 'body' },
      { id: 'carrot', anim: 'nudge' },
      { id: 'arm', anim: 'poke', origin: '26% 64.5%' },
    ],
    fx: [{ id: 'candle', x: 91.1, y: 45.3, w: 2.5 }],
  },
  // 真エンド: 船の上で、目をとじて風に吹かれる氷室の横顔。うしろへ流れる髪と、顔の前の前髪が、風になびく
  // （12/21 本人「後ろ髪が動かないのは違和感。MV みたいに。細かい髪は嫌」）。12/23 の描きなおしで、髪は2つの部品を網の目で曲げる形に。
  // 土台（base）は、なびく髪を抜いて、おでこ・耳を描きたした絵。根もとは頭のてっぺん。船がゆっくりゆれて、海がきらめく
  'end/cg-true-end': {
    parts: [
      { id: 'base' },
      { id: 'back', bend: { root: [720, 80], d0: 60, d1: 700, amp: 0.55, ph: 0 } },
      { id: 'bangs', bend: { root: [500, 0], d0: 120, d1: 600, amp: 0.3, ph: 1.7 } },
    ],
    scene: 'rock',
    fx: [
      { id: 'glint', x: 22, y: 64, w: 44, h: 14 },
      { id: 'glint', x: 82, y: 72, w: 36, h: 18 },
    ],
  },

};
