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

/** ページに入ったときに鳴らす音（色と演出から決める） */
export function pageSfx(p: StoryPage): string[] {
  const out: string[] = [];
  if (p.tone === 'alarm') out.push('alarm');
  if (p.fx === 'shake') out.push('impact');
  return out;
}

export function parseScript(text: string): ParsedScript {
  return parseBase(text);
}

/** 立ち絵（背景を切りぬいた絵）。public/sprite/<id>.webp */
export const SPRITE_ID: Record<string, string> = { 氷室: 'himuro', やにかわ: 'yanikawa', ミナト: 'minato', 黒田: 'kuroda', 月城: 'tsukishiro', 雨宮: 'kamishiro', 霧生: 'kiryu' };
/** 配信の画面の中にいる人。「配信:」のあるページでは、この人の行で配信の絵に切りかえる */
export const ON_STREAM = 'ミナト';

/**
 * あるページのある行で、画面に出す絵（紙芝居と確認ページ /check/ が、同じ決め方をするための部品）。
 * 一枚絵があれば、それを画面いっぱいに出す。無ければ、背景の上に、話している人の立ち絵を重ねる。
 * broken は、読みこめなかった絵の名前（立ち絵は「sprite/<id>」）。
 */
export function stageAt(page: StoryPage, lineIdx: number, broken: Record<string, boolean> = {}): { img?: string; bg?: string; spriteId?: string } {
  const line = page.lines[lineIdx];
  const img = page.img && !broken[page.img] ? page.img : undefined;
  // いま画面にいる人: いちばん最近しゃべった人。まだだれもしゃべっていなければ、次にしゃべる人
  const isPerson = (l: StoryLine) => !!l.who && !!SPRITE_ID[l.who];
  const speaker = ([...page.lines.slice(0, lineIdx + 1)].reverse().find(isPerson) ?? page.lines.slice(lineIdx + 1).find(isPerson))?.who;
  // 配信を見ている場面で、画面の中の人がしゃべる行は、配信の絵に切りかえる（立ち絵は出さない）
  const onStream = !img && !!page.stream && speaker === ON_STREAM;
  const bgName = onStream ? page.stream : page.bg;
  const bg = !img && bgName && !broken[bgName] ? bgName : undefined;
  // 【中央】の行（時刻など）のあいだは、立ち絵を出さない
  const sid = !img && !onStream && page.bg && speaker && line.who !== undefined ? SPRITE_ID[speaker] : undefined;
  return { img, bg, spriteId: sid && !broken[`sprite/${sid}`] ? sid : undefined };
}

/** コメント行（コメント「a」「b」「c」）を1つずつに分ける */
export function splitComments(text: string): string[] {
  return text.split('」「').map((s) => s.trim()).filter(Boolean);
}
