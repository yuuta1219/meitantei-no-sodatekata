/**
 * キャラ紹介ページ（/cast/）のデータ。見た目と声をここで決めて、決まったら台本の絵・配役に反映する。
 * - 絵: public/cast/<id>.jpg（art/cast/ で描いて scripts/to-jpg.sh で変換）
 * - 声: tries の番号（VOICEVOX の speaker）で lines を読んだサンプルを scripts/cast-voice.mts で作る
 *   いまの配役（harness.config.mts の VOICE_CAST）は自動で先頭に入る
 */
export type CastMember = {
  id: string;
  name: string;
  kana: string;
  profile: string;
  role: string;
  look: string;
  lines: string[];
  /** 聞きくらべる候補の声（いまの配役以外） */
  tries: number[];
};

export const CAST: CastMember[] = [
  {
    id: 'himuro', name: '氷室', kana: 'ひむろ', profile: '28歳／女性／ミナトの企画スタッフ', role: '主人公（犯人）',
    look: 'あごまでの黒髪ボブ、黒いパンツスーツ、細い黒ネクタイ、白い手袋。首からスタッフ用のカメラ',
    lines: ['かしこまりました。みなさん、こちらへどうぞ', 'ここがリビングです。この大きな画面で、ミナトさんのメインの配信が見られます', '……私が、本物の名探偵を育てなきゃ'],
    tries: [66, 37, 46, 23, 29],
  },
  {
    id: 'yanikawa', name: 'やにかわ', kana: 'やにかわ', profile: '年齢不明／謎の生き物／自称名探偵', role: '迷推理で黒田を犯人にする',
    look: '白くて丸いうさぎのような生き物。「= =」の目、片耳にばんそうこう。ホームズの服装に、いつものタバコ',
    lines: ['ふう……。泣く子も黙る、名探偵兼エンジニア系YouTuber、やにかわです', '一億あったら、探偵事務所を建てるね。……あと、エナドリを箱で買う', '……あんたも、吸う？'],
    tries: [113, 61],
  },
  {
    id: 'minato', name: 'ミナト', kana: 'みなと', profile: '26歳／男性／大物YouTuber', role: '被害者',
    look: '金髪のツーブロック、白い歯の笑顔、白Tシャツに赤いスタジャン、首にゴールドのヘッドホン',
    lines: ['みんなー！　ミナトだよー！', '今回の企画は、これ！　無人島スマホ断ち、一億円チャレンジー！', 'そのかわり、みんなの胸にこのカメラをつけて、ひとりひとり個別配信もするからね。ズルはできないよ！'],
    tries: [11, 52],
  },
  {
    id: 'kuroda', name: '黒田', kana: 'くろだ', profile: '55歳／男性／元・炎上系YouTuber、いまは議員', role: '冤罪をかけられる人',
    look: '灰色のオールバック、太い眉、紫の三つぞろいのスーツ、金の腕時計、襟に議員バッジ',
    lines: ['おい今、炎上って言いかけただろ', 'まあいい。昔の話だ。いまは国民のために働いてるんでな', 'おい！　誰か！　オレじゃねえって言ってんだろ！'],
    tries: [82, 13, 21],
  },
  {
    id: 'tsukishiro', name: '月城', kana: 'つきしろ', profile: '28歳／女性／暴露系インフルエンサー', role: '育てる三人（本当はホワイ型）',
    look: '黒いツインテール、レースのヘッドドレス、黒と深紅のゴスロリ、厚底の靴。黒い革表紙の手帳',
    lines: ['どうも。暴露系の月城です。よろしくお願いします', '霧生さん、占いって、本当に当たるんですか', '……ネットって、こうなるのが早いですよね'],
    tries: [16, 6, 9],
  },
  {
    id: 'kamishiro', name: '神代', kana: 'かみしろ', profile: '20歳／男性／実験系YouTuber（厨二病）', role: '育てる三人（本当はフー型）',
    look: '茶色のぼさぼさ髪。白衣に黒マント、眼帯、腕に包帯、指ぬきグローブ。胸に試験管',
    lines: ['神代です！　実験の動画をやってます。船酔いはもう治りました。よろしくお願いします！', '……これは、その、雰囲気です', '……ほんとに、黒田さんなんですかね'],
    tries: [12, 73, 99, 11],
  },
  {
    id: 'kiryu', name: '霧生', kana: 'きりゅう', profile: '48歳／女性／占い系インフルエンサー（元マジシャン）', role: '育てる三人（本当はハウ型）',
    look: '銀の混じった黒髪のまとめ髪、黒い燕尾ジャケットにロングスカート、黒い手袋、斜めの小さなシルクハット、胸にタロット',
    lines: ['横になったほうが楽ですよ。遠くの島を見ていると、少しましになります', '当たるように話すのが、仕事ですから', '床のまん中だけ、板の色がちがいますね'],
    tries: [29, 66, 4],
  },
];

/** サンプル音声のファイル名（public/cast/voice/ の中） */
export function sampleFile(id: string, speaker: number, line: string): string {
  let h = 0x811c9dc5;
  const s = `${id}\u0000${speaker}\u0000${line}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${id}-${speaker}-${h.toString(16).padStart(8, '0')}.mp3`;
}
