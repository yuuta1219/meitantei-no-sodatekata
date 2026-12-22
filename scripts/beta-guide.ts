/**
 * β版のテストの人に配る「攻略メモ」（正解の一覧）を、ゲームの決まりから書き出す（12/21 本人「正解の回答とかがまとまってるページ」）。
 *   npx vite-node scripts/beta-guide.ts
 * 書き出す先: public/beta/index.html（本番では https://meitantei-no-sodatekata.vercel.app/beta/ 。LP・ゲームからはリンクしない。検索にも出さない）
 * 探索の当たり（src/game/explore.ts・story/explore.txt）、討論の正解（src/debate/rounds.ts）をそのまま読むので、ゲームを直したら、これを動かしなおす。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { CARDS, NAME, type Det } from '../src/debate/data';
import { COST, DEBATES, MAX_MISS } from '../src/debate/rounds';

/** 探偵の手がかりを使う討論（討論1・2）。練習の討論と、エンディングの討論（真エンド・雨宮・月城）は数えない */
const MAIN_DEBATES = [DEBATES.d1, DEBATES.d2];
import { ENDING_NEEDS, EXPLORE_TIME, ITEM_NAME, MOVES, SPOTS, spotsOf, type ExploreId, type Spot } from '../src/game/explore';
import { exploreScene } from '../src/story';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const itemName = (id: string) => CARDS[id]?.title ?? ITEM_NAME[id] ?? id;
const DETS: Det[] = ['kiryu', 'kamishiro', 'tsukishiro'];
const FLOOR: Record<string, string> = { f2: '2階', f1: '1階', b1: '地下' };
const XNAME: Record<ExploreId, string> = { x1: '探索1', x2: '探索2' };

/** その場所の3択と、当たりの文 */
const choicesOf = (sp: Spot): string[] => exploreScene(`${XNAME[sp.x]} ${sp.place}`).at(-1)?.choices ?? [];
const spotOfItem = (id: string) => SPOTS.find((s) => s.item === id);

/** 手がかりの使いみち */
function usesOf(id: string): string[] {
  const out: string[] = [];
  for (const d of MAIN_DEBATES)
    d.rounds.forEach((r, i) => {
      if (r.answers.includes(id)) out.push(`${d.id === 'd1' ? '討論1' : '討論2'}の論点${i + 1}（${NAME[r.by]}が気づく）`);
    });
  for (const det of DETS) if (ENDING_NEEDS[det].includes(id)) out.push(`エンディングで${NAME[det]}が使う（${NAME[det]}が真の探偵になるのに必要）`);
  return out;
}

// ---------------------------------------------------------------- 探索
function exploreSection(x: ExploreId): string {
  const spots = spotsOf(x);
  const rows = spots
    .map((sp) => {
      const cs = choicesOf(sp);
      const who = sp.with ? `${NAME[sp.with]}がついてくる` : '氷室ひとり';
      const answer =
        sp.with === null
          ? '<p class="ans">選択肢なし。行けば、氷室の手もとに入る</p>'
          : `<ol class="choices">${cs.map((c, i) => `<li class="${i === sp.ok ? 'ok' : ''}">${i === sp.ok ? '<b>○</b>' : '<span>×</span>'}${esc(c)}</li>`).join('')}</ol>`;
      const uses = usesOf(sp.item);
      return `<div class="card">
  <div class="card-head"><span class="place">${esc(sp.place)}</span><span class="tag">${FLOOR[sp.floor]}</span><span class="tag">${who}</span></div>
  ${answer}
  <p class="get">手に入る: <b>${esc(itemName(sp.item))}</b>${sp.with ? `（${NAME[sp.with]}が持つ）` : ''}</p>
  ${uses.length ? `<p class="use">使いみち: ${uses.map(esc).join('／')}</p>` : ''}
</div>`;
    })
    .join('\n');
  const spare = MOVES[x] - spots.length;
  return `<p class="lead">${EXPLORE_TIME[x]}〜。動ける回数は <b>${MOVES[x]}回</b>、行く場所は <b>${spots.length}か所</b>（はずれても、あと ${spare}回は行きなおせる）。○が当たりのヒント。</p>
<div class="cards">${rows}</div>`;
}

// ---------------------------------------------------------------- 討論
function debateSection(id: 'd0' | 'd1' | 'd2'): string {
  const d = DEBATES[id];
  const rows = d.rounds
    .map((r, i) => {
      const reds = r.loop.filter((x) => x.red);
      const weak = reds.find((x) => x.red!.weak)!;
      const how =
        r.mode === 'himuro'
          ? `<p class="ans">① 赤い言葉「<b class="red">${esc(weak.red!.phrase)}</b>」を押す<br>② 氷室の手持ちから「<b>${esc(itemName(r.answers[0]))}</b>」を${NAME[r.by]}に渡す</p>`
          : r.mode === 'self'
            ? `<p class="ans">赤い言葉「<b class="red">${esc(weak.red!.phrase)}</b>」を押す → ${NAME[r.by]}が自分で気づく</p>`
            : `<p class="ans">赤い言葉「<b class="red">${esc(weak.red!.phrase)}</b>」を押す → ${NAME[r.by]}が自分で気づく</p>
<p class="need">${NAME[r.by]}が「<b>${esc(itemName(r.answers[0]))}</b>」を持っていること${spotOfItem(r.answers[0]) ? `（${XNAME[spotOfItem(r.answers[0])!.x]}の「${esc(spotOfItem(r.answers[0])!.place)}」で手に入る）` : ''}。持っていないと、赤い言葉が出ず、1周したところで氷室が言ってしまう</p>`;
      const decoys = reds.filter((x) => !x.red!.weak).map((x) => `「${esc(x.red!.phrase)}」`);
      return `<div class="card">
  <div class="card-head"><span class="num">論点${i + 1}</span><span class="place">${id === 'd0' ? '' : 'やにかわ'}「${esc(r.title)}」</span><span class="tag">${NAME[r.by]}が気づく</span></div>
  ${how}
  ${decoys.length ? `<p class="use">ほかの赤い言葉（${decoys.join('')}）は、まちがい</p>` : ''}
</div>`;
    })
    .join('\n');
  return `<p class="lead">${esc(d.goal)}</p>
<div class="cards">${rows}</div>`;
}

// ---------------------------------------------------------------- 真の探偵
function detSection(): string {
  return DETS.map((det) => {
    const items: string[] = [];
    for (const d of MAIN_DEBATES)
      d.rounds.forEach((r, i) => {
        if (r.by !== det) return;
        const where = r.mode === 'himuro' ? '氷室が正しいものを渡す' : `「${itemName(r.answers[0])}」を持たせておく`;
        items.push(`${d.id === 'd1' ? '討論1' : '討論2'}の論点${i + 1}を、自分で気づく（${where}）`);
      });
    for (const id of ENDING_NEEDS[det]) {
      const sp = spotOfItem(id)!;
      items.push(`「${itemName(id)}」を持っている（${XNAME[sp.x]}の「${sp.place}」）`);
    }
    return `<div class="card"><div class="card-head"><span class="place">${NAME[det]}</span></div><ul class="checks">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  }).join('\n');
}

// ---------------------------------------------------------------- 最短ルート
function route(): string {
  const x = (id: ExploreId) =>
    spotsOf(id)
      .map((sp) => (sp.with === null ? `${sp.place}（行くだけ）` : `${sp.place}（${NAME[sp.with]}）→「${choicesOf(sp)[sp.ok!]}」`))
      .map((t) => `<li>${esc(t)}</li>`)
      .join('');
  const dbt = (id: 'd0' | 'd1' | 'd2') =>
    DEBATES[id].rounds
      .map((r) => {
        const weak = r.loop.find((s) => s.red?.weak)!.red!.phrase;
        return `<li>「<span class="red">${esc(weak)}</span>」を押す${r.mode === 'himuro' ? ` → 「${esc(itemName(r.answers[0]))}」を渡す` : ''}</li>`;
      })
      .join('');
  return `<ol class="route">
<li><b>プロローグ・1章・2章</b>（読むだけ）</li>
<li><b>練習の討論「${esc(DEBATES.d0.heading)}」</b>（2章のまん中。まちがえても終わらない）<ul>${dbt('d0')}</ul></li>
<li><b>2章のつづき・3章 カフェ</b>（読むだけ）</li>
<li><b>探索1</b><ul>${x('x1')}</ul></li>
<li><b>討論1「${esc(DEBATES.d1.heading)}」</b><ul>${dbt('d1')}</ul></li>
<li><b>3章 ボタン</b> → 最後の選択で「<b>なにもしない</b>」</li>
<li><b>探索2</b>（全部の場所で当たりを選ぶ）<ul>${x('x2')}</ul></li>
<li><b>討論2「${esc(DEBATES.d2.heading)}」</b><ul>${dbt('d2')}</ul></li>
<li><b>だれに、真実をまかせる？</b> → 「<b>3人に、まかせる</b>」で TRUE END（ED の動画が流れる）。ひとりを選ぶと、その人のエンディング</li>
</ol>`;
}

const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="theme-color" content="#0b0a12" />
<title>攻略メモ（β版）｜名探偵の育てかた</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700;900&family=Noto+Serif+JP:wght@600;900&display=swap" rel="stylesheet" />
<style>
:root { --bg: #0b0a12; --panel: rgba(26, 21, 40, 0.92); --line: rgba(255, 255, 255, 0.12); --text: #ece8f2; --muted: #a9a2b8; --red: #e0485f; --gold: #d9b56a; --ok: #e0485f; --ng: #5b8fe0; --serif: 'Noto Serif JP', serif; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font-family: 'Noto Sans JP', sans-serif; line-height: 1.85; overflow-x: hidden; }
body::before { content: ''; position: fixed; inset: 0; background: radial-gradient(1000px 600px at 80% -10%, rgba(192, 57, 79, 0.18), transparent 60%), radial-gradient(900px 600px at 0% 110%, rgba(217, 181, 106, 0.08), transparent 60%); pointer-events: none; z-index: -1; }
.wrap { max-width: 860px; margin: 0 auto; padding: 40px 16px 80px; }
header h1 span { display: inline-block; }
header h1 { font-family: var(--serif); font-weight: 900; font-size: clamp(26px, 6vw, 40px); letter-spacing: 0.06em; margin: 6px 0 4px; }
.kicker { color: var(--gold); letter-spacing: 0.2em; font-size: 13px; font-weight: 700; }
.warn { margin: 18px 0; padding: 12px 16px; border: 1px solid rgba(224, 72, 95, 0.5); background: rgba(139, 30, 45, 0.18); border-radius: 10px; font-size: 14px; }
.play { display: inline-block; margin-top: 6px; padding: 10px 22px; border-radius: 999px; background: linear-gradient(180deg, #c0394f, #8b1e2d); color: #fff; font-weight: 900; text-decoration: none; letter-spacing: 0.1em; }
details { margin: 14px 0; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
summary { cursor: pointer; padding: 14px 18px; font-family: var(--serif); font-weight: 900; font-size: 19px; letter-spacing: 0.04em; list-style: none; display: flex; align-items: center; gap: 10px; }
summary::-webkit-details-marker { display: none; }
summary::before { content: '▸'; color: var(--gold); transition: transform 0.2s; }
details[open] > summary::before { transform: rotate(90deg); }
summary small { font-family: 'Noto Sans JP', sans-serif; font-weight: 400; font-size: 13px; color: var(--muted); margin-left: auto; }
.body { padding: 0 18px 18px; }
h3 { font-family: var(--serif); font-size: 17px; margin: 18px 0 8px; color: var(--gold); }
.lead { color: var(--muted); font-size: 14px; margin: 4px 0 12px; }
.cards { display: grid; gap: 10px; }
.card { border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; background: rgba(255, 255, 255, 0.03); }
.card-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; margin-bottom: 6px; }
.place { font-weight: 900; font-size: 16px; }
.num { color: var(--gold); font-weight: 900; font-size: 13px; letter-spacing: 0.1em; }
.tag { font-size: 12px; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 0 8px; }
.choices { list-style: none; padding: 0; margin: 6px 0; display: grid; gap: 4px; }
.choices li { font-size: 14px; color: var(--muted); display: flex; gap: 8px; }
.choices li b, .choices li span { flex: 0 0 auto; width: 1.2em; text-align: center; }
.choices li span { color: var(--ng); }
.choices li.ok { color: var(--text); font-weight: 700; }
.choices li.ok b { color: var(--ok); }
.ans { margin: 6px 0; font-size: 15px; }
.need, .get, .use { margin: 4px 0; font-size: 13px; color: var(--muted); }
.get b { color: var(--text); }
.red { color: var(--red); font-weight: 900; }
.route { padding-left: 1.3em; margin: 8px 0; }
.route > li { margin: 8px 0; }
.route ul { padding-left: 1.1em; margin: 4px 0; font-size: 14px; color: var(--muted); }
.checks { margin: 4px 0; padding-left: 1.2em; font-size: 14px; }
.rules { padding-left: 1.2em; font-size: 14px; }
.rules li { margin: 4px 0; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--gold); font-weight: 700; white-space: nowrap; }
footer { margin-top: 40px; color: var(--muted); font-size: 12px; text-align: center; }
</style>
</head>
<body>
<div class="wrap">
<header>
  <div class="kicker">β版 テスト用</div>
  <h1><span>名探偵の育てかた</span>　<span>攻略メモ</span></h1>
  <div class="warn"><b>ネタバレ注意。</b>まずは何も見ずに遊んでみてください。詰まったときや、ほかのエンディングを見たいときに、見たいところだけ開いてください。</div>
  <a class="play" href="../play/">ゲームを遊ぶ ▶</a>
</header>

<details>
  <summary>遊び方のきほん<small>ネタバレなし</small></summary>
  <div class="body">
    <ul class="rules">
      <li>PC で遊ぶのがおすすめです（討論は PC 向け）。音が出ます。</li>
      <li>流れ: プロローグ → 1章（まん中に<b>自由行動</b>）→ 2章（<b>ミナトさがし</b>と<b>練習の討論</b>）→ 3章 カフェ → <b>探索1</b> → <b>討論1</b> → 3章 → <b>探索2</b> → <b>討論2</b> → エンディング（真エンド・雨宮・月城の答えは、最後にもう一度<b>討論</b>）</li>
      <li>途中でやめても、タイトルの「つづきから」で章の頭からやりなおせます。好きなところで残すなら、画面の下（紙芝居）か右下の「セーブ」（10個）。1回クリアすると「探索1から」も出ます。</li>
      <li>画面の下・右下のメニュー: ログ（章ごと）・オート・セーブ・ロード・メモ（人物と手がかり）・設定（音量・文字の速さ）。</li>
      <li><b>探索</b>: 地図で場所を選ぶと、探偵がついてきます。最後に、氷室がかけることばを3つから選びます。<b>相手が自分で気づけるヒント</b>が当たり（言いすぎ・関係ない話ははずれ）。当たると、その探偵が手がかりを持ちます。</li>
      <li><b>討論</b>: やにかわのセリフが流れます。<b>まちがっているところ（赤い言葉）</b>を押します。正しい赤い言葉を押すと、手がかりを持っている探偵が自分で気づきます。</li>
      <li>討論は時間制限つき。会話が1周すると ${COST.lap}分、まちがえると ${COST.miss}分、氷室が渡すと ${COST.give}分すすみます。1つの論点でまちがえてよいのは ${MAX_MISS - 1}回まで（${MAX_MISS}回目で、氷室が答えを言ってしまいます）。</li>
      <li>探偵が手がかりを持っていない論点は、赤い言葉が出ません。1周すると、氷室が自分で言ってしまいます（そういう演出です）。</li>
    </ul>
  </div>
</details>

<details>
  <summary>真エンドまでの最短ルート<small>ぜんぶの正解</small></summary>
  <div class="body">${route()}</div>
</details>

<details>
  <summary>練習の討論の正解<small>「${esc(DEBATES.d0.heading)}」2章のまん中</small></summary>
  <div class="body">${debateSection('d0')}</div>
</details>

<details>
  <summary>探索1の当たり<small>3か所</small></summary>
  <div class="body">${exploreSection('x1')}</div>
</details>

<details>
  <summary>討論1の正解<small>「${esc(DEBATES.d1.heading)}」</small></summary>
  <div class="body">${debateSection('d1')}</div>
</details>

<details>
  <summary>3章の選択<small>分かれ道</small></summary>
  <div class="body">
    <p class="ans">「<b>なにもしない</b>」→ 物語がつづく（確定 → ケーキの箱 → 探索2）</p>
    <p class="use">「自供する」→ 狂人END（そこで終わり。タイトルにもどる）</p>
  </div>
</details>

<details>
  <summary>探索2の当たり<small>8か所</small></summary>
  <div class="body">${exploreSection('x2')}</div>
</details>

<details>
  <summary>討論2の正解<small>「${esc(DEBATES.d2.heading)}」</small></summary>
  <div class="body">${debateSection('d2')}</div>
</details>

<details>
  <summary>エンディングの分かれかた<small>7つ</small></summary>
  <div class="body">
    <p class="lead">討論2のあと、<b>真の探偵</b>（自分の目で気づけた探偵）の中から、真実をまかせる人を選びます。<b>3人とも真の探偵にすれば、狂人END・BAD END・なにもしないEND 以外の4つは、最後の選択だけで全部見られます。</b></p>
    <table>
      <tr><th>真の探偵</th><th>エンディング</th></tr>
      <tr><td>3人</td><td>「だれに、真実をまかせる？」で<b>「3人に、まかせる」→ TRUE END「三人の答え」</b>（途中で ED の動画が流れます）。ひとりを選ぶと、その人のエンディング</td></tr>
      <tr><td>1〜2人</td><td>「だれに、真実をまかせる？」で選んだ人のエンディング（<b>霧生の答え</b>／<b>雨宮の答え</b>／<b>月城の答え</b>）。真の探偵になれなかった人は、選べません</td></tr>
      <tr><td>0人・討論で時間切れ</td><td><b>BAD END「船」</b></td></tr>
      <tr><td>3章で「自供する」</td><td><b>狂人END</b></td></tr>
      <tr><td>TRUE END を見たあと</td><td>プロローグで盾を取ったところに「なにもしない」がふえる → 確認4回とも「なにもしない」→ <b>なにもしないEND</b>（完全なネタバレ。見るとエンディングと CG が全部開放されます）</td></tr>
    </table>
    <h3>真の探偵になる条件</h3>
    <p class="lead">次の全部を満たした探偵が「真の探偵」です。どれか1つでも、氷室が言ってしまったり（まちがい${MAX_MISS}回・手がかりを持っていない）、手がかりを持っていなかったりすると、なれません。</p>
    <div class="cards">${detSection()}</div>
  </div>
</details>

<footer>β版のための非公開ページです（ゲームからはリンクしていません）。内容はゲームの決まりから自動で作っています。</footer>
</div>
</body>
</html>
`;

mkdirSync('public/beta', { recursive: true });
writeFileSync('public/beta/index.html', html);
console.log('public/beta/index.html を書いた', `${(html.length / 1024).toFixed(1)}KB`);
