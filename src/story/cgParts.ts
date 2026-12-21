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
  /** 絵の形式（ない時は、bg が jpg、ほかは webp） */
  ext?: 'jpg' | 'webp';
}
/**
 * 上に重ねる動き（部品を分けなくても使える）。x・y は中心、w・h は大きさ（どれも絵ぜんたいに対する %）
 *   candle = ろうそく・ランプの炎のゆらぎ／noise = 監視カメラ・録画の映像のノイズ／dust = 光の中を舞うほこり／
 *   clouds = 流れる雲の影／screen = 画面のちらつき／lightning = 遠くのいなずま／glint = 海のきらめき（下半分）
 */
export interface Fx {
  id: 'candle' | 'noise' | 'dust' | 'clouds' | 'screen' | 'lightning' | 'glint';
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
