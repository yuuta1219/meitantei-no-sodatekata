/**
 * 練習の討論「やにかわの推理」の文と、元の文（1章 ページ44〜60）を、見くらべられる2つのファイルに書き出す（12/22 本人「ファイルが2個あって見比べられる感じ」）。
 * 12/22 本人が文を直して、本編に入れた（ゲームの1章は、ページ44〜60 のかわりに、この討論）。
 *   npx vite-node scripts/yanikawa-compare.ts
 * 書き出す先:
 *   story/yanikawa-practice/practice.txt … 今回の文（src/debate/debate0.ts から。流れる順）
 *   story/yanikawa-practice/original.txt … 元の文（story/ep1.txt の1章 ページ44〜60。そのまま）
 * 両方に、同じ見出し（■ 論点1 …）を入れてあるので、エディタで左右に並べると、同じところどうしが見くらべられる。
 * 練習の討論の文を直したら、これを動かしなおす。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DEBATES } from '../src/debate/rounds';
import { CARDS, type Line } from '../src/debate/data';

const OUT = 'story/yanikawa-practice';
const d = DEBATES.d0;

/** 論点ごとの、元の1章のページ（はじめ〜おわり） */
const SECTIONS: { title: string; pages: [number, number] }[] = [
  { title: `■ 論点1「${d.rounds[0].title}」`, pages: [44, 50] },
  { title: `■ 論点2「${d.rounds[1].title}」`, pages: [51, 56] },
  { title: `■ 論点3「${d.rounds[2].title}」`, pages: [57, 59] },
  { title: '■ おわり', pages: [60, 60] },
];

const fmt = (l: Line): string => {
  const c = l.comments?.length ? `　　（コメント：${l.comments.join('／')}）` : '';
  if (l.kind === 'sys') return `【中央】${l.text.replace(/^（|）$/g, '')}${c}`;
  if (l.kind === 'record') return `【記録】${l.text}${l.stamp ? `（${l.stamp}）` : ''}${c}`;
  if (l.kind === 'crack') return `【くずれた】${l.text}${c}`;
  if (l.kind === 'good') return `${l.who}「${l.text}」　　［気づいた！］${c}`;
  if (l.kind === 'inner') return `${l.who}（心の声）「${l.text}」${c}`;
  return `${l.who}「${l.text}」${c}`;
};

// ---------------------------------------------------------------- 今回の文
const out: string[] = [
  '# 練習の討論「やにかわの推理」（今回の文）',
  '# となりの original.txt（元の1章 ページ44〜60）と、同じ見出しどうしを見くらべる。',
  '# 書き方: 名前「セリフ」／【中央】画面の文／【記録】証拠の絵／【くずれた】話がくずれる演出。（コメント：…）は、そのセリフのときに流れるコメント',
  '# 流れるセリフは、正解を押すまで、くり返し流れる。［赤い言葉］が押せる言葉',
  '',
];
d.rounds.forEach((r, i) => {
  out.push(SECTIONS[i].title, `（元の1章 ページ${SECTIONS[i].pages[0]}〜${SECTIONS[i].pages[1]}）`, '');
  out.push('【はじまり】', ...r.intro.map(fmt), '');
  out.push('【流れるセリフ】（くり返し流れる）');
  for (const s of r.loop) {
    const red = s.red ? `　　［赤い言葉：${s.red.phrase}${s.red.weak ? '　← 正解' : '　（本当のことなので、まちがい）'}］` : '';
    out.push(`${s.who}「${s.text}」${red}${s.comments?.length ? `　　（コメント：${s.comments.join('／')}）` : ''}`);
  }
  if (r.mode === 'himuro') {
    const hand = d.hand.map((id) => CARDS[id].title).join('／');
    out.push('', '【正解を押すと】', '（赤い糸が飛んできて、セリフに巻きつく。カメラはやにかわへ）', ...(r.lead ?? []).map(fmt), `（手持ちから、1つ選んで渡す: ${hand}。前の論点で使ったものは、もう無い）`);
    out.push('', `【正しいもの（${r.answers.map((a) => CARDS[a].title).join('・')}）を渡すと】`, `氷室「${r.giveLine}」`, ...(r.given ?? []).map(fmt));
    out.push(`（糸がほどける → やにかわのカットイン「${r.cutin}」）`, ...(r.insightLines ?? []).map(fmt), '');
    out.push('【まちがったものを渡すと】');
    for (const [id, ls] of Object.entries(r.wrong ?? {})) out.push(`・${CARDS[id].title}`, ...ls.map((l) => `  ${fmt(l)}`));
    out.push('');
  } else out.push('', '【正解を押すと】', `（赤い糸が巻きついて、ほどける → やにかわのカットイン「${r.cutin}」）`, ...(r.insightLines ?? []).map(fmt), '');
  if (r.after.length) out.push('【くずれたあと】', ...r.after.map(fmt), '');
  out.push('');
});
out.push(SECTIONS[3].title, `（元の1章 ページ${SECTIONS[3].pages[0]}）`, '', ...(d.end ?? []).map(fmt), '', '');
out.push('■ そのほか（元の文にはない、練習の討論だけの文）', '');
out.push('【まちがった赤い言葉を押したとき】（順番に）');
(d.decoy ?? []).forEach((ls, i) => out.push(`${i + 1}.`, ...ls.map(fmt)));
out.push('', '【会話が1周しても気づけなかったとき】（右に、やにかわの窓。押すと、もう一度）');
if (d.retry) out.push(...d.retry.text.map((t) => `${d.retry!.who}「${t}」`));
out.push('', '【はじめる前の説明】', `${d.kicker}「${d.heading}」`, d.goal, '');

// ---------------------------------------------------------------- 元の文
const ep1 = readFileSync('story/ep1.txt', 'utf8').split('\n');
const ch1 = ep1.findIndex((l) => l.startsWith('## チャプター1「1章」'));
const pageAt = (n: number) => ep1.findIndex((l, i) => i > ch1 && l.startsWith(`--- ページ${n}（`));
const orig: string[] = [
  '# 元の文（story/ep1.txt の 1章 ページ44〜60。そのまま）',
  '# となりの practice.txt（今回の練習の討論）と、同じ見出しどうしを見くらべる。',
  '',
  '',
  '',
];
for (const s of SECTIONS) {
  const a = pageAt(s.pages[0]);
  const b = pageAt(s.pages[1] + 1);
  orig.push(s.title, `（1章 ページ${s.pages[0]}${s.pages[1] !== s.pages[0] ? `〜${s.pages[1]}` : ''}）`, '', ...ep1.slice(a, b).filter((l, i, all) => !(l === '' && all[i - 1] === '')), '');
}

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/practice.txt`, out.join('\n'));
writeFileSync(`${OUT}/original.txt`, orig.join('\n'));
console.log(`${OUT}/practice.txt（${out.length}行）と ${OUT}/original.txt（${orig.length}行）を書いた`);
