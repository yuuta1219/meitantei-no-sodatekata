/**
 * 台本テキスト（story/*.txt）を紙芝居のデータにする。
 * 読み方は scripts/lib/story.mts と同じ。こちらは【効果音】の言葉から鳴らす音を足す。
 */
import { SPRITE_FACES } from '../debate/faces';
import { STORY_FACES } from './storyFaces';
import { getSettings, volOf } from '../ui/settings';
import { channelAudio } from '../ui/iosAudio';
import { parseScript as parseBase, type ParsedScript, type StoryLine, type StoryPage } from '../../scripts/lib/story.mts';

export type { ParsedScript, StoryLine, StoryPage };
/**
 * 効果音（public/sfx/<名前>.mp3）。音は効果音ラボ（https://soundeffect-lab.info/ 。ゲームに入れてよい・クレジット不要・
 * 音のファイルだけを配る・AI の学習に使うのは禁止）から選んで、切りそろえ・音量をそろえたもの（12/21）。
 * どの音をどこから取ったか・どう切ったかは templates/sfx-sources.md
 */
export type Sfx =
  | 'waves' | 'hit' | 'cut' | 'bang' | 'bang2' | 'door' | 'key' | 'switch' | 'drop' | 'impact' | 'alarm'
  // 12/22 本人「効果音が必要そうな場面は、全部足して」で足した音（台本の【音】の行。SFX_WORDS）
  | 'door-open' | 'creak' | 'iron-open' | 'iron-knock' | 'locked' | 'pound' | 'stairs' | 'sand' | 'engine' | 'boat' | 'thunder' | 'rain'
  | 'heart' | 'heartbeat' | 'vibrate' | 'notify' | 'shutter' | 'page' | 'book-close' | 'book-drop' | 'thud' | 'floor' | 'safe' | 'break'
  | 'sting' | 'tv-on' | 'cuff' | 'slump';
/**
 * 【音】の行（文は出さずに、次の行といっしょに鳴らす）に書く言葉 → 鳴らす音（12/22）。
 * 言葉は、そのまま書く（「。」はあってもなくてもよい）。台本を読む人に、何の音かわかる言葉にしてある。
 * 新しい音を足すときは、ここと Sfx と templates/sfx-sources.md に足す（tests/sfx.test.ts が、全部の【音】に音があるかを見る）
 */
export const SFX_WORDS: Record<string, Sfx> = {
  ドアを開ける: 'door-open',
  ドアがきしむ: 'creak',
  ふたがきしむ: 'creak',
  ドアを閉める: 'door',
  鉄の扉を開ける: 'iron-open',
  鉄の扉をたたく: 'iron-knock',
  開かないドア: 'locked',
  ドアをたたく: 'pound',
  階段をおりる: 'stairs',
  砂の上を歩く: 'sand',
  船のエンジン: 'engine',
  汽笛: 'boat',
  遠くの雷: 'thunder',
  雨の音: 'rain',
  ドキッ: 'heart',
  心臓の音: 'heartbeat',
  スマホがふるえる: 'vibrate',
  スマホの通知: 'notify',
  シャッター: 'shutter',
  ページをめくる: 'page',
  手帳を閉じる: 'book-close',
  手帳が落ちる: 'book-drop',
  遠くで低い音: 'thud',
  床が開く: 'floor',
  金庫を開ける: 'safe',
  ドアのわくが割れる: 'break',
  テロップ: 'sting',
  画面がつく: 'tv-on',
  画面が消える: 'cut',
  倒れる: 'drop',
  すわりこむ: 'slump',
  手錠: 'cuff',
  鍵を開ける: 'key',
};
/** 効果音の音量（声は 1、BGM は 0.2）。うるさい・小さいと言われたら、ここだけ変える。遊ぶ人の設定（src/ui/settings.ts）は、これにかける */
export const SFX_VOLUME = 0.5;

/** 音を出してよいか（設定の「音を止める」・紙芝居のスピーカー。src/ui/settings.ts） */
export function soundIsOn(): boolean {
  try {
    return !getSettings().mute;
  } catch {
    return true;
  }
}

/** 効果音を1つ鳴らす（base = public/ への道のり。ゲームは /play/ にあるので '../'）。音が出せなくても、遊べるようにする */
/** 鳴っている効果音（ED の動画が始まったら止めるため。鳴りおわったら外す） */
const playingSfx = new Set<HTMLAudioElement>();
export function playSfx(name: string, base = '../'): void {
  if (!soundIsOn()) return;
  try {
    // iPhone では、押した瞬間に用意した入れ物を使いまわす（src/ui/iosAudio.ts）。使いまわすので、ended は onended で（つけ足さない）
    const a = channelAudio('sfx', `${base}sfx/${name}.mp3`);
    a.volume = SFX_VOLUME * volOf('sfx');
    playingSfx.add(a);
    a.onended = () => playingSfx.delete(a);
    void a.play().catch(() => playingSfx.delete(a));
  } catch {
    /* 音が鳴らなくても、遊べる */
  }
}
/** 鳴っている効果音を全部止める（真エンドの ED の動画の前。直前のページの船のエンジン音（6秒）が、動画の頭に重ならないように。12/22） */
export function stopAllSfx(): void {
  for (const a of playingSfx) a.pause();
  playingSfx.clear();
}

/** 【効果音】の言葉（ドン。・カチャ。など）と、【音】の言葉（SFX_WORDS）から、鳴らす音を決める */
export function sfxFor(text: string): Sfx | undefined {
  const word = text.trim().replace(/。$/, '');
  if (Object.prototype.hasOwnProperty.call(SFX_WORDS, word)) return SFX_WORDS[word];
  if (/ザザァ|ザバ/.test(text)) return 'waves';
  if (/ブツッ/.test(text)) return 'cut';
  if (/ドン。?ドン/.test(text)) return 'bang2';
  if (/ドン/.test(text)) return 'bang';
  if (/ゴッ|ガンッ|バキッ/.test(text)) return 'hit';
  if (/ガチャン|ガコン/.test(text)) return 'door';
  if (/カチャ/.test(text)) return 'key';
  if (/カチ|ピピッ/.test(text)) return 'switch';
  if (/どさ|ドサ/.test(text)) return 'drop';
  return undefined;
}

/** ページに入ったときに鳴らす音（色と演出から決める）。ゆれるページでも、【効果音】の行があれば、そちらにまかせる（2つ重ならないように） */
export function pageSfx(p: StoryPage): string[] {
  const out: string[] = [];
  if (p.tone === 'alarm') out.push('alarm');
  if (p.fx === 'shake' && !p.lines.some((l) => l.who === '')) out.push('impact');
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
  // いちばん最近しゃべった人（まだだれもしゃべっていなければ、いない）。
  // 前は、だれもしゃべっていないあいだ、次にしゃべる人を先に出していたが、やめた
  // （12/22 本人「階段のシーンでミナトまだおりてきてないのに、ミナトが表示されてる」）
  const isPerson = (l: StoryLine) => !!l.who && !!SPRITE_ID[l.who];
  const speaker = [...page.lines.slice(0, lineIdx + 1)].reverse().find(isPerson)?.who;
  // 配信を見ている場面で、画面の中の人がしゃべる行は、配信の絵に切りかえる（立ち絵は出さない）。
  // ページの頭で、まだだれもしゃべっていないときは、次にしゃべるのが画面の中の人なら、先に配信の絵にする（「画面のはしに、コメントが出た」など）
  const streamSpeaker = speaker ?? page.lines.slice(lineIdx + 1).find(isPerson)?.who;
  const onStream = !img && !!page.stream && streamSpeaker === ON_STREAM;
  const bgName = onStream ? page.stream : page.bg;
  const bg = !img && bgName && !broken[bgName] ? bgName : undefined;
  // 立ち絵は、その場にいる人だけ、2人まで出す（12/6 本人）。ページの頭はだれもいない。
  // ページの頭から順に、しゃべった人と【登場】の人を左・右の席に入れていく。3人目が来たら、さっきしゃべった人を残して、もう1人の席と入れかわる。
  // 【退場】の人は席を立つ（そのあとしゃべっても、【登場】までは画面の外の声）。
  // 声だけの人（ページの「いない:」）と、配信の画面の中の人（ミナト）は、席にすわらない
  const offstage = new Set(page.offstage ?? []);
  const gone = new Set<string>();
  const inRoom = (l: StoryLine) => isPerson(l) && !(page.stream && l.who === ON_STREAM) && !offstage.has(l.who!) && !gone.has(l.who!);
  const seats: (string | undefined)[] = [undefined, undefined];
  /** いちばん最近しゃべった人の席（【登場】だけでは変えない） */
  let last = -1;
  const sit = (who: string, speaks: boolean) => {
    let i = seats.indexOf(who);
    if (i < 0) {
      i = seats[0] === undefined ? 0 : seats[1] === undefined ? 1 : last === 0 ? 1 : 0;
      seats[i] = who;
    }
    if (speaks) last = i;
  };
  for (const l of page.lines.slice(0, lineIdx + 1)) {
    for (const who of l.exit ?? []) {
      gone.add(who);
      const i = seats.indexOf(who);
      if (i >= 0) seats[i] = undefined;
    }
    for (const who of l.enter ?? []) {
      if (!SPRITE_ID[who]) continue;
      gone.delete(who);
      sit(who, false);
    }
    if (inRoom(l)) sit(l.who!, true);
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
  // spriteId は、いちばん最近しゃべった人（その場にいるときだけ。前からある形。テストで使う）
  const sid = show && speaker && seats.includes(speaker) ? idOf(speaker) : undefined;
  return { img, bg, spriteId: sid && !broken[`sprite/${sid}`] ? sid : undefined, sprites };
}

/** そのページで出るかもしれない立ち絵（差分をふくむ）。先に読みこんでおく（切りかえたときに、ちらつかないように） */
export function spriteIdsOf(page: StoryPage): string[] {
  const ids = new Set<string>();
  const add = (who: string) => {
    const base = SPRITE_ID[who];
    if (base && !page.offstage?.includes(who)) ids.add(page.sprites?.[who] ?? base);
  };
  for (const l of page.lines) {
    // 【登場】の人は、しゃべる前から出る
    for (const who of l.enter ?? []) add(who);
    const base = l.who ? SPRITE_ID[l.who] : undefined;
    if (!base || page.offstage?.includes(l.who!)) continue;
    add(l.who!);
    const face = STORY_FACES[l.who!]?.[l.text];
    if (face && SPRITE_FACES[base]?.includes(face)) ids.add(`${base}-${face}`);
  }
  return [...ids];
}

/** コメント行（コメント「a」「b」「c」）を1つずつに分ける */
export function splitComments(text: string): string[] {
  return text.split('」「').map((s) => s.trim()).filter(Boolean);
}
