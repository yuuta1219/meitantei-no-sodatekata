/**
 * 討論の試作（src/debate/）で鳴る可能性のあるセリフを、全部たどって story/debate.txt に書き出す（声を作るため）。
 *   npx vite-node scripts/debate-lines.ts
 * そのあと scripts/voice.mts で声を作る（harness.config.mts の CONFIG.voice.extraScripts に story/debate.txt を入れてある。紹介画像やシーン一覧には入らない）。
 * 地の文・記録・「くずれた」は声なし。カットインのひとことと、氷室の心の声（チャットの窓の文も）には声をつける。
 */
import { writeFileSync } from 'node:fs';
import { LOSE_TIME, WIN_BASE, WIN_LED, WIN_OWN, type Line } from '../src/debate/data';
import { DECOY_REPLY } from '../src/debate/decoys';
import { DEBATES, DECOY, LOST_OPEN, MAX_MISS, RETRY_TEXT, YANI_WIN, clickRed, current, give, lapEnd, newGame, type DebateId, type GState } from '../src/debate/rounds';

const seen = new Map<string, { who: string; text: string; inner: boolean }>();
const add = (ls: Line[]) => {
  for (const l of ls) {
    if (!l.who || l.kind === 'sys' || l.kind === 'crack' || l.kind === 'record' || l.kind === 'bind' || l.kind === 'unbind') continue;
    // 「…………」だけのセリフは、読む字がないので声なし
    if (/^[…・。、！？!?\s]+$/.test(l.text)) continue;
    seen.set(`${l.who}\u0000${l.text}`, { who: l.who, text: l.text, inner: l.kind === 'inner' });
  }
};
const weakOf = (s: GState) => current(s).loop.find((x) => x.red?.weak)!.red!.id;
const decoyOf = (s: GState) => current(s).loop.find((x) => x.red && !x.red.weak)!.red!.id;

// 決まった文（討論1・2）
for (const d of Object.values(DEBATES)) {
  add(newGame([], d.id).lines);
  for (const r of d.rounds) {
    add(r.intro);
    add(r.loop.map((x) => ({ who: x.who, text: x.text })));
    add(r.lead ?? []);
    add(r.thanks ?? []);
    add(r.given ?? []);
    Object.values(r.wrong ?? {}).forEach(add);
    add(r.insightLines ?? []);
    add(r.forced);
    add(r.after);
  }
  Object.values(d.wrong).forEach(add);
  add(d.lose);
  // 練習の討論（d0）: まちがえたときの返事・全部くずしたあと・1周したときのやにかわの窓
  (d.decoy ?? []).forEach(add);
  add(d.end ?? []);
  if (d.retry) add(d.retry.text.map((text) => ({ who: d.retry!.who, text })));
}
DECOY.forEach(add);
// ハズレの赤い言葉ごとのやりとり（decoys.ts。12/23 本人「ハズレ回答は面白いやり取り」）
Object.values(DECOY_REPLY).forEach(add);
add(YANI_WIN);
add(WIN_BASE);
add(WIN_OWN);
add(WIN_LED);
add(LOSE_TIME);
add(RETRY_TEXT.map((text) => ({ who: '氷室', text, kind: 'inner' as const })));
// 渡せていない論点の始まりの特別な演出（氷室の声で読む）
add(LOST_OPEN);

// 遊んだときに組み立てられる文（推理・カットイン・渡すときのひとこと・まちがい）を、いくつかの道すじでたどる
const run = (plan: ('solve' | 'force' | 'wrongs')[], debate: DebateId = 'd2', out: string[] = []) => {
  let s = newGame([], debate, out as never).s;
  for (const p of plan) {
    if (s.result) break;
    const r = current(s);
    if (p === 'force') for (let i = 0; i < MAX_MISS && !s.result; i++) {
      const st = clickRed(s, decoyOf(s));
      add(st.lines);
      s = st.s;
    }
    else if (p === 'wrongs' && r.mode === 'himuro') {
      let st = clickRed(s, weakOf(s));
      add(st.lines);
      s = st.s;
      for (const c of DEBATES[debate].hand.filter((x) => !r.answers.includes(x))) {
        if (!s.awaiting) break;
        st = give(s, c);
        add(st.lines);
        s = st.s;
      }
    } else {
      let st = clickRed(s, weakOf(s));
      add(st.lines);
      s = st.s;
      if (s.awaiting) {
        st = give(s, r.answers[0]);
        add(st.lines);
        s = st.s;
      }
    }
  }
  let k = 0;
  while (!s.result && k++ < 100) {
    const st = lapEnd(s);
    add(st.lines);
    s = st.s;
  }
};
run(['solve', 'solve', 'solve', 'solve', 'solve']);
run(['force', 'solve', 'solve', 'solve', 'solve']);
run(['wrongs', 'force', 'force', 'solve', 'solve']);
run(['solve', 'force', 'force', 'force', 'solve']);
run(['solve', 'solve', 'solve', 'solve', 'solve'], 'd2', ['kiryu']);
run(['solve', 'solve'], 'd1');
// 練習の討論（やにかわの推理）: カットインのひとこと
run(['solve', 'solve', 'solve'], 'd0');
run(['wrongs', 'wrongs', 'solve'], 'd0');
run(['force', 'force'], 'd1');
run(['wrongs', 'solve'], 'd1');
// 最後の討論「三人の答え」（真エンド）: 正しい道と、まちがえる道（まちがえても、氷室が言ってしまうことはない）
run(['solve', 'solve', 'solve', 'solve', 'solve'], 'd3');
run(['force', 'force', 'force', 'force', 'force'], 'd3');
// 雨宮・月城のエンディングの討論
run(['solve', 'solve'], 'd4');
run(['solve', 'solve', 'solve'], 'd5');

let out = '# 討論「やにかわの説を崩す」\n\n## プロローグ\n';
let n = 0;
let page = 0;
for (const { who, text } of seen.values()) {
  if (n % 6 === 0) out += `--- ページ${++page}\n`;
  out += `${who}「${text}」\n`;
  n++;
}
writeFileSync(new URL('../story/debate.txt', import.meta.url), out);
const by: Record<string, { lines: number; chars: number }> = {};
for (const { who, text } of seen.values()) {
  by[who] ??= { lines: 0, chars: 0 };
  by[who].lines++;
  by[who].chars += text.length;
}
console.log(`story/debate.txt: ${seen.size} 行`);
console.log(JSON.stringify(by));
