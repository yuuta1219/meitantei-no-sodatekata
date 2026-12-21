/**
 * 台本テキスト（story/*.txt）を紙芝居のデータにする。
 * 読み方は scripts/lib/story.mts と同じ。こちらは【効果音】の言葉から鳴らす音を足す。
 */
import { SPRITE_FACES } from '../debate/faces';
import { STORY_FACES } from './storyFaces';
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
/** 画面に出す立ち絵1人ぶん。pos = 置く場所（1人ならまん中、2人なら左と右）。speaking = いまの行をしゃべっている人 */
export interface StageSprite {
  id: string;
  pos: 'center' | 'left' | 'right';
  speaking: boolean;
}

export function stageAt(page: StoryPage, lineIdx: number, broken: Record<string, boolean> = {}): { img?: string; bg?: string; spriteId?: string; sprites: StageSprite[] } {
  const line = page.lines[lineIdx];
  const img = page.img && !broken[page.img] ? page.img : undefined;
  // 立ち絵の名前。ページに「立ち絵:氷室=himuro-laugh」とあれば、そのページだけ、その絵にする（表情ちがい）。
  // なければ、そのページで、その人がいちばん最近言ったセリフの差分（storyFaces.ts。絵がある差分だけ）。まだ言っていなければ、ふだんの立ち絵
  const idOf = (who: string): string | undefined => {
    if (page.sprites?.[who]) return page.sprites[who];
    const base = SPRITE_ID[who];
    if (!base) return undefined;
    const said = [...page.lines.slice(0, lineIdx + 1)].reverse().find((l) => l.who === who);
    const face = said ? STORY_FACES[who]?.[said.text] : undefined;
    const id = face && SPRITE_FACES[base]?.includes(face) ? `${base}-${face}` : base;
    return broken[`sprite/${id}`] ? base : id;
  };
  // いま画面にいる人: いちばん最近しゃべった人。まだだれもしゃべっていなければ、次にしゃべる人
  const isPerson = (l: StoryLine) => !!l.who && !!SPRITE_ID[l.who];
  const speaker = ([...page.lines.slice(0, lineIdx + 1)].reverse().find(isPerson) ?? page.lines.slice(lineIdx + 1).find(isPerson))?.who;
  // 配信を見ている場面で、画面の中の人がしゃべる行は、配信の絵に切りかえる（立ち絵は出さない）
  const onStream = !img && !!page.stream && speaker === ON_STREAM;
  const bgName = onStream ? page.stream : page.bg;
  const bg = !img && bgName && !broken[bgName] ? bgName : undefined;
  // 立ち絵は、会話なら2人まで出す（12/6 本人）。ページの頭から順に、しゃべった人を左・右の席に入れていく。
  // 3人目がしゃべったら、さっきしゃべった人を残して、もう1人の席と入れかわる。配信の画面の中の人（ミナト）は、席にすわらない
  const inRoom = (l: StoryLine) => isPerson(l) && !(page.stream && l.who === ON_STREAM);
  const seats: (string | undefined)[] = [undefined, undefined];
  let last = -1;
  const sit = (who: string) => {
    let i = seats.indexOf(who);
    if (i < 0) {
      i = seats[0] === undefined ? 0 : seats[1] === undefined ? 1 : last === 0 ? 1 : 0;
      seats[i] = who;
    }
    last = i;
  };
  for (const l of page.lines.slice(0, lineIdx + 1)) if (inRoom(l)) sit(l.who!);
  if (last < 0) {
    const next = page.lines.slice(lineIdx + 1).find(inRoom);
    if (next) sit(next.who!);
  }
  // 【中央】の行（時刻など）のあいだは、立ち絵を出さない
  const show = !img && !onStream && !!page.bg && line.who !== undefined;
  const two = !!seats[0] && !!seats[1];
  const sprites: StageSprite[] = show
    ? seats.flatMap((who, i) => {
        const id = who ? idOf(who) : undefined;
        return id && !broken[`sprite/${id}`] ? [{ id, pos: two ? (i === 0 ? ('left' as const) : ('right' as const)) : ('center' as const), speaking: line.who === who }] : [];
      })
    : [];
  // spriteId は、いちばん最近しゃべった人（前からある形。確認ページの「足りない絵」などで使う）
  const sid = show && speaker ? idOf(speaker) : undefined;
  return { img, bg, spriteId: sid && !broken[`sprite/${sid}`] ? sid : undefined, sprites };
}

/** そのページで出るかもしれない立ち絵（差分をふくむ）。先に読みこんでおく（切りかえたときに、ちらつかないように） */
export function spriteIdsOf(page: StoryPage): string[] {
  const ids = new Set<string>();
  for (const l of page.lines) {
    const base = l.who ? SPRITE_ID[l.who] : undefined;
    if (!base) continue;
    ids.add(page.sprites?.[l.who!] ?? base);
    const face = STORY_FACES[l.who!]?.[l.text];
    if (face && SPRITE_FACES[base]?.includes(face)) ids.add(`${base}-${face}`);
  }
  return [...ids];
}

/** コメント行（コメント「a」「b」「c」）を1つずつに分ける */
export function splitComments(text: string): string[] {
  return text.split('」「').map((s) => s.trim()).filter(Boolean);
}
