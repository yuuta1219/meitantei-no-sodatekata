// 仮版のバランスを、いくつかの方針のボットで確かめる。 node proto/bot.mjs
import fs from 'node:fs';
new Function(fs.readFileSync(new URL('./sim.js', import.meta.url), 'utf8'))();
const S = globalThis.Sim;

const policies = {
  '安全運転（危険1・賞金300）': () => ({ danger: 1, prize: 300, mode: 'normal' }),
  'ほどほど（危険3・賞金300）': () => ({ danger: 3, prize: 300, mode: 'normal' }),
  '鬼（危険5・賞金100・ハプニング）': () => ({ danger: 5, prize: 100, mode: 'happening' }),
  'かしこい（数字を見て変える）': (st) => ({
    danger: st.police > 60 ? 2 : st.rep < 35 ? 2 : 3,
    prize: st.rep < 40 ? 500 : 300,
    mode: st.police < 40 && st.fame < 70 ? 'happening' : 'normal',
    staff: true,
  }),
};

for (const [name, pol] of Object.entries(policies)) {
  const res = { clear: 0, fail: 0, raid: 0, bankrupt: 0 };
  let money = 0, weeks = 0; const finals = [];
  const N = 400;
  for (let k = 0; k < N; k++) {
    const rng = S.rngFrom(k + 1);
    const st = S.newState(k + 1);
    while (!st.over) {
      const p = pol(st);
      if (p.staff) {
        for (const id of ['cleaner', 'mc', 'scout']) {
          if (st.staff[id] < 2 && st.money > S.staffCost(st, id) + 2500) { st.money -= S.staffCost(st, id); st.staff[id]++; }
        }
      }
      const games = S.unlocked(S.GAMES, st.week), venues = S.unlocked(S.VENUES, st.week);
      // いちばん相性のいい組み合わせ（会場費が払える範囲）
      let best = null;
      for (const g of games) for (const v of venues) {
        if (v.cost > st.money * 0.4 && v.id !== 'school') continue;
        const used = st.history.slice(-3).filter((h) => h.plan.game === g.name).length;
        const c = (S.COMBO[`${g.id}-${v.id}`] || 1) * g.thrill * v.viewers * (1 - 0.18 * used);
        if (!best || c > best.c) best = { g, v, c };
      }
      const regs = st.regulars.map((r) => r.id);
      const newcomers = Math.max(0, Math.min(S.applicants(st, p.prize), 8 - regs.length));
      const plan = { game: best.g, venue: best.v, danger: p.danger, prize: p.prize, newcomers, regulars: regs };
      const show = S.startShow(st, plan, rng);
      for (let r = 0; r < S.ROUNDS; r++) S.playRound(show, r === 1 ? p.mode : 'normal', rng);
      S.settle(st, show, rng);
    }
    res[st.over]++;
    money += st.money; finals.push(st.money);
    weeks += st.week - 1;
  }
  console.log(name.padEnd(24), Object.entries(res).map(([k, v]) => `${k}:${Math.round((v / N) * 100)}%`).join(' '),
    `平均資金:${Math.round(money / N)}万`, `平均週:${(weeks / N).toFixed(1)}`, '資金 25/50/75%:', [0.25, 0.5, 0.75].map((q) => finals.sort((a, b) => a - b)[Math.floor(N * q)]).join('/'));
}
