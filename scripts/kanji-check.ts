/**
 * 画面の文を漢字にする表（src/story/kanji.ts）を見なおすためのスクリプト。台本や表を直したら動かして、変わる行を目で見る。
 *   npx vite-node scripts/kanji-check.ts           変わる行を全部（前 → 後）
 *   npx vite-node scripts/kanji-check.ts --rules   表の行ごとに、どこで使われたか（前後の字つき）
 *   npx vite-node scripts/kanji-check.ts --left    置きかえたあとに残っている、ひらがなの言葉（見のがしをさがす）
 *   npx vite-node scripts/kanji-check.ts --dead    どこにも使われていない表の行
 */
import { KANJI_RULES, kanjiWithHits, type KanjiRule } from '../src/story/kanji';
import { kanjiCorpus } from './lib/kanjiCorpus.mts';

const mode = process.argv[2] ?? '--lines';
const seen = new Set<string>();
const items = kanjiCorpus().filter((x) => (seen.has(x.text) ? false : (seen.add(x.text), true)));
const used = new Map<KanjiRule, string[]>();
const one = (s: string) => s.replace(/\n/g, '⏎');

for (const { src, text } of items) {
  const { out, hits } = kanjiWithHits(text);
  if (mode === '--lines' && out !== text) console.log(`${src.replace(/^.*\//, '')}\t${one(text)}\n\t→ ${one(out)}`);
  if (mode === '--rules') {
    let at = 0;
    for (const r of hits) {
      const i = text.indexOf(r[0], at);
      at = i + r[0].length;
      const list = used.get(r) ?? [];
      list.push(one(`${text.slice(Math.max(0, i - 6), i)}【${r[0]}→${r[1]}】${text.slice(i + r[0].length, i + r[0].length + 6)}`));
      used.set(r, list);
    }
  } else for (const r of hits) used.set(r, []);
}

if (mode === '--rules') {
  for (const r of KANJI_RULES) {
    const list = used.get(r) ?? [];
    console.log(`${r[0]} → ${r[1]}  ×${list.length}`);
    for (const x of list) console.log(`    ${x}`);
  }
}
if (mode === '--dead') for (const r of KANJI_RULES) if (!used.has(r)) console.log(`${r[0]} → ${r[1]}`);
if (mode === '--left') {
  // ひらがなの切れ目ごとに数える
  const count = new Map<string, number>();
  for (const { text } of items) for (const m of kanjiWithHits(text).out.matchAll(/[ぁ-ゟ]{2,}/g)) count.set(m[0], (count.get(m[0]) ?? 0) + 1);
  for (const [w, n] of [...count.entries()].sort((a, b) => b[1] - a[1])) console.log(`${n}\t${w}`);
}
