/**
 * キャラ紹介ページ（/cast/）の「やりとりの見本」。場面をまるごと聞いて、声どうしの相性を確かめる。
 * - 声: cast.ts に eleven がある人は ElevenLabs（先頭の声）、ほかは VOICEVOX のいまの配役
 * - acting: ElevenLabs に送る文（タグつき。サイトのテキスト読み上げに貼るのと同じ形）。画面の文は text のまま
 * - 音声は scripts/cast-voice.mts が作る（セリフごとに1ファイル。変えたセリフだけ作り直す）
 */
import { VOICE_CAST } from '../../harness.config.mts';
import { CAST, sampleFile } from './cast.ts';

/** el: この行だけ、決まった ElevenLabs の声で読む（前の声で作った音を残すとき） */
export type SceneLine = { who: string; text: string; acting?: string; el?: { voiceId: string; name: string } };

/** 氷室の前の声（12/6 まで）。予告の最後のセリフは、この声で作ってある */
const KONOHA = { voiceId: 'T7yYq3WpB94yAuOXraRi', name: 'ElevenLabs: Konoha（氷室の前の声）' };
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
      { who: 'やにかわ', text: 'ぼくね、ミナトくんの動画、ぜんぶ見てるんだよ。悪口言うために' },
      { who: '氷室', text: '熱心ですね', acting: '[weary exhale] [dismissive, under her breath] 「熱心ですね」' },
      { who: 'やにかわ', text: '悪口って、ちゃんと見ないと言えないからね' },
      { who: 'やにかわ', text: '……雨、来るね' },
    ],
  },
  {
    id: 'final-line',
    title: '予告の最後のセリフくらべ（案1〜4）',
    note: '行をクリックすると1つずつ聞ける。演技の指示は4つとも同じ（絶望したささやき → うつろな決意）。声は、氷室の前の声（Konoha）',
    lines: [
      { who: '氷室', text: '私が……殺したのに。……あの人じゃ、一生たどりつけない。私が、本物の名探偵を育てなきゃ', acting: '[whispers, despairing, voice trembling] 「私が……殺したのに。……あの人じゃ、一生たどりつけない。[hollow, exhausted, quiet grim resolve] 私が、本物の名探偵を育てなきゃ」', el: KONOHA },
      { who: '氷室', text: '私が……殺したのに。このままじゃ、だれも私にたどりつかない……。私が、本物の名探偵を育てなきゃ', acting: '[whispers, despairing, voice trembling] 「私が……殺したのに。このままじゃ、だれも私にたどりつかない……。[hollow, exhausted, quiet grim resolve] 私が、本物の名探偵を育てなきゃ」', el: KONOHA },
      { who: '氷室', text: '私が……殺したのに。……このままじゃ、迷宮入りだ。私が、本物の名探偵を育てなきゃ', acting: '[whispers, despairing, voice trembling] 「私が……殺したのに。……このままじゃ、迷宮入りだ。[hollow, exhausted, quiet grim resolve] 私が、本物の名探偵を育てなきゃ」', el: KONOHA },
      { who: '氷室', text: '私が……殺したのに。どうして、だれも気づかないの……。私が、本物の名探偵を育てなきゃ', acting: '[whispers, despairing, voice trembling] 「私が……殺したのに。どうして、だれも気づかないの……。[hollow, exhausted, quiet grim resolve] 私が、本物の名探偵を育てなきゃ」', el: KONOHA },
    ],
  },
  {
    id: 'last-line',
    title: '1章の最後のセリフ（いまの氷室の声: Honoka）',
    note: '予告の案1と同じ文・同じ演技の指示を、いまの声で作ったもの。ゲームの1章の最後で、この音が流れる',
    lines: [
      { who: '氷室', text: '私が……殺したのに。……あの人じゃ、一生たどりつけない。私が、本物の名探偵を育てなきゃ', acting: '[whispers, despairing, voice trembling] 「私が……殺したのに。……あの人じゃ、一生たどりつけない。[hollow, exhausted, quiet grim resolve] 私が、本物の名探偵を育てなきゃ」' },
    ],
  },
];

/** その人のやりとり用の声。ElevenLabs なら { el: 声のID }、VOICEVOX なら { vv: speaker, speed } */
export function sceneVoice(l: SceneLine): { el: string; name: string } | { vv: number; speed: number } {
  const e = l.el ?? CAST.find((c) => c.name === l.who)?.eleven?.[0];
  if (e) return { el: e.voiceId, name: e.name };
  const v = VOICE_CAST[l.who];
  return { vv: v.speaker, speed: v.speed ?? 1 };
}

/** やりとりのセリフ1本のファイル名（public/cast/voice/ の中）。声か、送る文を変えると名前が変わる */
export function sceneFile(l: SceneLine): string {
  const v = sceneVoice(l);
  return 'el' in v ? sampleFile('sc', `el-${v.el}`, l.acting ?? `「${l.text}」`) : sampleFile('sc', `vv-${v.vv}-${v.speed}`, l.text);
}
