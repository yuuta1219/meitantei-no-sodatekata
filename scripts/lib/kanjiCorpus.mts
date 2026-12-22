/**
 * 遊ぶ人が読む文を、全部あつめる（src/story/kanji.ts の表を見なおすため。scripts/kanji-check.ts と tests/kanji.test.ts が使う）。
 *   - 台本: story/*.txt のセリフ・地の文・【中央】・【選択】（ページの見出しなどは入れない）
 *   - プログラム: src/ の .ts / .tsx の中の文字列（コメントは入れない）。立ち絵の差分の表（文がしるし）と、試作（cast・live）は入れない
 * JSX の中にじかに書いた文（<b>…</b>）は入らない（そこは、ソースの文をじかに漢字にしてある）
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export interface CorpusItem {
  /** どのファイルか（例: story/ep1.txt、src/debate/data.ts） */
  src: string;
  text: string;
}

const ROOT = new URL('../../', import.meta.url).pathname;
/** 画面に出る台本 */
export const STORY_FILES = ['opening', 'ep1', 'court-fix', 'explore', 'endings', 'nothing', 'night'];
const SKIP = /\/(cast|live)\/|storyFaces\.ts$|debate\/faces\.ts$|story\/kanji\.ts$/;

/** 台本の1行から、画面に出る文だけを取り出す（scripts/lib/story.mts の読み方と同じ） */
function storyText(line: string): string | null {
  const t = line.trim();
  // 【音】【登場】【退場】は、文としては出さない
  if (!t || t.startsWith('#') || t.startsWith('---') || /^【(音|登場|退場)】/.test(t)) return null;
  if (t.startsWith('【中央】')) return t.slice(4).trim();
  if (t.startsWith('【効果音】')) return t.slice(5).trim();
  if (t.startsWith('【選択】')) return t.slice(4).trim();
  const o = t.indexOf('「');
  const c = t.lastIndexOf('」');
  return o > 0 && c > o ? t.slice(o + 1, c) : t;
}

/** ソースの中の文字列（'…' "…" `…`）。コメントは飛ばす。`${…}` の中も読む */
export function stringsOf(code: string): string[] {
  const out: string[] = [];
  const stack: ('b' | 't')[] = [];
  let i = 0;
  const readTemplate = () => {
    // i は ` の次、または } の次（テンプレートの続き）
    let s = '';
    while (i < code.length) {
      const c = code[i];
      if (c === '\\') {
        s += code[i + 1] ?? '';
        i += 2;
      } else if (c === '`') {
        i++;
        break;
      } else if (c === '$' && code[i + 1] === '{') {
        i += 2;
        stack.push('t');
        out.push(s);
        return;
      } else s += code[i++];
    }
    out.push(s);
  };
  while (i < code.length) {
    const c = code[i];
    const d = code[i + 1];
    if (c === '/' && d === '/') {
      const e = code.indexOf('\n', i);
      i = e < 0 ? code.length : e;
    } else if (c === '/' && d === '*') {
      const e = code.indexOf('*/', i + 2);
      i = e < 0 ? code.length : e + 2;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      let s = '';
      while (j < code.length && code[j] !== c && code[j] !== '\n') {
        if (code[j] === '\\') {
          s += code[j + 1] === 'n' ? '\n' : code[j + 1];
          j += 2;
        } else s += code[j++];
      }
      out.push(s);
      i = j + 1;
    } else if (c === '`') {
      i++;
      readTemplate();
    } else if (c === '{') {
      stack.push('b');
      i++;
    } else if (c === '}') {
      i++;
      if (stack.pop() === 't') readTemplate();
    } else i++;
  }
  return out;
}

const JP = /[぀-ヿ一-鿿]/;
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

export function kanjiCorpus(): CorpusItem[] {
  const out: CorpusItem[] = [];
  for (const f of STORY_FILES) {
    for (const line of readFileSync(join(ROOT, `story/${f}.txt`), 'utf8').split(/\r?\n/)) {
      const t = storyText(line);
      if (t && JP.test(t)) out.push({ src: `story/${f}.txt`, text: t });
    }
  }
  for (const file of walk(join(ROOT, 'src')).filter((f) => /\.tsx?$/.test(f) && !SKIP.test(f))) {
    for (const s of stringsOf(readFileSync(file, 'utf8'))) if (JP.test(s)) out.push({ src: relative(ROOT, file), text: s });
  }
  return out;
}
