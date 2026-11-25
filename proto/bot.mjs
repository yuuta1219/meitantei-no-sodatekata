// 仮版のバランス確認。 node proto/bot.mjs
// 「うまい人」＝その手札で取れる最高点（全部の出し方をためす）、「適当な人」＝出せるカードをでたらめに出す
import fs from 'node:fs';
new Function(fs.readFileSync(new URL('./game.js', import.meta.url), 'utf8'))();
const G = globalThis.Game;

const clone = (s) => ({ ...s, people: s.people.map((p) => ({ ...p })), hand: [...s.hand], log: [] });

function moves(s) {
  const out = [];
  for (const card of s.hand) {
    if (!G.canPlay(s, card)) continue;
    const t = G.CARDS[card.id].target;
    const al = G.alive(s), de = G.dead(s);
    if (t === 0) out.push([card.uid, []]);
    if (t === 1) al.forEach((p) => out.push([card.uid, [p.id]]));
    if (t === 'dead') de.forEach((p) => out.push([card.uid, [p.id]]));
    if (t === 2) for (const a of al) for (const b of al) if (a.id < b.id) out.push([card.uid, [a.id, b.id]]);
  }
  return out;
}
function best(s) {
  let b = G.score(s);
  if (s.playsLeft <= 0) return b;
  for (const [uid, ts] of moves(s)) { const c = clone(s); G.play(c, uid, ts); b = Math.max(b, best(c)); }
  return b;
}
function randomPlay(s, rng) {
  while (s.playsLeft > 0) { const m = moves(s); if (!m.length) break; const [uid, ts] = m[Math.floor(rng() * m.length)]; G.play(s, uid, ts); }
  return G.score(s);
}

const N = 300;
for (let w = 0; w < G.WEEKS.length; w++) {
  let canWin = 0, randWin = 0, sum = 0;
  for (let k = 0; k < N; k++) {
    const run = G.newRun(k + 1);
    run.week = w;
    // その週までにごほうびを w 枚もらっている想定
    for (let i = 0; i < w; i++) run.deck.push(G.REWARDS[Math.floor(run.rng() * G.REWARDS.length)]);
    const s = G.startWeek(run);
    const b = best(clone(s));
    sum += b;
    if (b >= s.quota) canWin++;
    if (randomPlay(clone(s), run.rng) >= s.quota) randWin++;
  }
  console.log(`第${w + 1}週 ノルマ${G.WEEKS[w].quota}: うまい人なら届く ${Math.round((canWin / N) * 100)}% / 適当だと届く ${Math.round((randWin / N) * 100)}% / 最高点の平均 ${Math.round(sum / N)}`);
}
