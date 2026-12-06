/**
 * キャラ紹介ページ（/cast/）のデータ。見た目と声をここで決めて、決まったら台本の絵・配役に反映する。
 * - 絵: public/cast/<id>.jpg（art/cast/ で描いて scripts/to-jpg.sh で変換）
 * - 声: tries の番号（VOICEVOX の speaker）で lines を読んだサンプルを scripts/cast-voice.mts で作る
 *   いまの配役（harness.config.mts の VOICE_CAST）は自動で先頭に入る。VOICE_CAST に無い人（ゲームにまだ出ない人）は、ElevenLabs の声だけ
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
  /** ElevenLabs の声（scripts/cast-voice.mts が API で作る。.env に ELEVENLABS_API_KEY が要る）。先頭が、やりとりの見本で使う声 */
  eleven?: { voiceId: string; name: string }[];
};

export const CAST: CastMember[] = [
  {
    id: 'himuro', name: '氷室', kana: 'ひむろ', profile: '28歳／女性／ミナトの企画スタッフ', role: '主人公（犯人）',
    look: 'あごまでの黒髪ボブ、黒いパンツスーツ、細い黒ネクタイ、白い手袋。首からスタッフ用のカメラ',
    lines: ['かしこまりました。みなさん、こちらへどうぞ', 'ここがリビングです。この大きな画面で、ミナトさんのメインの配信が見られます', '……私が、本物の名探偵を育てなきゃ'],
    tries: [66, 37, 46, 23, 29],
    // 12/6 本人: 氷室の声は Honoka にする（前は Konoha。Konoha は霧生へ）
    eleven: [{ voiceId: '5I5dvUIAoHkJi5p41hL1', name: 'ElevenLabs: Honoka' }],
  },
  {
    id: 'yanikawa', name: 'やにかわ', kana: 'やにかわ', profile: '年齢不明／謎の生き物／自称名探偵', role: '迷推理で黒田を犯人にする',
    look: '白くて丸いうさぎのような生き物。「= =」の目、片耳にばんそうこう。ホームズの服装に、いつものタバコ',
    lines: ['ふう……。泣く子も黙る、名探偵兼エンジニア系YouTuber、やにかわです', '一億あったら、探偵事務所を建てるね。……あと、エナドリを箱で買う', '……あんたも、吸う？'],
    tries: [113, 61],
  },
  {
    id: 'minato', name: 'ミナト', kana: 'みなと', profile: '26歳／男性／大物YouTuber', role: '被害者',
    look: '短い茶色の髪、白い歯の笑顔、白Tシャツに黒いスタジャン、首にゴールドのヘッドホン',
    lines: ['みんなー！　ミナトだよー！', '今回の企画は、これ！　無人島スマホ断ち、一億円チャレンジー！', 'そのかわり、みんなの胸にこのカメラをつけて、ひとりひとり個別配信もするからね。ズルはできないよ！'],
    tries: [41, 39, 52],
    // 12/6 本人: ミナトの声は Ritsuto
    eleven: [{ voiceId: 'A4AyGcPAjb1pHgflyZZp', name: 'ElevenLabs: Ritsuto' }],
  },
  {
    id: 'kuroda', name: '黒田', kana: 'くろだ', profile: '55歳／男性／元・炎上系YouTuber、いまは議員', role: '冤罪をかけられる人',
    // 12/6 本人: 見た目は42歳くらいの若さにする（金髪のオールバック、若めの顔）。体格は「90キロぐらいの中肉中背」
    // （はじめの絵はやせすぎ、次の絵は太りすぎだった）。年齢の55歳は変えていない（本文に「55歳は、年寄りですか」がある）
    look: '金髪のオールバック、若めの顔（見た目は42歳くらい）、90キロくらいの中肉中背。紫の三つぞろいのスーツ、金の腕時計、襟に議員バッジ',
    lines: ['おい今、炎上って言いかけただろ', 'まあいい。昔の話だ。いまは国民のために働いてるんでな', 'おい！　誰か！　オレじゃねえって言ってんだろ！'],
    tries: [99, 13, 21],
    // 12/6 本人: 黒田の声は odanobuVT（うさんくさい声）。候補は PiropiroRX・Henry・odanobuVT だった
    eleven: [{ voiceId: 'QPtBgsg1dxKTQHNpHrHt', name: 'ElevenLabs: odanobuVT' }],
  },
  {
    id: 'tsukishiro', name: '月城', kana: 'つきしろ', profile: '28歳／??性／暴露系インフルエンサー', role: '育てる三人（本当はホワイ型）',
    look: '黒いツインテール（前髪ぱっつん）、大きな丸い目、レースのヘッドドレス、黒と深紅のゴスロリ、厚底の靴。黒い革表紙の手帳',
    lines: ['どうも。暴露系の月城です。よろしくお願いします', '霧生さん、占いって、本当に当たるんですか', '……ネットって、こうなるのが早いですよね'],
    tries: [16, 6, 9],
  },
  {
    id: 'kamishiro', name: '雨宮', kana: 'あまみや', profile: '20歳／男性／実験系YouTuber（仮面の実験お兄さん）', role: '育てる三人（本当はフー型）',
    look: '茶色のぼさぼさ髪に、白い笑い顔の仮面（ぜったいに外さない）。黄緑のつなぎに大きな赤い蝶ネクタイ、スライムのしみ',
    lines: ['雨宮です！　実験の動画をやってます。船酔いはもう治りました。よろしくお願いします！', '……外しません。ぜったいに', '……ほんとに、黒田さんなんですかね'],
    tries: [100, 12, 73, 11],
    // 12/6 本人: 雨宮の声は Akira。候補は Minto・Akira・Nagi だった
    eleven: [{ voiceId: 'CtUbzbpXB2NakSL8sYID', name: 'ElevenLabs: Akira' }],
  },
  {
    id: 'kiryu', name: '霧生', kana: 'きりゅう', profile: '37歳／女性／占い系インフルエンサー（元マジシャン）', role: '育てる三人（本当はハウ型）',
    look: 'つやのある黒髪のまとめ髪、黒い燕尾ジャケットにロングスカート、黒い手袋、斜めの小さなシルクハット、胸にタロット',
    lines: ['横になったほうが楽ですよ。遠くの島を見ていると、少しましになります', '当たるように話すのが、仕事ですから', '床のまん中だけ、板の色がちがいますね'],
    tries: [94, 29, 4],
    // 12/6 本人: 霧生の声は Konoha（前は氷室の声だった）
    eleven: [{ voiceId: 'T7yYq3WpB94yAuOXraRi', name: 'ElevenLabs: Konoha' }],
  },
  {
    // 12/6 本人: 妹の声は Kurumin、見た目は「ギャルっぽい見た目の美容インフルエンサー」。はじめは紹介ページにだけ足した。
    // 同じ日に2章の本文（回想）ができて、ゲームの配役（harness.config.mts の ELEVEN）にも入れた。VOICEVOX の声は無い。
    // 髪・服などの細かい見た目と、2つめのセリフは、みこの案。1つめのセリフは、プロットで決まっている回想のセリフ
    id: 'hinano', name: 'ひなの', kana: 'ひなの', profile: '氷室の妹／女性／美容インフルエンサー', role: '回想に出る（サブプロットの相手）',
    look: 'ギャルっぽい見た目。ミルクティー色の長い巻き髪、ばっちりしたメイク、長いネイル、大きなフープピアス。肩の出たニットにチェックのミニスカート、厚底のブーツ',
    lines: ['私、インフルエンサーなんだよ！有名人なんだからね', 'ねえ、このケーキ、すっごくおいしいよ'],
    tries: [],
    eleven: [{ voiceId: 'UiDW9qKjB9LaJDdoINsZ', name: 'ElevenLabs: Kurumin' }],
  },
];

/** サンプル音声のファイル名（public/cast/voice/ の中） */
export function sampleFile(id: string, speaker: number | string, line: string): string {
  let h = 0x811c9dc5;
  const s = `${id}\u0000${speaker}\u0000${line}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${id}-${speaker}-${h.toString(16).padStart(8, '0')}.mp3`;
}
