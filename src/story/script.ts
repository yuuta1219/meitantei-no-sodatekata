/**
 * 台本テキスト（story/*.txt）を紙芝居のデータにする。
 * 読み方は scripts/lib/story.mts と同じ。こちらは【効果音】の言葉から鳴らす音を足す。
 */
import { parseScript as parseBase, type ParsedScript, type StoryLine, type StoryPage } from '../../scripts/lib/story.mts';

export type { ParsedScript, StoryLine, StoryPage };
export type Sfx = 'lighter' | 'splash' | 'rumble' | 'clank' | 'impact' | 'chime';

/** 【効果音】の言葉から鳴らす音を決める */
export function sfxFor(text: string): Sfx | undefined {
  if (/カチャ|ピピッ/.test(text)) return 'chime';
  if (/ガチャン|ガコン/.test(text)) return 'clank';
  if (/ガンッ|バキッ|ゴッ|ドン/.test(text)) return 'impact';
  if (/ザザァ|ザバ/.test(text)) return 'splash';
  if (/ブツッ/.test(text)) return 'rumble';
  return undefined;
}

export function parseScript(text: string): ParsedScript {
  return parseBase(text);
}

/** コメント行（コメント「a」「b」「c」）を1つずつに分ける */
export function splitComments(text: string): string[] {
  return text.split('」「').map((s) => s.trim()).filter(Boolean);
}
