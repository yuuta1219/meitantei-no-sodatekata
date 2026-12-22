/**
 * 台本テキスト（story/ep1.txt など）を読むための部品。ゲーム本体からも、スクリプトからも使える。
 * import を持たないこと（node --experimental-strip-types でそのまま動かすため）。
 *
 * 台本の書き方（くわしくは templates/story/ep1.template.txt）:
 *
 *   # 第1話「話の名前」
 *   ## プロローグ
 *   ## チャプター1「タイトル」（敵: 敵の名前）
 *   ### 戦闘の前 / ### 勝ったあと（負けイベントは ### 負けたあと）
 *   --- ページ1（絵:ep1/01-pod / 色:alarm / 演出:shake）   ← 絵・色・演出は省略できる
 *   --- ページ2（背景:bg/living / 色:night）              ← 背景だけのページは、話している人の立ち絵を重ねる
 *   --- ページ2（背景:bg/living / 立ち絵:氷室=himuro-laugh） ← このページだけ、その人の立ち絵を別の絵（public/sprite/<名前>.webp）にする。2人以上は「、」で区切る
 *                                                          絵（一枚絵）があるページは、絵を画面いっぱいに出す
 *   --- ページ3（背景:bg/living-night / 配信:bg/stream / 色:live） ← 配信を見ている場面。ミナト（画面の中の人）の行は、配信の絵に切りかわる
 *   --- ページ4（背景:bg/living-night / いない:ミナト,黒田） ← このページでは、その人の声は画面の外から（電話・別の部屋・配信・遠くから・録音）。立ち絵を出さない
 *   名前「セリフ」          ← 行の最後の 」 までがセリフ
 *   名前「（ささやき）」    ← （ ）で始まると心の声
 *   【中央】文字            ← 画面の真ん中に出る（全部が【中央】のページは話タイトルの扱い）
 *   【効果音】カチッ。      ← 名前なしで出る
 *   【音】ガチャン。        ← 文は出さずに、音だけ鳴らす（次の行を出すときに鳴る）
 *   【選択】自供する        ← 選択肢。そのページを最後まで読むと、画面のまん中にボタンでならぶ（地の文としては出さない）
 *   【登場】雨宮            ← 文は出さずに、次の行から、その人の立ち絵を出す（まだしゃべっていなくても）。2人は「、」で区切る
 *   【退場】雨宮            ← 文は出さずに、次の行から、その人の立ち絵をさげる。そのあと、その人がしゃべっても画面の外の声（もどってきたら【登場】）
 *   カギかっこの無い行      ← ナレーション
 *
 * 立ち絵（12/22 本人「ミナトがまだおりてきてないのに、ミナトが出てる」）: その場にいる人だけ出す。
 * ページの頭はだれもいない。しゃべった人と【登場】の人が、そのページのあいだ立つ（2人まで。src/story/script.ts の stageAt）
 */

export interface StoryLine {
  /** 話す人。undefined = 【中央】、'' = 【効果音】 */
  who?: string;
  text: string;
  /** この行を出すときに、いっしょに鳴らす音（【音】の行の言葉。文としては出さない） */
  sfx?: string;
  /** この行から、しゃべる前でも立ち絵を出す人（【登場】の行。文としては出さない） */
  enter?: string[];
  /** この行から、立ち絵をさげる人（【退場】の行。文としては出さない） */
  exit?: string[];
}
export interface StoryPage {
  /** 一枚絵（画面いっぱいに出す。印象的な場面だけ） */
  img?: string;
  /** 背景（この上に、話している人の立ち絵を重ねる） */
  bg?: string;
  /** 配信の画面の絵。画面の中の人（ミナト）がしゃべる行は、背景のかわりにこれを出す */
  stream?: string;
  tone?: string;
  fx?: string;
  /** このページだけ、立ち絵を別の絵にする人（話す人 → 立ち絵の名前）。表情ちがいの絵に使う */
  sprites?: Record<string, string>;
  /** このページで、声だけの人（「いない:」。電話・別の部屋・配信・遠くから）。しゃべっても立ち絵を出さない */
  offstage?: string[];
  title?: boolean;
  /** 選択肢（【選択】の行）。このページを最後まで読んだら、画面のまん中に出す */
  choices?: string[];
  lines: StoryLine[];
}
export interface ParsedChapter {
  no: number;
  title: string;
  enemy: string;
  before: StoryPage[];
  after: StoryPage[];
  /** 負けイベント（「### 負けたあと」がある）。戦闘に負けても話が進む */
  loseEvent?: boolean;
}
export interface ParsedScript {
  title: string;
  subtitle: string;
  prologue: StoryPage[];
  chapters: ParsedChapter[];
}

/** 「雨宮、月城」「雨宮,月城」を名前の配列に */
function namesOf(v: string): string[] {
  return v
    .split(/[、,，]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function parseMeta(meta: string): Omit<StoryPage, 'lines'> {
  const page: Omit<StoryPage, 'lines'> = {};
  // 区切りは「 / 」（前後に空白）。絵の名前の中の / （ep2/01-ruins など）では区切らない
  for (const part of meta.split(/\s+\/\s+/).map((x) => x.trim())) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === '絵' && v && v !== 'なし') page.img = v;
    if (k === '背景' && v && v !== 'なし') page.bg = v;
    if (k === '配信' && v && v !== 'なし') page.stream = v;
    if (k === '色' && v) page.tone = v;
    if (k === '演出' && v) page.fx = v;
    if (k === '立ち絵' && v) {
      const map = Object.fromEntries(v.split(/[、,]/).map((x) => x.split('=').map((y) => y.trim())).filter((a) => a.length === 2 && a[0] && a[1]));
      if (Object.keys(map).length) page.sprites = map;
    }
    if (k === 'いない' && v) {
      const names = namesOf(v);
      if (names.length) page.offstage = names;
    }
  }
  return page;
}

function parseLine(raw: string): StoryLine | null {
  const line = raw.trim();
  if (!line) return null;
  if (line.startsWith('【中央】')) return { text: line.slice(4).trim() };
  if (line.startsWith('【効果音】')) return { who: '', text: line.slice(5).trim() };
  const open = line.indexOf('「');
  const close = line.lastIndexOf('」');
  if (open > 0 && close > open) return { who: line.slice(0, open).trim(), text: line.slice(open + 1, close) };
  return { who: 'ナレーション', text: line };
}

export function parseScript(text: string): ParsedScript {
  const out: ParsedScript = { title: '', subtitle: '', prologue: [], chapters: [] };
  let target: StoryPage[] | null = null;
  let page: StoryPage | null = null;
  let pendingSfx: string | undefined;
  // 【登場】【退場】の名前。次の行につける（ページをまたがない）
  let pendingEnter: string[] = [];
  let pendingExit: string[] = [];
  const finishPage = () => {
    pendingEnter = [];
    pendingExit = [];
    if (page && target && page.lines.length) {
      if (page.lines.every((l) => l.who === undefined) && page.tone === 'black') page.title = true;
      target.push(page);
    }
    page = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^#\s+(.+?)「(.+)」/)) && !line.startsWith('##')) {
      out.title = m[1].trim();
      out.subtitle = m[2].trim();
    } else if (/^##\s+プロローグ/.test(line)) {
      finishPage();
      target = out.prologue;
    } else if ((m = line.match(/^##\s+チャプター(\d+)「(.+)」(?:（敵[:：]\s*(.+?)）)?/))) {
      finishPage();
      out.chapters.push({ no: Number(m[1]), title: m[2].trim(), enemy: (m[3] ?? '').trim(), before: [], after: [] });
      target = out.chapters[out.chapters.length - 1].before;
    } else if (/^###\s+戦闘の前/.test(line)) {
      finishPage();
      target = out.chapters[out.chapters.length - 1]?.before ?? null;
    } else if (/^###\s+勝ったあと/.test(line)) {
      finishPage();
      target = out.chapters[out.chapters.length - 1]?.after ?? null;
    } else if (/^###\s+負けたあと/.test(line)) {
      finishPage();
      const ch = out.chapters[out.chapters.length - 1];
      if (ch) ch.loseEvent = true;
      target = ch?.after ?? null;
    } else if ((m = line.match(/^---\s*ページ\d*\s*(?:[（(](.*)[)）])?/))) {
      finishPage();
      page = { ...parseMeta(m[1] ?? ''), lines: [] };
    } else if (page && line.startsWith('【選択】')) {
      ((page as StoryPage).choices ??= []).push(line.slice(4).trim());
    } else if (page && line.startsWith('【音】')) {
      pendingSfx = line.slice(3).trim();
    } else if (page && line.startsWith('【登場】')) {
      pendingEnter.push(...namesOf(line.slice(4)));
    } else if (page && line.startsWith('【退場】')) {
      pendingExit.push(...namesOf(line.slice(4)));
    } else if (page) {
      const l = parseLine(line);
      if (l) {
        if (pendingSfx) l.sfx = pendingSfx;
        if (pendingEnter.length) l.enter = pendingEnter;
        if (pendingExit.length) l.exit = pendingExit;
        pendingSfx = undefined;
        pendingEnter = [];
        pendingExit = [];
        (page as StoryPage).lines.push(l);
      }
    }
  }
  finishPage();
  return out;
}

/** 台本の全ページ（プロローグ → 各チャプターの前・後） */
export function allPages(sc: ParsedScript): StoryPage[] {
  return [...sc.prologue, ...sc.chapters.flatMap((c) => [...c.before, ...c.after])];
}

/**
 * セリフの音声ファイルの名前。話す人とセリフから決める（FNV-1a の16進）。
 * セリフを書き換えると名前が変わるので、変わったセリフだけ作り直せばよい。
 */
export function voiceKey(who: string, text: string): string {
  let h = 0x811c9dc5;
  const s = `${who}\u0000${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** ロボのセリフ（「止メロ」のように送りがながカタカナ）を読めるように、漢字のあとのカタカナをひらがなにする */
export function robotKana(text: string): string {
  if (!/[一-龥々][ァ-ヶ]/.test(text)) return text;
  return text
    .replace(/([一-龥々])([ァ-ヶー]+)/g, (_, k: string, kana: string) => k + kana.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)))
    .replace(/ハ(?=[、。！？]|$)/g, 'わ');
}
