/**
 * このゲーム用の設定。新しいゲームを始めたら、まずここを書き換える。
 * scripts/*.mts がここを読む。
 */
import { robotKana } from './scripts/lib/story.mts';

export const CONFIG = {
  /** ゲームの名前（OGP・シェア文・一覧ページの見出しに使う） */
  title: 'MY GAME',
  /** 本番の URL（OGP の画像は絶対 URL でないと SNS で出ない） */
  siteUrl: 'https://example.vercel.app',
  /** シェアのハッシュタグ（# なし） */
  hashtag: 'MYGAME',

  /** 台本ファイル（上から順に第1話, 第2話…） */
  scripts: ['story/ep1.txt'],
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
  ナレーション: { speaker: 29, name: 'No.7', speed: 1.1 },
  主人公: { speaker: 3, name: 'ずんだもん', speed: 1.1 },
};

/** 心の声（「（……）」で始まるセリフ）だけ別の声にする人 */
export const WHISPER: Record<string, number> = {
  // 主人公: 117,
};

/**
 * 声に出すときだけ読みを直す（画面の文字はそのまま）。
 * 読みまちがいを見つけたら、ここに1行ずつ足す（理由もコメントで残す）。
 */
const READINGS: [RegExp, string][] = [
  [/唱え/g, 'となえ'], // 「うたえ」と読まれる
  [/十分。/g, 'じゅっぷん。'], // 「じゅうぶん」と読まれる
  [/AI/g, 'エーアイ'],
  [/[《》（）]/g, ''],
  [/[“”「」]/g, ''],
  [/――/g, '、'],
];

export function speakable(text: string): string {
  let t = robotKana(text);
  for (const [re, to] of READINGS) t = t.replace(re, to);
  return t;
}

export function speakerFor(who: string, text: string): number {
  return text.startsWith('（') && WHISPER[who] ? WHISPER[who] : VOICE_CAST[who].speaker;
}
