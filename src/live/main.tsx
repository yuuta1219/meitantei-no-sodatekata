/**
 * 育てるパートの試作（12/7 本人: 「配信を活かしたい」「リアルタイムで時間がすぎていく感じのゲームにしようか」「いったん別でページを切って」）。
 * 開発サーバーの /live/ で開く（本番には出ない）。いまのリビングの画面（src/ui/Hub.tsx）には、さわっていない。
 *
 * 土台は共通: 画面そのものが配信の画面。まん中に大きな映像、まわりに館のカメラ、右にコメント。
 * 時間は 22:00 から、とまらずに進む（1秒 = ゲームの中の1分）。試作は 1:00 までの3時間ぶん（約3分）。
 * ほうっておくと、やにかわの迷推理とコメントで「黒田で確定」がたまっていく。3人の探偵に気づかせると、下がる。
 *
 * 遊び方（上のタブで切りかえる。?v=a / b / c）:
 *   A 配信の卓 …… カメラを大きく映す・コメントを拾う・アンケートを出す。探偵が画面を見ているあいだに、見せる
 *   B 名なしのコメント …… 視聴者のふりをして、コメントを書きこむ。くわしく書くほど伝わるが、あやしまれる
 *   C 言いかけて、やめる …… 探偵に聞かれたら、押しているあいだだけ話す。どこで止めるか
 *
 * 文は、どれも仮（みこの案）。当たりの会話は、いまのリビングの画面のもの（src/game/hub.ts の HUB_HIT）を使っている。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HUB_HIT } from '../game/hub';
import './live.css';

// ---------------------------------------------------------------- データ
type Det = 'kiryu' | 'kamishiro' | 'tsukishiro';
type Mode = 'a' | 'b' | 'c';

const DETS: Record<Det, { name: string; idle: string }> = {
  kiryu: { name: '霧生', idle: 'カードを切っている' },
  kamishiro: { name: '雨宮', idle: '窓の外を見ている' },
  tsukishiro: { name: '月城', idle: '手帳に書いている' },
};
const DET_IDS = Object.keys(DETS) as Det[];

/** 前半の手がかり6つ（いまの決まりと同じ）。だれが気づくか */
const CLUES: Record<string, { det: Det; name: string }> = {
  doors: { det: 'kiryu', name: '地下のほかの扉' },
  blood: { det: 'kiryu', name: '離れの床の血のしみ' },
  'kitchen-cam': { det: 'kamishiro', name: '厨房のカメラ' },
  shoes: { det: 'kamishiro', name: '全員の靴' },
  clip: { det: 'tsukishiro', name: '黒田の昔の切り抜き動画' },
  note: { det: 'tsukishiro', name: 'ミナトの企画ノート' },
};

/** 館のカメラ。live / rec = それを映しているあいだ、探偵が気づける手がかり。trap = 映すと、あやしまれる */
interface Cam {
  id: string;
  name: string;
  img: string;
  see: string;
  seeRec: string;
  live?: string;
  rec?: string;
  trapRec?: boolean;
}
const CAMS: Cam[] = [
  { id: 'living', name: 'リビング', img: '../hub/living.jpg', see: 'いまのリビング。', seeRec: '夕方のリビング。5人がスマホを見ている。' },
  { id: 'hall', name: '玄関ホール', img: '../story/bg/hall.jpg', see: '玄関。全員の靴が、ならんでいる。', seeRec: '昼の玄関。5人が館に入ってくる。', live: 'shoes' },
  { id: 'corridor2f', name: '2階の廊下', img: '../story/bg/corridor2f.jpg', see: '控室のドアがならぶ廊下。だれもいない。', seeRec: '20:30。黒いスーツの人が、控室から出てくる。', trapRec: true },
  { id: 'kitchen', name: '厨房', img: '../story/bg/kitchen.jpg', see: '厨房。すみの床に、地下へおりるハシゴ。', seeRec: '夕食のあとの厨房。早送り。ハシゴには、だれも近づかない。', rec: 'kitchen-cam' },
  { id: 'corridor1f', name: '1階の廊下', img: '../story/bg/corridor1f.jpg', see: '東へのびる廊下。壁に、小さなボタン。', seeRec: '21:56。6人が離れへ向かう。黒田の手が、壁にのびる。' },
  { id: 'courtyard', name: '中庭', img: '../story/bg/courtyard-red.jpg', see: '赤くなった砂。足あとは、ない。', seeRec: '夕方の中庭。白い砂。' },
  { id: 'studio', name: '離れ', img: '../story/bg/studio.jpg', see: 'だれもいないスタジオ。床のまん中に、しみ。', seeRec: '（離れのカメラの録画は、残っていない）', live: 'blood' },
  { id: 'basement', name: '地下の廊下', img: '../story/bg/basement.jpg', see: '同じ形の鉄の扉が、ならんでいる。', seeRec: '（地下のカメラの録画は、残っていない）', live: 'doors' },
  { id: 'storage', name: '物置の前', img: '../story/bg/storage.jpg', see: '物置のドア。中から、ときどき音がする。', seeRec: '黒田が、物置に入れられる。' },
];
const CAM = Object.fromEntries(CAMS.map((c) => [c.id, c]));

/** やにかわの迷推理（時刻は、始まってからの秒 = ゲームの中の分）。言うたびに「確定」が上がる */
const YANI: { at: number; text: string; up: number }[] = [
  { at: 6, text: 'ふう……。事件は、もう解決してるんだけどね', up: 4 },
  { at: 30, text: '犯人は黒田くん。ボタンを押したのが、カメラに映ってたからね', up: 8 },
  { at: 58, text: '地下の扉は、閉めたら自動で鍵がかかるんだよ。たぶんね', up: 8 },
  { at: 88, text: '離れの鍵は、黒田くんが海に投げたんだね', up: 8 },
  { at: 118, text: '動機？　仲がわるかったからだよ。近い煙ほど、目にしみるってね', up: 8 },
  { at: 150, text: '朝になったら、黒田くんを引きわたして、おしまいだね', up: 10 },
];

const C_LOW = ['え、なにこれ', '館のカメラ？', 'ミナトは？', 'これ生？', '同接すご', '演出でしょ', 'スタッフさんどこ', '黒田あやしい', '地下って何', 'うさぎがしゃべってる', 'こわ', '切り抜き班たのむ', 'ミナト生きてる？', '名探偵やにかわで草', '初見です'];
const C_MID = ['黒田だろ', 'もう黒田でいいよ', 'ボタン押してたしな', '議員おわった', '#黒田を逮捕しろ', 'うさぎ有能', '動機は？', 'でも鍵は？'];
const C_HIGH = ['確定', '確定', 'これは確定', '#黒田を逮捕しろ', '家もさらせ', '議員やめろ', '通報した', '黒田で確定', 'はい解決'];
const C_GOOD = ['まだ分からんくね', '時刻を見ろ', 'ソースは？', '確かめてから言え', '扉しらべた？', '映像もう一回見たい', '決めつけ早すぎ', 'それ本当？'];
/** あやしまれたときのコメント（遊び方ごと） */
const C_SUS: Record<Mode, string[]> = {
  a: ['スタッフ、さっきから何してんの', 'カメラいじりすぎじゃね', 'なんでその映像？', 'スタッフあやしくない？'],
  b: ['この名無し、中の人だろ', 'なんで知ってんの', '名無し、くわしすぎ', '関係者いるな'],
  c: ['え？', '今なんて', 'スタッフ、何か知ってる？', 'スタッフあやしくない？'],
};

/** A: 拾うと効くコメント（視聴者が、ときどき本当のことに気づく） */
const SPECIAL: { clue: string; text: string; at: number[] }[] = [
  { clue: 'clip', text: 'これ、黒田の昔の切り抜きじゃね？ 3年前のやつ [動画]', at: [18, 52, 96] },
  { clue: 'note', text: '控室の机のノート、ミナトの企画メモっぽい [画像]', at: [74, 112, 148] },
];

/** B: 書きこめるコメント。spec = くわしさ（1 = ぼんやり、3 = ずばり） */
const WRITE: Record<string, [string, string, string]> = {
  doors: ['地下の扉って、ぜんぶ同じなの？', 'ほかの扉、閉めたら鍵がかかるか試した？', 'あの扉、中のかんぬきを手で動かすやつ。自動じゃない'],
  'kitchen-cam': ['死体って、どこから地下に運んだんだろ', '厨房のカメラ、夕食のあとから見なおしてみて', '厨房のカメラ、だれもハシゴをおりてないよ'],
  clip: ['黒田って、むかし何してた人？', '3年前の黒田の切り抜き、おぼえてる人いる？', '黒田が広めた「裏切り者」の切り抜き、これ →'],
  blood: ['スタジオの床、何かついてない？', '床のしみ、形がへんじゃない？', 'しみの片がわが、まっすぐ。そこで床が切れてる'],
  shoes: ['みんな、靴は何はいてる？', '靴のうらの砂、見くらべてみて', '白い砂が残ってるのは、2足だけ'],
  note: ['ミナトって、企画のメモとる人？', '前の企画のノート、どこかにない？', '企画ノートに「裏切り者に編集」って書いてある'],
};
const WRITE_JUNK = ['黒田で確定', 'スタッフさんかわいい', 'うさぎ、もっとしゃべって', '眠い'];

/** C: 探偵に聞かれて、氷室が話す文。｜ が2つ: 1つ目より前で止めると伝わらない。2つ目をこえると、言いすぎ */
const ASK: { at: number; who: string; det?: Det; clue?: string; q: string; a: string; hit: string; over: string }[] = [
  { at: 12, who: '雨宮', det: 'kamishiro', clue: 'kitchen-cam', q: '氷室さん。離れの合鍵って、最後に見たのは、いつですか', a: '夕方です。控室の机の引き出しに、｜ちゃんと入っていました。｜鍵のかかる引き出しで、開けられるのは、私だけ……', hit: '控室……。2階の廊下にも、カメラがありましたよね', over: '……開けられるのは、氷室さんだけ？' },
  { at: 58, who: '霧生', det: 'kiryu', clue: 'doors', q: '氷室さん。離れのドアは、内がわからも、鍵がかけられますか', a: 'はい。ただ、こわしたドアを見たら、｜鍵は、外がわから回っていました。｜私が、あのとき、外から……', hit: '外から。……中にいた人には、かけられない鍵ですね', over: '……「私が」？　いま、なんと' },
  { at: 104, who: '月城', det: 'tsukishiro', clue: 'clip', q: '氷室さん。ここで働く前は、何をされていたんですか', a: '動画の編集です。｜妹の動画を、手伝っていました。｜妹は、3年前に、ミナトさんの企画で……', hit: '妹さんの動画。……その方も、配信を？', over: '……ミナトさんの企画で、何があったんですか' },
  { at: 148, who: 'やにかわ', q: '氷室さん。20時半ごろ、どこにいたのかな', a: '機材を見に、｜リビングを出ていました。｜離れに行ったとき、ミナトさんは、まだ……', hit: '機材だね。じゃあ、事件とは関係ないね', over: '……離れに行ったんだね。くわしく聞こうかな' },
];

const END_AT = 180; // 1:00 まで（試作）
const clockText = (t: number) => {
  const m = 22 * 60 + Math.floor(t);
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
};
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 探偵が画面を見ている時間帯（見ている → 自分のことをしている、をくり返す）。人ごとに、ずらしてある */
function makeAttention(): Record<Det, [number, number][]> {
  const out = {} as Record<Det, [number, number][]>;
  DET_IDS.forEach((d, i) => {
    const seg: [number, number][] = [];
    let t = 3 + i * 6;
    while (t < END_AT + 30) {
      const watch = 13 + Math.random() * 9;
      seg.push([t, t + watch]);
      t += watch + 9 + Math.random() * 9;
    }
    out[d] = seg;
  });
  return out;
}

// ---------------------------------------------------------------- 状態
interface Chat { id: number; text: string; kind?: 'special' | 'mine' | 'sus' | 'good'; clue?: string }
interface Cap { who: string; text: string }
interface Game {
  mode: Mode;
  t: number;
  speed: number;
  cam: string;
  rec: boolean;
  kakutei: number;
  sus: number;
  good: number; // 視聴者の「確かめる声」
  viewers: number;
  trust: Record<Det, number>;
  notice: Record<string, number>;
  hits: string[];
  chat: Chat[];
  caps: Cap[];
  capUntil: number;
  cap?: Cap;
  pin?: { chat: Chat; until: number };
  poll?: { q: string; good: boolean; until: number };
  pollReady: number;
  attention: Record<Det, [number, number][]>;
  fired: Record<string, boolean>;
  over?: 'time' | 'kakutei' | 'sus';
  /** 「はじめる」を押すまで、時間を止めておく */
  started: boolean;
  // B
  cards: { text: string; clue?: string; spec: number }[];
  writeReady: number;
  pending: { clue: string; spec: number; until: number }[];
  // C
  ask?: { i: number; shown: number; until: number; started: boolean };
  holding: boolean;
}
let chatId = 0;

function drawCards(g: Game): Game['cards'] {
  const left = Object.keys(CLUES).filter((c) => !g.hits.includes(c));
  const out: Game['cards'] = [];
  const pool = [...left].sort(() => Math.random() - 0.5).slice(0, 2);
  for (const c of pool) {
    const spec = 1 + Math.floor(Math.random() * 3);
    out.push({ text: WRITE[c][spec - 1], clue: c, spec });
  }
  out.push({ text: pick(WRITE_JUNK), spec: 0 });
  return out.sort(() => Math.random() - 0.5);
}

function newGame(mode: Mode): Game {
  const g: Game = {
    mode, t: 0, speed: 1, cam: 'living', rec: false, kakutei: 28, sus: 0, good: 0, viewers: 48213,
    trust: { kiryu: 10, kamishiro: 10, tsukishiro: 10 }, notice: {}, hits: [], chat: [], caps: [], capUntil: 0,
    pollReady: 20, attention: makeAttention(), fired: {}, started: false, cards: [], writeReady: 4, pending: [], holding: false,
  };
  g.cards = drawCards(g);
  return g;
}

const watching = (g: Game, d: Det) => g.attention[d].some(([a, b]) => g.t >= a && g.t < b);
const say = (g: Game, ...caps: Cap[]) => g.caps.push(...caps);
const addChat = (g: Game, c: Omit<Chat, 'id'>) => {
  g.chat.push({ ...c, id: ++chatId });
  if (g.chat.length > 60) g.chat.splice(0, g.chat.length - 60);
};

/** 探偵が手がかりに気づいた */
function hit(g: Game, clue: string) {
  if (g.hits.includes(clue)) return;
  g.hits.push(clue);
  const d = CLUES[clue].det;
  g.trust[d] = clamp(g.trust[d] + 30);
  g.kakutei = clamp(g.kakutei - 16);
  g.good = clamp(g.good + 14);
  say(g, ...(HUB_HIT[clue] ?? []).filter((l) => l.who && l.who !== '氷室').map((l) => ({ who: l.who!, text: l.text })));
  for (const t of ['え？', 'それ、どういうこと', pick(C_GOOD)]) addChat(g, { text: t, kind: 'good' });
}

/** 時間を dt 秒（= ゲームの中の dt 分）すすめる */
function step(g: Game, dt: number) {
  if (g.over || dt <= 0) return;
  g.t += dt;
  // やにかわの迷推理
  for (const y of YANI) {
    if (g.t >= y.at && !g.fired['y' + y.at]) {
      g.fired['y' + y.at] = true;
      say(g, { who: 'やにかわ', text: y.text });
      g.kakutei = clamp(g.kakutei + y.up);
    }
  }
  // ほうっておくと、少しずつ「確定」がたまる。あやしさは、少しずつ引く
  g.kakutei = clamp(g.kakutei + 0.11 * dt);
  g.sus = clamp(g.sus - 0.6 * dt);
  g.viewers += Math.round((30 + g.kakutei * 4) * dt);
  // 字幕（リビングの会話）を、順番に出す
  if (g.t >= g.capUntil) {
    g.cap = g.caps.shift();
    if (g.cap) g.capUntil = g.t + Math.max(2.6, g.cap.text.length * 0.11);
  }
  // コメントが流れる（確定がたまるほど、決めつけがふえる。探偵が気づくほど、確かめる声がまざる）
  if (Math.random() < 1.5 * dt) {
    const r = Math.random() * 100;
    if (g.sus > 55 && Math.random() < 0.3) addChat(g, { text: pick(C_SUS[g.mode]), kind: 'sus' });
    else if (r < g.good) addChat(g, { text: pick(C_GOOD), kind: 'good' });
    else addChat(g, { text: pick(g.kakutei > 70 ? C_HIGH : g.kakutei > 45 ? C_MID : C_LOW) });
  }

  if (g.mode === 'a') {
    // 拾うと効くコメントが、ときどき流れる
    for (const s of SPECIAL) for (const at of s.at) {
      if (g.t >= at && !g.fired[s.clue + at] && !g.hits.includes(s.clue)) {
        g.fired[s.clue + at] = true;
        addChat(g, { text: s.text, kind: 'special', clue: s.clue });
      }
    }
    if (g.pin && g.t >= g.pin.until) g.pin = undefined;
    // いま画面に出ている手がかり: 大きく映しているカメラ、または、とめたコメント
    const cam = CAM[g.cam];
    const showing = [g.rec ? cam.rec : cam.live, g.pin?.chat.clue].filter((c): c is string => !!c && !g.hits.includes(c));
    for (const c of Object.keys(CLUES)) {
      const on = showing.includes(c) && watching(g, CLUES[c].det);
      g.notice[c] = clamp((g.notice[c] ?? 0) + (on ? dt / 4.5 : -dt / 6), 0, 1);
      if (g.notice[c] >= 1) hit(g, c);
    }
    // 自分が映っている録画を流すと、あやしまれる
    if (g.rec && cam.trapRec) g.sus = clamp(g.sus + 9 * dt);
    // アンケートの結果
    if (g.poll && g.t >= g.poll.until) {
      if (g.poll.good) { g.kakutei = clamp(g.kakutei - 10); g.good = clamp(g.good + 12); for (let i = 0; i < 4; i++) addChat(g, { text: pick(C_GOOD), kind: 'good' }); }
      else { g.kakutei = clamp(g.kakutei + 14); for (let i = 0; i < 5; i++) addChat(g, { text: pick(C_HIGH) }); }
      g.poll = undefined;
    }
  }

  if (g.mode === 'b') {
    // 書きこんだコメントを、得意な探偵が画面を見ているあいだに読めば、気づく
    g.pending = g.pending.filter((p) => {
      if (g.hits.includes(p.clue)) return false;
      if (watching(g, CLUES[p.clue].det)) {
        if (Math.random() < [0, 0.35, 0.8, 1][p.spec]) hit(g, p.clue);
        else say(g, { who: DETS[CLUES[p.clue].det].name, text: '……いまのコメント、何か引っかかりますね' });
        return false;
      }
      return g.t < p.until;
    });
  }

  if (g.mode === 'c') {
    for (let i = 0; i < ASK.length; i++) {
      if (g.t >= ASK[i].at && !g.fired['q' + i] && !g.ask) {
        g.fired['q' + i] = true;
        g.caps.length = 0;
        g.cap = { who: ASK[i].who, text: ASK[i].q };
        g.capUntil = g.t + 99;
        g.ask = { i, shown: 0, until: g.t + 14, started: false };
      }
    }
    if (g.ask) {
      const a = ASK[g.ask.i];
      const text = a.a.replaceAll('｜', '');
      if (g.holding) { g.ask.started = true; g.ask.shown = Math.min(text.length, g.ask.shown + 8 * dt); }
      const stopped = g.ask.started && !g.holding;
      if (stopped || g.ask.shown >= text.length || (!g.ask.started && g.t >= g.ask.until)) {
        const n = Math.floor(g.ask.shown);
        const lo = a.a.indexOf('｜');
        const hi = a.a.lastIndexOf('｜') - 1;
        g.capUntil = g.t;
        if (n < lo) say(g, { who: '氷室', text: n === 0 ? '……' : `${text.slice(0, n)}……いえ。なんでもありません` });
        else if (n <= hi + 1) {
          say(g, { who: '氷室', text: `${text.slice(0, n)}……` }, { who: a.who, text: a.hit });
          if (a.clue) hit(g, a.clue);
          else g.kakutei = clamp(g.kakutei + 5);
        } else {
          say(g, { who: '氷室', text: `${text.slice(0, n)}……` }, { who: a.who, text: a.over });
          g.sus = clamp(g.sus + 55);
          for (const t of ['え？', '今なんて', 'スタッフ？？', pick(C_SUS.c)]) addChat(g, { text: t, kind: 'sus' });
        }
        g.ask = undefined;
      }
    }
  }

  if (g.kakutei >= 100) g.over = 'kakutei';
  else if (g.sus >= 100) g.over = 'sus';
  else if (g.t >= END_AT) g.over = 'time';
}

// ---------------------------------------------------------------- 画面
const MODES: { id: Mode; name: string; how: string }[] = [
  { id: 'a', name: 'A　配信の卓', how: '探偵が画面を見ているあいだに、カメラを大きく映す・コメントを拾う。録画も流せる。' },
  { id: 'b', name: 'B　名なしのコメント', how: '視聴者のふりで書きこむ。くわしいほど伝わるが、あやしまれる。' },
  { id: 'c', name: 'C　言いかけて、やめる', how: '聞かれたら、ボタン（スペース）を押しているあいだだけ話す。どこで止めるか。' },
];

function App() {
  const first = (new URLSearchParams(location.search).get('v') as Mode) || 'a';
  const ref = useRef<Game>(newGame(MODES.some((m) => m.id === first) ? first : 'a'));
  const [, redraw] = useState(0);
  const g = ref.current;
  const chatEnd = useRef<HTMLDivElement>(null);

  // 時計: 0.1秒ごとに進める
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = ref.current.started ? Math.min(0.5, (now - last) / 1000) * ref.current.speed : 0;
      last = now;
      step(ref.current, dt);
      redraw((n) => n + 1);
    }, 100);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: 'end' }); });
  // C: スペースを押しているあいだ、話す
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); ref.current.holding = true; } };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') ref.current.holding = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);
  // 開発用: 試すときに、外から状態を見たり動かしたりする
  useEffect(() => { (window as unknown as { __live: object }).__live = { get g() { return ref.current; }, step: (s: number) => { ref.current.started = true; for (let i = 0; i < s * 10; i++) step(ref.current, 0.1); }, hit: (c: string) => hit(ref.current, c) }; }, []);

  const restart = (mode: Mode) => {
    ref.current = newGame(mode);
    history.replaceState(null, '', `?v=${mode}`);
    redraw((n) => n + 1);
  };
  const cam = CAM[g.cam];
  const mode = MODES.find((m) => m.id === g.mode)!;

  // ---- A の操作
  const show = (id: string) => { if (g.mode !== 'a' || g.over) return; if (g.cam !== id) g.sus = clamp(g.sus + 4); g.cam = id; g.rec = false; };
  const toggleRec = () => { if (g.over) return; g.rec = !g.rec; g.sus = clamp(g.sus + 3); };
  const pinChat = (c: Chat) => {
    if (g.mode !== 'a' || g.over) return;
    g.pin = { chat: c, until: g.t + 14 };
    if (!c.clue) { g.kakutei = clamp(g.kakutei + (c.kind === 'good' ? -3 : 4)); if (c.kind === 'good') g.good = clamp(g.good + 4); }
  };
  const openPoll = (good: boolean) => {
    if (g.over || g.t < g.pollReady || g.poll) return;
    g.poll = { q: good ? 'まだ確かめていないことは？' : '犯人は、黒田だと思う？', good, until: g.t + 8 };
    g.pollReady = g.t + 45;
  };
  // ---- B の操作
  const write = (i: number) => {
    if (g.over || g.t < g.writeReady) return;
    const c = g.cards[i];
    addChat(g, { text: c.text, kind: 'mine' });
    if (c.clue) { g.pending.push({ clue: c.clue, spec: c.spec, until: g.t + 7 }); g.sus = clamp(g.sus + [0, 3, 10, 30][c.spec]); if (c.spec === 3) addChat(g, { text: pick(C_SUS.b), kind: 'sus' }); }
    else g.kakutei = clamp(g.kakutei + 3);
    g.writeReady = g.t + 5;
    g.cards = drawCards(g);
  };

  const askText = g.ask ? ASK[g.ask.i].a.replaceAll('｜', '') : '';
  const result = useMemo(() => g.over, [g.over]);

  return (
    <div className="lv">
      <header className="lv-top">
        <nav className="lv-tabs">
          {MODES.map((m) => (
            <button key={m.id} aria-pressed={g.mode === m.id} onClick={() => restart(m.id)}>{m.name}</button>
          ))}
        </nav>
        <span className="lv-how">{mode.how}</span>
        <span className="lv-speed">
          {[0, 1, 2].map((s) => (
            <button key={s} aria-pressed={g.speed === s} onClick={() => { g.speed = s; redraw((n) => n + 1); }}>{s === 0 ? '止める' : `×${s}`}</button>
          ))}
        </span>
      </header>

      <div className="lv-body">
        <section className="lv-stream">
          <div className="lv-bar">
            <span className="lv-live">● LIVE</span>
            <b>無人島スマホ断ち 1億円チャレンジ</b>
            <span className="lv-view">{g.viewers.toLocaleString()} 人が視聴中</span>
            <span className="lv-clock">{clockText(g.t)}</span>
          </div>

          <div className="lv-grid">
            {CAMS.filter((c) => c.id !== 'living').map((c, i) => (
              <button key={c.id} className={`lv-tile t${i}${g.cam === c.id ? ' on' : ''}`} onClick={() => show(c.id)} disabled={g.mode !== 'a'}>
                <img src={c.img} alt="" />
                <span>{c.name}</span>
              </button>
            ))}
            <div className={`lv-main${g.rec ? ' rec' : ''}`}>
              <img src={cam.img} alt="" key={cam.id} />
              <div className="lv-cam">
                <b>{cam.name}</b>
                <span>{g.rec ? '◀◀ 録画' : `● ${clockText(g.t)}`}</span>
              </div>
              {g.cam !== 'living' || g.rec ? <div className="lv-see">{g.rec ? cam.seeRec : cam.see}</div> : null}
              {g.pin && <div className="lv-pin">📌 {g.pin.chat.text}</div>}
              {g.poll && (
                <div className="lv-poll">
                  <small>アンケート</small>
                  <b>{g.poll.q}</b>
                  <i style={{ width: `${Math.min(100, ((8 - (g.poll.until - g.t)) / 8) * 100)}%` }} />
                </div>
              )}
              {g.cap && (
                <div className="lv-cap">
                  <b>{g.cap.who}</b>
                  <span>「{g.cap.text}」</span>
                </div>
              )}
              {g.mode === 'a' && (
                <div className="lv-desk">
                  {g.cam !== 'living' && <button onClick={() => show('living')}>リビングにもどす</button>}
                  <button aria-pressed={g.rec} onClick={toggleRec}>{g.rec ? '● いまの映像にする' : '◀◀ 録画を流す'}</button>
                </div>
              )}
            </div>
          </div>

          <div className="lv-foot">
            <div className="lv-dets">
              {DET_IDS.map((d) => {
                const w = watching(g, d);
                const n = Math.max(0, ...Object.keys(CLUES).filter((c) => CLUES[c].det === d).map((c) => g.notice[c] ?? 0));
                return (
                  <div key={d} className={`lv-det${w ? ' watch' : ''}`}>
                    <span className="face" style={{ backgroundImage: `url(../sprite/${d}.webp)` }} />
                    <div>
                      <b>{DETS[d].name}</b>
                      <span>{w ? '● 画面を見ている' : DETS[d].idle}</span>
                      <label><small>信用</small><i><em style={{ width: `${g.trust[d]}%` }} /></i></label>
                      <label className={`notice${n > 0 ? '' : ' off'}`}><small>気づきかけ</small><i><em style={{ width: `${n * 100}%` }} /></i></label>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="lv-meters">
              <label>黒田で確定<i className="m kakutei"><em style={{ width: `${g.kakutei}%` }} /></i></label>
              <label>あやしさ<i className="m sus"><em style={{ width: `${g.sus}%` }} /></i></label>
              <label>気づいた数<b>{g.hits.length} / 6</b></label>
            </div>
          </div>

          {g.mode === 'a' && (
            <div className="lv-act">
              <span>アンケートを出す{g.t < g.pollReady ? `（あと ${Math.ceil(g.pollReady - g.t)} 分）` : ''}</span>
              <button disabled={g.t < g.pollReady || !!g.poll} onClick={() => openPoll(false)}>「犯人は、黒田だと思う？」</button>
              <button disabled={g.t < g.pollReady || !!g.poll} onClick={() => openPoll(true)}>「まだ確かめていないことは？」</button>
            </div>
          )}
          {g.mode === 'b' && (
            <div className="lv-act">
              <span>名なしで書きこむ{g.t < g.writeReady ? `（あと ${Math.ceil(g.writeReady - g.t)} 分）` : ''}</span>
              {g.cards.map((c, i) => (
                <button key={i} disabled={g.t < g.writeReady} onClick={() => write(i)}>
                  {c.text}
                  {c.spec > 0 && <small>{'●'.repeat(c.spec)}{'○'.repeat(3 - c.spec)}</small>}
                </button>
              ))}
            </div>
          )}
          {g.mode === 'c' && (
            <div className="lv-act talk">
              {g.ask ? (
                <>
                  <p className="lv-line"><b>{askText.slice(0, Math.floor(g.ask.shown))}</b><span>{askText.slice(Math.floor(g.ask.shown))}</span></p>
                  <button className="hold" onPointerDown={() => { g.holding = true; }} onPointerUp={() => { g.holding = false; }} onPointerLeave={() => { g.holding = false; }}>
                    押しているあいだ、話す（スペース）
                  </button>
                </>
              ) : (
                <span>だれかに聞かれるのを、待っている……</span>
              )}
            </div>
          )}
        </section>

        <aside className="lv-chat">
          <h2>コメント{g.mode === 'a' ? <small>押すと、画面にとめる</small> : null}</h2>
          <div className="lv-chat-list">
            {g.chat.map((c) => (
              <button key={c.id} className={c.kind ?? ''} onClick={() => pinChat(c)} disabled={g.mode !== 'a'}>{c.text}</button>
            ))}
            <div ref={chatEnd} />
          </div>
        </aside>
      </div>

      {!g.started && (
        <div className="lv-over">
          <div>
            <small>育てるパートの試作　{mode.name}</small>
            <h2>22:00。配信は、止まらない</h2>
            <p>
              時間は、とまらずに進む（1秒 = 1分。試作は 1:00 まで）。
              <br />
              ほうっておくと、やにかわの迷推理で「黒田で確定」がたまっていく。
              <br />
              {mode.how}
            </p>
            <div>
              <button onClick={() => { g.started = true; redraw((n) => n + 1); }}>はじめる</button>
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="lv-over">
          <div>
            <small>{result === 'time' ? '1:00（試作はここまで）' : result === 'kakutei' ? 'コメントが「確定」でうまった' : 'あやしまれた'}</small>
            <h2>{result === 'time' ? `気づいた手がかり ${g.hits.length} / 6` : result === 'kakutei' ? '黒田で、確定' : 'やにかわ「氷室さん。何を、知っているのかな」'}</h2>
            <p>
              黒田で確定 {Math.round(g.kakutei)}%　／　あやしさ {Math.round(g.sus)}%
              <br />
              {g.hits.length ? `気づいた: ${g.hits.map((c) => `${CLUES[c].name}（${DETS[CLUES[c].det].name}）`).join('、')}` : 'だれも、何にも気づかなかった'}
            </p>
            <div>
              <button onClick={() => restart(g.mode)}>もう一度</button>
              {MODES.filter((m) => m.id !== g.mode).map((m) => (
                <button key={m.id} onClick={() => restart(m.id)}>{m.name} を試す</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
