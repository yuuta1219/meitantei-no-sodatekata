/**
 * キャラ紹介ページ（/cast/）の「やりとりの見本」。場面をまるごと聞いて、声どうしの相性を確かめる。
 * - 声: cast.ts に eleven がある人は ElevenLabs（先頭の声）、ほかは VOICEVOX のいまの配役
 * - acting: ElevenLabs に送る文（タグつき。サイトのテキスト読み上げに貼るのと同じ形）。画面の文は text のまま
 * - 音声は scripts/cast-voice.mts が作る（セリフごとに1ファイル。変えたセリフだけ作り直す）
 */
import { VOICE_CAST } from '../../harness.config.mts';
import { CAST, sampleFile } from './cast.ts';

export type SceneLine = { who: string; text: string; acting?: string };
export type Scene = { id: string; title: string; note: string; lines: SceneLine[] };

export const SCENES: Scene[] = [
  {
    id: 'terrace',
    title: 'テラスのやりとり（プロローグ）',
    note: '氷室は ElevenLabs、やにかわは VOICEVOX。声の差が気になるかを聞く',
    lines: [
      { who: 'やにかわ', text: 'スタッフ、ひとりなんだね。大変だね' },
      { who: '氷室', text: '慣れていますから', acting: '[calm] 「慣れていますから」' },
      { who: 'やにかわ', text: 'ミナトくんって、カメラ止まると、どんな人？' },
      { who: '氷室', text: '……カメラが回っていても、止まっていても、ミナトさんはミナトさんですよ', acting: '[guarded] 「……カメラが回っていても、止まっていても、[flatly] ミナトさんはミナトさんですよ」' },
      { who: 'やにかわ', text: 'ふーーん' },
      { who: 'やにかわ', text: 'ぼくね、ミナトくんの動画、ぜんぶ見てるんだよ。悪口言うために' },
      { who: '氷室', text: '熱心ですね', acting: '[weary exhale] [dismissive, under her breath] 「熱心ですね」' },
      { who: 'やにかわ', text: '悪口って、ちゃんと見ないと言えないからね' },
      { who: 'やにかわ', text: '……雨、来るね' },
    ],
  },
];

/** その人のやりとり用の声。ElevenLabs なら { el: 声のID }、VOICEVOX なら { vv: speaker, speed } */
export function sceneVoice(who: string): { el: string; name: string } | { vv: number; speed: number } {
  const e = CAST.find((c) => c.name === who)?.eleven?.[0];
  if (e) return { el: e.voiceId, name: e.name };
  const v = VOICE_CAST[who];
  return { vv: v.speaker, speed: v.speed ?? 1 };
}

/** やりとりのセリフ1本のファイル名（public/cast/voice/ の中）。声か、送る文を変えると名前が変わる */
export function sceneFile(l: SceneLine): string {
  const v = sceneVoice(l.who);
  return 'el' in v ? sampleFile('sc', `el-${v.el}`, l.acting ?? `「${l.text}」`) : sampleFile('sc', `vv-${v.vv}-${v.speed}`, l.text);
}
