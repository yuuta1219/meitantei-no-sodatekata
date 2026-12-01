/**
 * このゲーム用の設定。新しいゲームを始めたら、まずここを書き換える。
 * scripts/*.mts がここを読む。
 */
import { robotKana } from './scripts/lib/story.mts';

export const CONFIG = {
  /** ゲームの名前（OGP・シェア文・一覧ページの見出しに使う） */
  title: '名探偵の育てかた',
  /** 本番の URL（OGP の画像は絶対 URL でないと SNS で出ない） */
  siteUrl: 'https://example.vercel.app',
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
  },
};

/**
 * 声の配役（VOICEVOX のキャラ）。ここに無い人（遊び方・効果音など）は声なし。
 * speaker 番号は http://127.0.0.1:50021/speakers で調べる。
 * クレジットに「VOICEVOX:キャラ名」を出す必要がある（name を使う）。
 */
export const VOICE_CAST: Record<string, { speaker: number; name: string; speed?: number; pitch?: number; intonation?: number }> = {
  // ナレーションは主人公・氷室の語りなので、氷室と同じ声
  ナレーション: { speaker: 122, name: '暁記ミタマ', speed: 1.05 },
  氷室: { speaker: 122, name: '暁記ミタマ', speed: 1.05 },
  やにかわ: { speaker: 116, name: 'あんこもん（けだるげ）', speed: 1.1 },
  ミナト: { speaker: 11, name: '玄野武宏', speed: 1.1 },
  黒田: { speaker: 82, name: '青山龍星（不機嫌）', speed: 1.05 },
  月城: { speaker: 60, name: '猫使ビィ（人見知り）', speed: 1.05 },
  神代: { speaker: 99, name: '離途', speed: 1.1 },
  霧生: { speaker: 66, name: 'もち子さん（セクシー／あん子）', speed: 1.0 },
  // 「コメント」は声なし
};

/**
 * ElevenLabs で作る人（ここに書いた人だけ。ほかは VOICEVOX）。
 * voiceId は ElevenLabs の声の ID。API キーは .env に ELEVENLABS_API_KEY=... と書く（.env は git に入らない）。
 * 演技のタグ（[angry] など）をつけたいセリフは story/acting.json に「もとのセリフ: タグつきのセリフ」で書く。
 */
export const ELEVEN: Record<string, { voiceId: string; model?: string }> = {
  // 氷室: { voiceId: 'ここに声の ID' },
  // ナレーション: { voiceId: 'ここに声の ID' },
};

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
  [/月城/g, 'つきしろ'], // 名前の読み
  [/神代/g, 'カミシロ'],
  [/霧生/g, 'きりゅう'],
  [/スマホ断ち/g, 'スマホだち'], // 「スマホたち」と読まれる
  [/〜/g, 'ー'], // VOICEVOX は「〜」を読まずに切る（ふ〜ん →「ふ、ん」）。のばす音にする
  [/[《》（）]/g, ''],
  [/[“”「」]/g, ''],
  [/――/g, '、'],
];

export function speakable(text: string): string {
  let t = robotKana(text);
  for (const [re, to] of READINGS) t = t.replace(re, to);
  return t;
}

/**
 * ElevenLabs に送る文。サイトのテキスト読み上げに貼るのと同じ形にする:
 * タグ（[calm] など）とカギかっこは残す（残したほうが、セリフとして演技がつく）。読みの直しだけかける。
 * acting は story/acting.json の「タグつきの文」。無ければ、セリフはカギかっこで包むだけ。
 */
export function elevenText(text: string, acting: string | undefined, isLine: boolean): string {
  const src = acting ?? (isLine ? `「${text}」` : text);
  return src.split(/([「」])/).map((s) => (s === '「' || s === '」' ? s : speakable(s))).join('');
}

export function speakerFor(who: string, text: string): number {
  return text.startsWith('（') && WHISPER[who] ? WHISPER[who] : VOICE_CAST[who].speaker;
}
