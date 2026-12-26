/**
 * このゲーム用の設定。新しいゲームを始めたら、まずここを書き換える。
 * scripts/*.mts がここを読む。
 */
import { robotKana } from './scripts/lib/story.mts';

export const CONFIG = {
  /** ゲームの名前（OGP・シェア文・一覧ページの見出しに使う） */
  title: '名探偵の育てかた',
  /** 本番の URL（OGP の画像は絶対 URL でないと SNS で出ない） */
  siteUrl: 'https://meitantei-no-sodatekata.com',
  /** シェアのハッシュタグ（# なし） */
  hashtag: '名探偵の育てかた',

  /** 台本ファイル（上から順に第1話, 第2話…） */
  scripts: ['story/ep1.txt', 'story/night.txt', 'story/endings.txt'],
  /** 紙芝居の絵の置き場所（台本の「絵:ep1/01-pod」→ public/story/ep1/01-pod.jpg） */
  storyImageDir: 'public/story',

  /** ボイス */
  voice: {
    /** VOICEVOX エンジン（起動しておく） */
    engineUrl: 'http://127.0.0.1:50021',
    /** エンジンの場所（起動コマンド: cd <ここ> && ./run --host 127.0.0.1 --port 50021） */
    engineDir: '/Users/sakiyamayuuta/workspace/kyozai-video/engines/voicevox/macos-arm64',
    /** mp3 の書き出し先と、作ったセリフの一覧（ゲームが「声があるか」を見る） */
    outDir: 'public/voice',
    listFile: 'src/story/voices.json',
    /** 名前のないセリフ（【中央】やカギかっこなし）を読む人 */
    narrator: 'ナレーション',
    /** 声だけ作る台本（ゲームの話には入らない。紹介画像やシーン一覧にも出ない）。討論の試作 /debate/ のセリフ（scripts/debate-lines.ts で書き出す） */
    extraScripts: ['story/debate.txt', 'story/explore.txt', 'story/court-fix.txt', 'story/opening.txt', 'story/nothing.txt'],
  },
};

/**
 * 声の配役（VOICEVOX のキャラ）。ここに無い人（遊び方・効果音など）は声なし。
 * speaker 番号は http://127.0.0.1:50021/speakers で調べる。
 * クレジットに「VOICEVOX:キャラ名」を出す必要がある（name を使う）。
 */
export const VOICE_CAST: Record<string, { speaker: number; name: string; speed?: number; pitch?: number; intonation?: number }> = {
  // 地の文（ナレーション）は、声なし（12/6 本人: 地の文は音声なしがいい）。ここに「ナレーション」を書くと、地の文にも声がつく
  氷室: { speaker: 122, name: '暁記ミタマ', speed: 1.05 },
  やにかわ: { speaker: 116, name: 'あんこもん（けだるげ）', speed: 1.1 },
  ミナト: { speaker: 11, name: '玄野武宏', speed: 1.1 },
  黒田: { speaker: 82, name: '青山龍星（不機嫌）', speed: 1.05 },
  月城: { speaker: 60, name: '猫使ビィ（人見知り）', speed: 1.05 },
  雨宮: { speaker: 99, name: '離途', speed: 1.1 },
  // 霧生は ElevenLabs だけ（下の ELEVEN）。前の VOICEVOX の配役（もち子さん）は、ゲームに使うには許可がいるので、12/26 に本人の OK で声12本とクレジットを消した。前の形の台本（night・endings）の霧生は声なし
  // 「コメント」も声なし
};

/**
 * ElevenLabs で作る人（ここに書いた人だけ。ほかは VOICEVOX）。
 * voiceId は ElevenLabs の声の ID。API キーは .env に ELEVENLABS_API_KEY=... と書く（.env は git に入らない）。
 * 演技のタグ（[angry] など）をつけたいセリフは story/acting.json に「もとのセリフ: タグつきのセリフ」で書く（セリフだけ。地の文には、つけない）。
 */
/**
 * scripts: この台本のセリフだけ ElevenLabs で作る（書かなければ全部の台本）。ほかの台本のぶんは VOICEVOX のまま。
 * tag: 演技の指示（acting.json）が無いときに、文の頭につけるタグ。
 */
export const ELEVEN: Record<string, { voiceId: string; model?: string; scripts?: string[]; tag?: string }> = {
  // 12/6 本人が決めた配役（モデルは既定の eleven_v4）。演技の指示は story/acting.json
  // 氷室は Honoka（12/6 まで Konoha。Konoha は霧生へ）。
  // 1章の最後のセリフ「私が……殺したのに。……あの人じゃ、一生たどりつけない。私が、本物の名探偵を育てなきゃ」は、
  // 紹介ページの「1章の最後のセリフ」の見本（public/cast/voice/sc-el-5I5d…-51506323.mp3）を public/voice/237ceac7.mp3 にコピーして使っている。
  // ElevenLabs が最後の文を2回言ったので、9.6秒で切って2回目を落としてある（Konoha のときも同じことが起きた）。作りなおしになったら、文字起こしで確かめて、切りなおす
  氷室: { voiceId: '5I5dvUIAoHkJi5p41hL1' },
  ミナト: { voiceId: 'A4AyGcPAjb1pHgflyZZp' }, // Ritsuto
  // 前の形のままの台本（night・endings）は、書きなおすまで VOICEVOX のままにする
  黒田: { voiceId: 'QPtBgsg1dxKTQHNpHrHt', scripts: ['story/ep1.txt', 'story/debate.txt', 'story/explore.txt', 'story/court-fix.txt', 'story/nothing.txt'] }, // odanobuVT
  雨宮: { voiceId: 'CtUbzbpXB2NakSL8sYID', scripts: ['story/ep1.txt', 'story/debate.txt', 'story/explore.txt', 'story/court-fix.txt', 'story/nothing.txt'] }, // Akira
  霧生: { voiceId: 'T7yYq3WpB94yAuOXraRi', scripts: ['story/ep1.txt', 'story/debate.txt', 'story/explore.txt', 'story/court-fix.txt', 'story/nothing.txt'] }, // Konoha
  // ひなの（氷室の妹。回想に出る）は Kurumin。VOICEVOX の配役（VOICE_CAST）は無い。ElevenLabs だけ
  ひなの: { voiceId: 'UiDW9qKjB9LaJDdoINsZ' },
};

/** この人のセリフに声をつけるか（VOICEVOX の配役か、ElevenLabs の声がある人） */
export const hasVoice = (who: string): boolean => !!(VOICE_CAST[who] || ELEVEN[who]);

/** 心の声（「（……）」で始まるセリフ）だけ別の声にする人 */
export const WHISPER: Record<string, number> = {
  やにかわ: 117, // 心の声はあんこもん（ささやき）
};

/**
 * 声に出すときだけ読みを直す（画面の文字はそのまま）。
 * 読みまちがいを見つけたら、ここに1行ずつ足す（理由もコメントで残す）。
 */
const READINGS: [RegExp, string][] = [
  [/唱え/g, 'となえ'], // 「うたえ」と読まれる
  [/十分。/g, 'じゅっぷん。'], // 「じゅうぶん」と読まれる
  [/AI/g, 'エーアイ'],
  [/太客/g, 'ふときゃく'], // 「ふとしきゃく」「いときゃく」と読まれる（練習の討論のやにかわ）
  [/^妙、ですか？$/, 'みょう、ですか？'], // 雨宮（ElevenLabs）。文字起こしで「尿ですか」になった
  [/月城/g, 'つきしろ'], // 名前の読み
  [/雨宮/g, 'あまみや'],
  [/霧生/g, 'きりゅう'],
  [/スマホ断ち/g, 'スマホだち'], // 「スマホたち」と読まれる
  [/(\d{1,2}):00/g, '$1時'], // 【中央】の時刻。「21:00」が「にじゅういち、ぜろぜろ」になる
  [/(\d{1,2}):(\d{2})/g, '$1時$2分'],
  [/館/g, 'やかた'], // 「かん」と読まれる
  [/管/g, 'くだ'], // 「かん」と読まれる
  [/通っていた/g, 'とおっていた'], // 「かよっていた」と読まれる
  [/入れません/g, 'はいれません'], // 「いれません」と読まれる
  [/1部屋/g, 'ひとへや'], // 「いちへや」と読まれる
  [/金のかけ/g, 'かねのかけ'], // 「きんのかけどころ」と読まれる
  [/何の話/g, 'なんの話'], // 「なにのはなし」と読まれる
  [/何の動画/g, 'なんの動画'],
  [/何なん/g, 'なんなん'], // 「なになんですか」と読まれる
  [/手がふるえ/g, 'てがふるえ'], // 「しゅがふるえ」と読まれる
  [/くんはね、/g, 'くんわね、'], // 助詞の「は」が「ハ」と読まれる
  [/今夜はね、/g, '今夜わね、'],
  [/金は、いくら/g, 'かねは、いくら'], // 「きんは」と読まれる
  [/3件/g, 'さんけん'], // 「さんげん」と読まれる
  [/にせもの/g, '偽物'], // 「に、せ、もの」と切れる
  // ここから1章で見つけた読みまちがい（ほかの行に当たらないように、前後の言葉ごと書く）
  [/選挙の金/g, '選挙のかね'], // 「きん」と読まれる
  [/焼き菓子を1つ/g, 'やきがしを1つ'], // 「やきかし」と読まれる
  [/6人ぶん/g, 'ろくにんぶん'], // 「ろくじんぶん」と読まれる
  [/……は？/g, '……ハ？'], // 聞きかえす「は？」が、助詞の「ワ」と読まれる
  [/ふたの下/g, 'ふたのした'], // 「ふたのか」と読まれる
  [/母屋の下/g, '母屋のした'], // 「もと」と読まれる
  [/通っています/g, 'とおっています'], // 「かよっています」と読まれる
  [/も、空だった/g, 'も、からだった'], // 「そら」と読まれる
  [/角が、赤い/g, 'かどが、赤い'], // 「かく」と読まれる
  [/角が、赤かった/g, 'かどが、赤かった'], // 討論の霧生。「つの」と読まれた（12/22 β版の感想）
  [/そこの面。/g, 'そこのめん。'], // 黒田が雨宮の仮面を指して言う。「ツラ」と読まれた（12/22 β版の感想）
  [/見はられて/g, '見張られて'], // 「みわられて」に聞こえた（12/22 β版の感想）
  [/^名探偵、なんですか$/g, '名探偵なんですか？'], // 雨宮がやにかわに聞く。「名探偵って、何ですか」の意味に聞こえた（12/22 β版の感想）
  [/中に入れな/g, '中に、はいれな'], // 「いれなかった」と読まれる（入ることができない、の意味）。ひらがなだけだと「中には、いれな」と切られるので、読点を入れる
  [/歩くんだ/g, 'あるくんだ'], // 「あゆみくんだ」と読まれる
  [/中から鍵/g, 'なかから鍵'], // 「ちゅうから」と読まれる
  [/同じ人/g, 'おなじひと'], // 「どうじじん」と読まれる
  [/同じ話/g, 'おなじはなし'], // 「おなじばなし」と読まれる
  [/私には『金か』/g, '私には『かねか』'], // 「きんか」と読まれる（真エンドの氷室のセリフ。この1行だけに当たるように、前の言葉ごと書く）
  [/止めたよ。止めたのに/g, 'とめたよ。とめたのに'], // 「やめた」と読まれないように（真エンドの氷室のセリフ。この1行だけに当たるように、文ごと書く）
  [/BAD END/g, 'バッドエンド'], // アルファベットを1字ずつ読まれる
  [/END/g, 'エンド'],
  [/ドアが開いた/g, 'ドアがあいた'], // 「ひらいた」と読まれる
  [/開かなかった/g, 'あかなかった'],
  [/開かない/g, 'あかない'],
  [/組んでる人/g, 'くんでるひと'],
  [/(?<![0-9０-９])0時/g, 'れいじ'], // 「0時」は「ゼロジ」と読まれる。「20時」の0は巻きこまない // 「くんで、るにん」と読まれる（討論の試作のやにかわのセリフ）
  [/2つ開いた/g, 'ふたつあいた'],
  [/人が入れる/g, '人がはいれる'], // ミナトさがしの霧生（ElevenLabs）。文字起こしで「人がひれる」になった（「いれる」と読まれた）
  // 霧生（ElevenLabs）の「20時5分」が「ごぶ」「ごふ」になった4本（12/26 本人が気づいた。文字起こしで確かめた）。ちゃんと読めている行まで作りなおさないように、行ごとに書く
  [/^上で殴られたのは、20時5分/, '上で殴られたのは、20時ごふん'],
  [/^20時05分よりあとに、だれかが/, '20時ごふんよりあとに、だれかが'],
  [/^20時5分から21時56分のあいだに/, '20時ごふんから21時56分のあいだに'],
  [/^20時5分、ミナトさんは生きていて/, '20時ごふん、ミナトさんは生きていて'],
  [/吸いすぎ/g, 'すいすぎ'], // ハズレのやりとりの霧生（ElevenLabs）。文字起こしで「スイスリ」になった
  [/〜/g, 'ー'], // VOICEVOX は「〜」を読まずに切る（ふ〜ん →「ふ、ん」）。のばす音にする
  [/[《》（）]/g, ''],
  [/[“”「」]/g, ''],
  [/――/g, '、'],
];

export function speakable(text: string): string {
  // 読みの直しを先にかける。robotKana が先だと「無人島スマホ断ち」のカタカナがひらがなになって、直しが当たらない
  let t = text;
  for (const [re, to] of READINGS) t = t.replace(re, to);
  return robotKana(t);
}

/**
 * ElevenLabs に送る文。サイトのテキスト読み上げに貼るのと同じ形にする:
 * タグ（[calm] など）とカギかっこは残す（残したほうが、セリフとして演技がつく）。読みの直しだけかける。
 * acting は story/acting.json の「タグつきの文」。無ければ、セリフはカギかっこで包むだけ。
 */
export function elevenText(text: string, acting: string | undefined, isLine: boolean, tag?: string): string {
  const src = acting ?? (isLine ? `「${text}」` : tag ? `${tag} ${text}` : text);
  return src.split(/([「」])/).map((s) => (s === '「' || s === '」' ? s : speakable(s))).join('');
}

export function speakerFor(who: string, text: string): number {
  // VOICEVOX の配役が無い人（ElevenLabs だけの人）は -1
  return text.startsWith('（') && WHISPER[who] ? WHISPER[who] : VOICE_CAST[who]?.speaker ?? -1;
}
