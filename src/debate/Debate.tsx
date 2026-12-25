/**
 * 討論パートの試作（/debate/）。開発サーバーでだけ開く（本番には出ない。PC だけ）。いまのリビングの画面と /live/ には、さわっていない。
 *
 * 画面（12/21 本人）:
 * - 配信の画面そのものを全画面で。外枠はシナリオ編と同じ（src/ui/Frame.tsx の GameFrame・EdgeBlur・BaseEmblem）
 * - まん中は three.js の円卓（Stage3D.tsx）。話す人へカメラが回りこむ
 * - 討論のセリフは、全部、画面に流れる文字で出す（横・縦・ななめ・大きく、など。人や前のセリフに重なってよい）
 * - コメントは右はしに半透明で。討論のセリフが流れているあいだ（討論ターン）だけ、かくす
 * - 会話が1周しても解けなければ止まり、氷室のチャットの窓（「まずい……」）を押すと、もう一度
 * - 正しく気づいたら、推理する人のカットイン
 * - 氷室がアイテムを渡すのは、氷室の論点（いまは論点1）だけ。そのときだけ、右に手持ちが出る。ほかの論点は、探偵が持っているアイテムで自分で気づく
 *
 * 声は public/voice（scripts/debate-lines.ts → story/debate.txt → scripts/voice.mts）。声があるセリフは、声が終わるまで待って進む。BGM は討論1 = debate-1、討論2 = debate-2（src/story/bgm.ts）。
 * 決まりは rounds.ts。試すときは ?lack=E3 のように書くと「討論の前に、そのアイテムを渡せていなかった」にできる。
 * 開発用: window.__debate（state / click / give / retry / flush / start）
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { BaseEmblem, EdgeBlur, GameFrame } from '../ui/Frame';
import { CARDS, NAME, type Line, type Op } from './data';
import { chatMaker } from './chat';
import { DEBATES, MAX_MISS, SAFE_MISS, RETRY_TEXT, clickRed, clockText, current, debateOf, give, insight, isLost, lapEnd, loopOf, newGame, noFail, solvedBy, type DebateId, type GState, type Step, type Stmt } from './rounds';
import type { Det } from './data';
import Stage3D, { type StageWho, type Tone } from './Stage3D';
import { FACES, faceOf } from './faces';
import RedThreads, { type Target, type ThreadMode } from './RedThreads';
import { voiceKey } from '../story/voiceKey';
import { splitKanji, toKanji } from '../story/kanji';
import { playSfx as playSfxAt } from '../story/script';
import { playBgm } from '../story/bgm';
import { bySpeed, speedNow, volOf } from '../ui/settings';
import { useSaveWhere } from '../game/saves';
import { cgKey, markCg } from '../story/gallery';
import { TransitionLayer, coverMs, revealMs, type TransState } from '../ui/Transition';
import voiceList from '../story/voices.json';
import { splitLong } from './speech';
import { channelAudio } from '../ui/iosAudio';
import './debate.css';

const A = (p: string) => `../${p}`;
const WHO_ID: Record<string, StageWho> = { 氷室: 'himuro', 霧生: 'kiryu', 雨宮: 'kamishiro', 月城: 'tsukishiro', やにかわ: 'yanikawa', 黒田: 'kuroda' };

// ---------------------------------------------------------------- コメント（討論のセリフが流れているあいだは出さない）
interface Chat {
  id: number;
  text: string;
  user: string;
  burst?: boolean;
  /** 練習の討論で、やにかわが当てた瞬間のほめコメント（太字で大きく） */
  praise?: boolean;
  /** スパチャ（金額と色の段） */
  sc?: { yen: number; tier: string };
}
let chatId = 0;
/** コメントを作るもの（src/debate/chat.ts。同じ文は2回出さない。討論を始めるたびに作りなおす） */
let maker = chatMaker();
/** 1周したときの窓（練習の討論は、やにかわ。12/22 本人「やにかわがわからないな……もう一度話させよう」） */
const retryOf = (s: GState) => debateOf(s).retry ?? { who: '氷室', sprite: 'himuro-tense', text: RETRY_TEXT };
/** アンケート（討論ごと。ないときは「黒田が犯人だと思う？」） */
const POLL_DEFAULT = {
  q: '黒田が犯人だと思う？',
  opts: [
    { label: '思う', keys: ['kuroda', 'fan'] as (keyof Op)[], cls: 'yes' },
    { label: 'まだわからない', keys: ['unsure', 'evidence'] as (keyof Op)[], cls: 'mid' },
    { label: 'スタッフがあやしい', keys: ['himuro'] as (keyof Op)[], cls: 'sus' },
  ],
};
const pollOf = (s: GState) => debateOf(s).poll ?? POLL_DEFAULT;
/** 左上の論点の番号（前の論点のつづき＝twist と、語り＝speech は、数えない） */
const counted = (s: GState) => debateOf(s).rounds.filter((r) => !r.twist && r.mode !== 'speech');
const roundTotal = (s: GState) => counted(s).length;
const roundNo = (s: GState) => Math.max(1, Math.min(roundTotal(s), debateOf(s).rounds.slice(0, s.round + 1).filter((r) => !r.twist && r.mode !== 'speech').length));
const OP_KEYS: (keyof Op)[] = ['kuroda', 'fan', 'unsure', 'evidence', 'himuro'];
function weighted(op: Op): keyof Op {
  let r = Math.random() * 100;
  for (const k of OP_KEYS) {
    r -= op[k];
    if (r <= 0) return k;
  }
  return 'unsure';
}
const chatOf = (text: string, burst = false): Chat => {
  maker.mark(text);
  return { id: ++chatId, text, user: maker.user(), burst };
};
/**
 * ふだん流れるコメント（12/21 本人「めちゃくちゃ増やして。ありえんぐらい。同じコメント2回流れないぐらい。なんならスパチャも」）。
 * 4つに1つは、あいさつ・雑談。ほかは、そのときの視聴者の割合（op）で選ぶ。ときどきスパチャ
 */
function chatterOf(op: Op): Chat {
  const g = Math.random() < 0.25 ? 'misc' : weighted(op);
  if (Math.random() < 0.06 && maker.scOk()) {
    const sc = maker.superchat(g);
    return { id: ++chatId, text: sc.text, user: maker.user(), sc: { yen: sc.yen, tier: sc.tier } };
  }
  return { id: ++chatId, text: maker.text(g), user: maker.user() };
}

// ---------------------------------------------------------------- 声と BGM（12/21 本人: 「このデモ用に、音声を全部作っていい」「BGM は prompt-magic の ep2-battle-2 を、いったん仮で」）
const VOICES = new Set<string>(voiceList as string[]);
const audio = window as unknown as { __debateVoice?: HTMLAudioElement | null };
/** セリフの声を鳴らす（前の声は止める）。声が無ければ null */
function playVoice(who: string, text: string): HTMLAudioElement | null {
  audio.__debateVoice?.pause();
  audio.__debateVoice = null;
  const key = voiceKey(who, text);
  if (!who || !VOICES.has(key)) return null;
  // iPhone では、押した瞬間に用意した入れ物を使いまわす（src/ui/iosAudio.ts）
  const a = channelAudio('voice', A(`voice/${key}.mp3`));
  a.volume = volOf('voice');
  // 速さ（設定の speed。12/23 本人「1.2倍〜4倍速」）。音の高さは変えない
  a.playbackRate = speedNow();
  void a.play().catch(() => undefined);
  audio.__debateVoice = a;
  return a;
}
const stopVoice = () => {
  audio.__debateVoice?.pause();
  audio.__debateVoice = null;
};
/**
 * 1行ぶんの待ち。声があれば、声が終わるまで（＋少し）待つ。短い行でも minMs は待つ。
 * もどり値で止める（行がとばされたとき）
 */
function waitLine(who: string, text: string, minMs: number, done: () => void, onAudio?: (a: HTMLAudioElement | null) => void): () => void {
  let minOk = false;
  let voiceOk = false;
  let fired = false;
  const finish = () => {
    if (!fired && minOk && voiceOk) {
      fired = true;
      done();
    }
  };
  const a = playVoice(who, text);
  onAudio?.(a);
  if (!a) voiceOk = true;
  const onEnd = () => window.setTimeout(() => ((voiceOk = true), finish()), bySpeed(350));
  // 声のファイルがまだ無い（ElevenLabs をまだ作っていない など）ときは、文の長さのぶんだけ待つ（すぐ次へ流れないように）
  const onErr = () => window.setTimeout(() => ((voiceOk = true), finish()), bySpeed(600 + [...text].length * 110));
  if (a) {
    a.onended = onEnd;
    a.onerror = onErr;
  }
  // 待ちは、速さで割る（声は playbackRate で速くなるので、声の終わりを待つのはそのまま）
  const t = window.setTimeout(() => ((minOk = true), finish()), bySpeed(minMs));
  const safety = window.setTimeout(() => ((minOk = voiceOk = true), finish()), 16000);
  return () => {
    clearTimeout(t);
    clearTimeout(safety);
    // iPhone では声の入れ物を使いまわすので、次の行がもうつけたものは外さない（自分でつけたものだけ外す）
    if (a && a.onended === onEnd) a.onended = null;
    if (a && a.onerror === onErr) a.onerror = null;
  };
}

/** カットインが出ていく時間（debate.css の ci-*-out と同じ） */
const CUTIN_OUT_MS = 360;

/** 効果音（public/sfx。音量は script.ts の SFX_VOLUME） */
const playSfx = (name: string) => playSfxAt(name, A(''));

function lineMs(text: string, kind?: string): number {
  if (kind === 'bind') return 1700;
  if (kind === 'unbind') return 380;
  if (kind === 'cutin') return 2000;
  if (kind === 'record') return 4600;
  if (kind === 'crack') return 2200;
  if (kind === 'sys') return 1500;
  if (kind === 'lost') return 4200;
  return Math.min(5600, Math.max(2000, 1000 + text.length * 80));
}

const toneOf = (l: Line): Tone =>
  l.kind === 'bind' || l.kind === 'unbind' ? 'claim' : l.kind === 'good' ? 'good' : l.kind === 'cutin' ? 'cutin' : l.kind === 'crack' ? 'crack' : l.kind === 'inner' || l.kind === 'lost' ? 'inner' : l.kind === 'sys' ? 'sys' : l.kind === 'record' ? 'record' : 'say';

// ---------------------------------------------------------------- 流れる文字
type Variant = 'drift-l' | 'drift-r' | 'vert' | 'zoom' | 'tilt-l' | 'tilt-r' | 'spread';
const VARIANTS: Variant[] = ['drift-l', 'vert', 'zoom', 'tilt-r', 'drift-r', 'spread', 'tilt-l', 'vert'];
interface Fly {
  id: number;
  stmt: Stmt;
  v: Variant;
  x: number;
  y: number;
  dur: number;
  born: number;
}
let flyId = 0;
/** 決まった散らばり方（同じセリフでも、周ごとに出方が変わる） */
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** 砕け散るときの1文字ずつ（飛ぶ向き・回り方・始まりのずれは、文字の番号から決まる） */
function Shards({ text, from }: { text: string; from: number }) {
  return (
    <>
      {[...text].map((ch, i) => {
        const n = from + i;
        const a = hash(n * 3.1 + 1);
        const b = hash(n * 7.7 + 2);
        const c = hash(n * 5.3 + 3);
        const style = {
          ['--dx' as string]: `${(a - 0.5) * 520}px`,
          ['--dy' as string]: `${-140 + b * 460}px`,
          ['--rot' as string]: `${(c - 0.5) * 900}deg`,
          ['--sd' as string]: `${120 + hash(n * 2.3 + 4) * 140}ms`,
        };
        return (
          <span key={i} className="sh" style={style}>
            {ch}
          </span>
        );
      })}
    </>
  );
}

/**
 * 押せる言葉に、赤い糸を巻きつけておく（12/24 本人「討論パートの赤文字、糸が軽く巻き込んでるほうがよくね」→「巻きついてる感じで」
 * 「赤くなくていいよは文字の話ね。糸はあかで」→「糸がもっと乱雑に絡みついて欲しい。文字ブロックの塊ごと、半分は文字の後ろになるようにしたら
 * 自然に隠れるかも。いろおなじで」）。
 * 糸は2本。言葉のかたまりを、上のふちと下のふちのあいだで行ったり来たりしながら、ばらばらの間かく・角度で巻く（1本は左から、1本は右から）。
 * ふちで折りかえすたびに、手前（文字の上）と奥（文字のうしろ。字に隠れて、字と字のあいだだけ見える）が入れかわる。色は手前も奥も同じ。
 * ときどき少しもどる（からまって見えるように）。糸のはしは、すっとうすれて消える（本人「紐の端は薄れてる感じで。ぶつぎりださい」）。
 * 形は言葉から決める（毎回同じ）。正解もはずれも同じ決め方（答えのヒントにしない）。
 * 押したあとに残すセリフ（.dg-pin）では出さない（正解の赤い糸を目立たせる）。
 * 座標は 0〜100（言葉の向き a × 言葉の幅 c）。縦書きのときは a を縦にする
 */
function RedWrap({ phrase, vert }: { phrase: string; vert: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  let h = 2166136261;
  for (const ch of phrase) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    return (h >>> 8) / 0xffffff;
  };
  const len = [...phrase].length;
  const xy = (a: number, c: number): [number, number] => (vert ? [100 - c, a] : [a, c]);
  const p = (a: number, c: number) => xy(a, c).map((v) => v.toFixed(2)).join(' ');
  // ふちの高さ（字の少し外。SVG の箱は、ボタンの上下 12% はみ出している）
  const top = () => 3 + rnd() * 13;
  const bot = () => 84 + rnd() * 13;
  /** fade = 糸のはし（'in' はこの区間の頭が、'out' はおしまいが、うすれて消える）。from・to は区間の頭とおしまい（SVG の座標） */
  type Seg = { d: string; t: number; fade?: 'in' | 'out'; from: [number, number]; to: [number, number] };
  const front: Seg[] = [];
  const back: Seg[] = [];
  for (let k = 0; k < 2; k++) {
    const dir = k === 0 ? 1 : -1;
    const passes = Math.max(3, Math.round(len * 0.55));
    const span = 106 / passes;
    let a = dir > 0 ? -3 + rnd() * 4 : 103 - rnd() * 4;
    let up = rnd() < 0.5;
    let c = up ? top() : bot();
    for (let i = 0; i < passes; i++) {
      let step = dir * span * (0.55 + rnd() * 0.9);
      if (i > 0 && rnd() < 0.18) step = -step * 0.45;
      const a1 = Math.max(-5, Math.min(105, a + step));
      const c1 = up ? bot() : top();
      const sgn = Math.sign(a1 - a) || dir;
      const d1 = sgn * (1.5 + rnd() * span * 0.7);
      const d2 = sgn * (1.5 + rnd() * span * 0.7);
      const d = `M${p(a, c)} C${p(a + d1, c)} ${p(a1 - d2, c1)} ${p(a1, c1)}`;
      const fade = i === 0 ? 'in' : i === passes - 1 ? 'out' : undefined;
      ((i + k) % 2 === 0 ? front : back).push({ d, t: k, fade, from: xy(a, c), to: xy(a1, c1) });
      a = a1;
      c = c1;
      up = !up;
    }
  }
  // 糸のはしの区間は、頭（またはおしまい）に向かって、うすれるグラデーションで描く
  const gid = (x: Seg, part: string) => `fw${uid}${x.t}${x.fade}${part}`;
  const draw = (list: Seg[]) => (
    <>
      <defs>
        {list
          .filter((x) => x.fade)
          .flatMap((x) =>
            (['e', 'c'] as const).map((part) => (
              <linearGradient key={gid(x, part)} id={gid(x, part)} gradientUnits="userSpaceOnUse" x1={x.from[0]} y1={x.from[1]} x2={x.to[0]} y2={x.to[1]}>
                <stop offset={x.fade === 'in' ? 0 : 0.25} stopColor={part === 'e' ? '#1e0008' : '#e8233f'} stopOpacity={x.fade === 'in' ? 0 : part === 'e' ? 0.9 : 1} />
                <stop offset={x.fade === 'in' ? 0.75 : 1} stopColor={part === 'e' ? '#1e0008' : '#e8233f'} stopOpacity={x.fade === 'in' ? (part === 'e' ? 0.9 : 1) : 0} />
              </linearGradient>
            )),
          )}
      </defs>
      {list.map((x) => (
        <path key={`e${x.d}`} className={`edge t${x.t}`} d={x.d} vectorEffect="non-scaling-stroke" style={x.fade ? { stroke: `url(#${gid(x, 'e')})` } : undefined} />
      ))}
      {list.map((x) => (
        <path key={`c${x.d}`} className={`core t${x.t}`} d={x.d} vectorEffect="non-scaling-stroke" style={x.fade ? { stroke: `url(#${gid(x, 'c')})` } : undefined} />
      ))}
    </>
  );
  return (
    <>
      <svg className="fl-wrap back" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {draw(back)}
      </svg>
      <svg className="fl-wrap front" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {draw(front)}
      </svg>
    </>
  );
}

/**
 * 押せる言葉の文字と、行ごとの糸（12/24。言葉が2行に折り返すと、2行ぶんの高さに1つの糸を巻いて、大きくはみ出していた）。
 * 1文字ずつ span にして、どの行にあるかを offsetLeft・offsetTop（動きの transform がかからない、もとの位置）で調べ、行ごとに RedWrap を置く。
 * 大きさが変わったら（字の読みこみ・画面の大きさ）、調べなおす
 */
function RedWords({ text, vert }: { text: string; vert: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [lines, setLines] = useState<{ x: number; y: number; w: number; h: number; s: string }[]>([]);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const measure = () => {
      const out: { x: number; y: number; w: number; h: number; s: string; key: number }[] = [];
      for (const c of el.querySelectorAll<HTMLElement>('.fl-ch')) {
        const key = vert ? c.offsetLeft : c.offsetTop;
        const at = vert ? c.offsetTop : c.offsetLeft;
        const size = vert ? c.offsetHeight : c.offsetWidth;
        const l = out.find((o) => Math.abs(o.key - key) < 4);
        if (!l) {
          out.push(vert ? { key, x: c.offsetLeft, y: at, w: c.offsetWidth, h: size, s: c.textContent ?? '' } : { key, x: at, y: c.offsetTop, w: size, h: c.offsetHeight, s: c.textContent ?? '' });
          continue;
        }
        l.s += c.textContent ?? '';
        if (vert) {
          const end = Math.max(l.y + l.h, at + size);
          l.y = Math.min(l.y, at);
          l.h = end - l.y;
        } else {
          const end = Math.max(l.x + l.w, at + size);
          l.x = Math.min(l.x, at);
          l.w = end - l.x;
        }
      }
      setLines((old) => {
        const next = out.map(({ x, y, w, h, s }) => ({ x, y, w, h, s }));
        return JSON.stringify(old) === JSON.stringify(next) ? old : next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text, vert]);
  return (
    <span ref={ref}>
      {[...text].map((ch, i) => (
        <span key={i} className="fl-ch">
          {ch}
        </span>
      ))}
      {lines.map((l, i) => (
        <span key={`${i}${l.s}`} className="fl-line" style={{ left: l.x, top: l.y, width: l.w, height: l.h }}>
          <RedWrap phrase={`${l.s}${i}`} vert={vert} />
        </span>
      ))}
    </span>
  );
}

/**
 * frozenAt = この時刻（出てからのミリ秒）の形で止める（押したセリフを、画面に残すとき）。shatter = 1文字ずつ砕け散る。
 * plain = 赤い言葉なし（渡せていない論点。12/21 本人「赤色はなし」）
 */
function FlyText({ f, onRed, frozenAt, shatter, plain, old }: { f: Fly; onRed: (id: string, rect: DOMRect) => void; frozenAt?: number; shatter?: boolean; plain?: boolean; old?: boolean }) {
  const { text, who } = f.stmt;
  const red = plain ? undefined : f.stmt.red;
  // 画面に出す文は漢字にする（12/22 本人。src/story/kanji.ts）。parts = [前, 赤い言葉, 後ろ]（赤い言葉が無ければ [文]）
  const parts = red && text.includes(red.phrase) ? splitKanji(text, red.phrase) : [toKanji(text)];
  const frozen = frozenAt !== undefined;
  if (shatter) {
    const head = parts[0];
    const tail = parts[2] ?? '';
    return (
      <div
        className={`fl fl-${f.v} who-${WHO_ID[who] ?? 'x'} frozen shatter`}
        style={{ left: `${f.x}%`, top: `${f.y}%`, ['--d' as string]: `${f.dur}ms`, ['--fz' as string]: `-${Math.round(frozenAt ?? 0)}ms` }}
      >
        <span className="fl-who">
          <Shards text={who} from={900} />
        </span>
        <span className="fl-text">
          <Shards text={head} from={0} />
          {red && parts.length > 1 && (
            <>
              <span className="fl-red">
                <Shards text={parts[1]} from={300} />
              </span>
              <Shards text={tail} from={600} />
            </>
          )}
        </span>
      </div>
    );
  }
  return (
    <div
      className={`fl fl-${f.v} who-${WHO_ID[who] ?? 'x'}${frozen ? ' frozen' : ''}${old ? ' old' : ''}`}
      style={{ left: `${f.x}%`, top: `${f.y}%`, ['--d' as string]: `${f.dur}ms`, ...(frozen ? { ['--fz' as string]: `-${Math.round(frozenAt)}ms` } : {}) }}
    >
      <span className="fl-who">{who}</span>
      <span className="fl-text">
        {parts[0]}
        {red && parts.length > 1 && (
          <>
            <button type="button" className="fl-red" onClick={(e) => onRed(red.id, e.currentTarget.getBoundingClientRect())}>
              <RedWords text={parts[1]} vert={f.v === 'vert'} />
            </button>
            {parts[2]}
          </>
        )}
      </span>
    </div>
  );
}

export interface DebateProps {
  /** どちらの討論か */
  debate: DebateId;
  /** 探索で渡せていないもの（その論点は、赤い言葉なしで流れて、1周したら氷室が言ってしまう） */
  lack?: string[];
  /** 真の探偵になれない探偵（討論1で氷室が言ってしまった・探索で手がかりを渡せていない） */
  out?: Det[];
  /** ゲームの中から呼んだとき: 討論が終わったら（成功も失敗も）、結果の画面の「つぎへ」で呼ぶ */
  onEnd?: (s: GState) => void;
}

/** 討論の画面。開発用の /debate/（main.tsx）と、ゲームの /play/（src/ui/App.tsx）から使う */
export function Debate({ debate, lack = [], out = [], onEnd }: DebateProps) {
  // 配信の画面なので、入るときと出るときは、ブラウン管をつける・消す演出（12/22 本人「YouTube 関係は、画面の中央に消える演出」）
  const [crt, setCrt] = useState<TransState | null>({ kind: 'crt', phase: 'reveal', id: 0 });
  useEffect(() => {
    const t = window.setTimeout(() => setCrt(null), revealMs('crt'));
    return () => window.clearTimeout(t);
  }, []);
  const leave = (then: () => void) => {
    setCrt({ kind: 'crt', phase: 'cover', id: 1 });
    window.setTimeout(then, coverMs('crt'));
  };
  // セーブは、討論の頭から（討論の途中は残せない）。12/22
  useSaveWhere(() => ({
    where:
      debate === 'dn'
        ? '小さな討論「にんじん消失事件」の頭から'
        : debate === 'd0'
        ? '練習の討論「やにかわの推理」の頭から'
        : debate === 'd1'
          ? '討論1「地下の密室」の頭から'
          : DEBATES[debate].final
            ? `最後の討論「${DEBATES[debate].heading}」の頭から`
            : '討論2「やにかわの説を崩す」の頭から',
  }));
  const [ds, setDs] = useState<GState>(() => newGame(lack, debate, out).s);
  const [shown, setShown] = useState<GState>(ds);
  const [queue, setQueue] = useState<Line[]>([]);
  const [seq, setSeq] = useState(0);
  const [li, setLi] = useState(0);
  const [laps, setLaps] = useState(0);
  const [retry, setRetry] = useState(false);
  const [flies, setFlies] = useState<Fly[]>([]);
  const [started, setStarted] = useState(false);
  const [help, setHelp] = useState(false);
  /** 持ち物のメモ（12/24 本人「持ち物メモは欲しいね」）。開いているあいだは、遊び方と同じく、討論の会話を止める */
  const [memo, setMemo] = useState(false);
  /** カットインが出ていくところ（決め台詞の声が終わったあと） */
  const [cutOut, setCutOut] = useState(false);
  /** うしろに出したままの一枚絵（最後の討論で、氷室が笑いながら話すところ） */
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const [chat, setChat] = useState<Chat[]>([]);
  /** 赤い糸。target = 巻きつく赤い言葉の場所（画面の px） */
  const [threads, setThreads] = useState<{ mode: ThreadMode; cue: number; target: Target | null }>({ mode: 'off', cue: 0, target: null });
  /** 正解の言葉を押したセリフ。押した瞬間の形で画面に残し、糸がほどけるまで出しておく */
  const [pinned, setPinned] = useState<{ fly: Fly; at: number; target: Target } | null>(null);
  const dsRef = useRef(ds);
  dsRef.current = ds;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const threadsCue = useRef(0);
  threadsCue.current = threads.cue;
  const seqAtPin = useRef(0);
  /** 人ごとの、いまの立ち絵の差分（faces.ts）。話すたびにその人の顔が変わり、次に話すまでそのまま */
  const [faces, setFaces] = useState<Partial<Record<StageWho, string>>>({});
  const setFace = useCallback((who: string, face: string) => {
    const id = WHO_ID[who];
    if (id) setFaces((f) => (f[id] === face ? f : { ...f, [id]: face }));
  }, []);
  const chatBox = useRef<HTMLDivElement>(null);
  /** アンケートの票の数（コメントが流れるたびに、少しずつふえる） */
  const votes = useRef(21000 + Math.floor(Math.random() * 3000));
  const pushChat = useCallback((items: Chat[]) => setChat((c) => [...c, ...items].slice(-60)), []);
  /** ほめコメントを流すタイマー（画面を出るときに止める） */
  const praiseTimers = useRef<number[]>([]);
  useEffect(() => () => praiseTimers.current.forEach((t) => window.clearTimeout(t)), []);

  const cur = queue[0];
  const busy = queue.length > 0;
  const loop = loopOf(ds);
  /** いまの論点は、渡せていない（赤い言葉なし。1周したら、氷室が言ってしまう） */
  const lost = isLost(ds);
  const giving = started && !busy && !ds.result && ds.awaiting;
  // 遊び方・持ち物の窓を開いているあいだは、会話を止める（閉じると、いまのセリフの頭から）
  const looping = started && !busy && !ds.result && !ds.awaiting && !retry && !help && !memo;
  const stmt: Stmt | undefined = looping && li < loop.length ? loop[li] : undefined;
  const over = !!ds.result && !busy;

  // 会話が終わったら、赤い糸と残したセリフを必ず片づける（「スキップ」で、ほどける行を飛ばしたときも残らないように）。
  // 氷室が渡すものを選んでいるあいだ（ds.awaiting）だけは、巻きついたまま
  useEffect(() => {
    if (busy || ds.awaiting) return;
    setThreads((t) => (t.mode === 'off' ? t : { ...t, mode: 'off' }));
    setPinned(null);
  }, [busy, ds.awaiting]);

  useEffect(() => {
    if (!busy) setShown(ds);
  }, [busy, ds]);

  const act = useCallback((step: Step, nextLi: number) => {
    setDs(step.s);
    setQueue((q) => [...q, ...step.lines]);
    setSeq((n) => n + 1);
    setLi(nextLi);
    setFlies([]);
  }, []);

  // ---- 反応のセリフを1行ずつ
  useEffect(() => {
    if (!cur) return;
    if (cur.comments) pushChat(cur.comments.map((t) => chatOf(t, true)));
    if (cur.sfx) playSfx(cur.sfx);
    else if (cur.kind === 'good') playSfx('good');
    if (cur.bgm) playBgm(cur.bgm, A(''));
    if (cur.backdrop !== undefined) {
      setBackdrop(cur.backdrop || null);
      if (cur.backdrop) markCg(cgKey(cur.backdrop));
    }
    // 最後の討論: このセリフから、流れるコメントの段を変える（独白のあいだは、氷室への反応だけ）
    if (cur.chat !== undefined) maker.setStage(cur.chat);
    // 記録の絵は、タイトルの「記録」の CG として残す（練習の討論の、2階の廊下・4台目のスマホ。src/story/gallery.ts）
    if (cur.kind === 'record' && cur.img) markCg(cgKey(cur.img));
    if (cur.kind === 'bind') {
      setThreads({ mode: 'bind', cue: seq, target: pinnedRef.current?.target ?? null });
      playSfx('bind');
    } else if (cur.kind === 'unbind') {
      setThreads((t) => (t.mode === 'off' ? t : { ...t, mode: 'unbind' }));
      playSfx('unbind');
      // 糸がほどけて、セリフが砕け散るのは、カットインの後ろで最後まで続ける
      const c = seq;
      window.setTimeout(() => {
        setThreads((t) => (t.cue === threadsCue.current && t.mode === 'unbind' ? { ...t, mode: 'off' } : t));
        setPinned((p) => (seqAtPin.current <= c ? null : p));
      }, bySpeed(1100));
    }
    // 練習の討論: やにかわが当てた瞬間、太字のほめコメントが20個くらいと、赤スパが5個、どっと流れる（12/22 本人）
    if (cur.kind === 'cutin' && debateOf(dsRef.current).practice) {
      const round = debateOf(dsRef.current).rounds.findIndex((r) => r.cutin === cur.text);
      for (let i = 0; i < 20; i++)
        praiseTimers.current.push(window.setTimeout(() => pushChat([{ id: ++chatId, text: maker.praise(round), user: maker.user(), praise: true }]), 150 + i * 110 + Math.random() * 60));
      for (let j = 0; j < 5; j++)
        praiseTimers.current.push(
          window.setTimeout(() => {
            const sc = maker.praiseSc();
            pushChat([{ id: ++chatId, text: sc.text, user: maker.user(), sc: { yen: sc.yen, tier: sc.tier } }]);
          }, 350 + j * 430 + Math.random() * 120),
        );
    }
    // 立ち絵の差分。カットインのときは、まわりも反応する（やにかわは動揺、ほかの探偵はおどろく）
    if (cur.kind === 'cutin') {
      setFaces((f) => {
        const n: Partial<Record<StageWho, string>> = { ...f, yanikawa: 'shaken' };
        for (const d of ['kiryu', 'kamishiro'] as const) if (d !== WHO_ID[cur.who]) n[d] = 'surprise';
        // 練習の討論では、やにかわが気づく（得意げに指さす）。黒田はあせる
        if (WHO_ID[cur.who] === 'yanikawa') n.kuroda = 'panic';
        const fs = FACES[WHO_ID[cur.who]] ?? [];
        // 氷室のカットイン（最後の討論）では、氷室はあせり顔のまま
        n[WHO_ID[cur.who]] = fs.includes('explain') ? 'explain' : fs.includes('point') ? 'point' : fs.includes('sharp') ? 'sharp' : 'tense';
        if (cur.trio) for (const d of ['kiryu', 'kamishiro'] as const) n[d] = 'explain';
        return n;
      });
    } else if (cur.who && cur.kind !== 'sys' && cur.kind !== 'bind' && cur.kind !== 'unbind' && cur.kind !== 'record' && cur.kind !== 'crack') {
      setFace(cur.kind === 'inner' ? '氷室' : cur.who, faceOf(cur.kind === 'inner' ? '氷室' : cur.who, cur.text, { kind: cur.kind }));
    }
    const silent = cur.kind === 'sys' || cur.kind === 'crack' || cur.kind === 'record' || cur.kind === 'bind' || cur.kind === 'unbind';
    const voiced = !silent;
    const who = cur.kind === 'inner' ? '氷室' : cur.who;
    const kind = cur.kind;
    let outTimer = 0;
    // 声がまだ無いセリフは、文の長さぶん待つ（声を作る前に、文を見てもらうとき。12/23）
    const voicedMs = VOICES.has(voiceKey(who, cur.text)) ? 900 : lineMs(cur.text);
    const stop = waitLine(voiced ? who : '', cur.text, kind === 'cutin' ? 2000 : kind === 'lost' ? lineMs(cur.text, kind) : voiced ? voicedMs : lineMs(cur.text, kind), () => {
      // 巻ききったら、そのまま（論点1では、渡すものを選ぶあいだも巻かれている）。ほどけたら、消す
      if (kind === 'bind') setThreads((t) => ({ ...t, mode: 'hold' }));
      // カットインは、決め台詞の声が終わるまで出したまま。終わってから出ていく（12/22 本人。動きは debate.css の .dg-cutin.out）
      if (kind === 'cutin') {
        setCutOut(true);
        outTimer = window.setTimeout(() => {
          setCutOut(false);
          setQueue((q) => q.slice(1));
          setSeq((n) => n + 1);
        }, CUTIN_OUT_MS);
        return;
      }
      setQueue((q) => q.slice(1));
      setSeq((n) => n + 1);
    });
    return () => {
      stop();
      window.clearTimeout(outTimer);
      setCutOut(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, !!cur]);

  // ---- 討論の会話を流す。1周したら止まって、氷室のチャットの窓
  useEffect(() => {
    if (!looping) return;
    if (li >= loop.length) {
      // 押すところのない語り（最後の討論で、氷室がぜんぶ話す）: 1周したら、次へ
      if (current(dsRef.current).mode === 'speech') {
        act(lapEnd(dsRef.current), 0);
        return;
      }
      // 渡せていない論点: もう一度はなく、氷室が言ってしまって、次の論点へ
      if (isLost(dsRef.current)) {
        act(lapEnd(dsRef.current), 0);
        setLaps((n) => n + 1);
        return;
      }
      const step = lapEnd(dsRef.current);
      setDs(step.s);
      if (step.lines.length) setQueue((q) => [...q, ...step.lines]);
      setRetry(true);
      setLaps((n) => n + 1);
      return;
    }
    const s = loop[li];
    const hasRed = !!s.red && !isLost(dsRef.current);
    if (s.comments) pushChat(s.comments.map((t) => chatOf(t, true)));
    setFace(s.who, faceOf(s.who, s.text, { red: hasRed }));
    // 流れる文字の出ている時間（--d）も、速さで短くする
    const dur = (lineMs(s.text) + (hasRed ? 1200 : 0)) / speedNow();
    const n = ds.round * 100 + li + laps * 7;
    const v = VARIANTS[Math.floor(hash(n) * VARIANTS.length)];
    const fly: Fly = {
      id: ++flyId,
      stmt: s,
      v,
      // 左上の情報（LIVE・論点の1行）と重ならないように、画面の上から16%より下にだけ出す
      // ひとつ前のセリフ（うすく残す）と重ならないように、横書きは上の段と下の段に交互に出す
      // 縦書きは、何列にもなっても、出す場所（コメント欄の手前まで）からはみ出さないように、左寄りに出す
      x: v === 'vert' ? 8 + hash(n + 1) * 56 : 4 + hash(n + 1) * 24,
      y: v === 'vert' ? 16 : (li + laps) % 2 ? 38 + hash(n + 2) * 14 : 17 + hash(n + 2) * 12,
      dur: dur + bySpeed(2600),
      born: performance.now(),
    };
    // 最後の討論の独白（押すところのない語り）は、長い文を2回に分けて出す。声は1つのまま、後半にさしかかったら後半を出す
    const parts = current(dsRef.current).mode === 'speech' && !hasRed ? splitLong(s.text) : null;
    if (parts) {
      fly.stmt = { ...s, text: parts[0] };
      fly.dur = (lineMs(parts[0]) + lineMs(parts[1])) / speedNow() + bySpeed(2600);
    }
    // ひとつ前のセリフまでだけ残す（12/21 本人「1個前までしか表示しなくていい、薄く」）
    setFlies((fs) => [...fs.slice(-1), fly]);
    let second = 0;
    const showSecond = () => {
      if (!parts || second) return;
      second = 1;
      const m = n + 37;
      const v2 = VARIANTS[Math.floor(hash(m) * VARIANTS.length)];
      // 前半とかさならないように、横書きは前半と反対の段に出す
      const fly2: Fly = {
        id: ++flyId,
        stmt: { ...s, text: parts[1] },
        v: v2,
        x: v2 === 'vert' ? 8 + hash(m + 1) * 56 : 4 + hash(m + 1) * 24,
        y: v2 === 'vert' ? 16 : (li + laps + 1) % 2 ? 38 + hash(m + 2) * 14 : 17 + hash(m + 2) * 12,
        dur: lineMs(parts[1]) / speedNow() + bySpeed(2600),
        born: performance.now(),
      };
      setFlies((fs) => [...fs.slice(-1), fly2]);
    };
    // 声がないとき（まだ作っていない声）は、前半の文字数ぶんの時間で、後半へ
    const ratio = parts ? [...parts[0]].length / [...s.text].length : 0;
    let fallback = 0;
    const stop = waitLine(
      s.who,
      s.text,
      VOICES.has(voiceKey(s.who, s.text)) ? 900 + (hasRed ? 1200 : 0) : dur * speedNow(),
      () => {
        showSecond();
        setLi(li + 1);
        setSeq((k) => k + 1);
      },
      (a) => {
        if (!parts) return;
        if (!a) {
          fallback = window.setTimeout(showSecond, bySpeed((600 + [...s.text].length * 110) * ratio));
          return;
        }
        // 声の、前半の文字数の割合のところで、後半を出す
        a.ontimeupdate = () => {
          if (a.duration && a.currentTime >= a.duration * ratio) {
            a.ontimeupdate = null;
            showSecond();
          }
        };
      },
    );
    return () => {
      stop();
      window.clearTimeout(fallback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looping, li, ds.round]);

  useEffect(() => {
    if (!started) return;
    let alive = true;
    let timer = 0;
    // 速く、たくさん（ときどき、いっきに2〜3件）
    const tick = () => {
      if (!alive) return;
      const n = Math.random() < 0.22 ? 2 + Math.floor(Math.random() * 2) : 1;
      votes.current += 2 + Math.floor(Math.random() * 24);
      pushChat(Array.from({ length: n }, () => chatterOf(dsRef.current.op)));
      timer = window.setTimeout(tick, 220 + Math.random() * 520);
    };
    timer = window.setTimeout(tick, 600);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [started, pushChat]);

  // 最後の討論: 論点が進むと、流れるコメントも変わる（12/23 本人「コメントもそれに合わせて、変わっていく感じで」）
  useEffect(() => {
    const n = debateOf(ds).chatStages?.[ds.round];
    if (n !== undefined) maker.setStage(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debate, ds.round]);
  // 最後の討論は、結果の画面を出さずに、そのまま紙芝居へ（12/23 本人「湊さんを見に行こうから紙芝居」）
  useEffect(() => {
    if (!over || !(debateOf(ds).final || debateOf(ds).mini) || !onEnd) return;
    const t = window.setTimeout(() => leave(() => onEnd(ds)), 1400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  // コメントは、いつも出す（12/21 本人「右のコメントは色々被っていいので、常に出しといて」）。下の赤い言葉は押せるように、コメント欄はクリックを通す
  // 小さな討論（夕食。配信していない時間）は、コメント欄・アンケートを出さない
  const showChat = started && !debateOf(ds).mini;
  useEffect(() => {
    const el = chatBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, showChat]);

  const begin = useCallback(() => {
    const g = newGame(lack, debate, out);
    setDs(g.s);
    setShown(g.s);
    setQueue(g.lines);
    setSeq((n) => n + 1);
    setLi(0);
    setLaps(0);
    setRetry(false);
    setFlies([]);
    setChat([]);
    maker = chatMaker(debate === 'd0' ? 'practice' : DEBATES[debate].final ? 'final' : 'main');
    setBackdrop(null);
    setThreads({ mode: 'off', cue: 0, target: null });
    setPinned(null);
    setFaces({});
    setStarted(true);
    setHelp(false);
    // 練習の討論は、1章のやにかわの推理の曲のまま（紙芝居の 1章 ページ42 から鳴っていた曲）
    playBgm(DEBATES[debate].bgm ?? (debate === 'd0' ? 'yanikawa-theory' : debate === 'd1' ? 'debate-1' : 'debate-2'), A(''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debate]);
  useEffect(
    () => () => {
      stopVoice();
      // BGM は止めない（次の画面が、自分の曲に切りかえる）
    },
    [],
  );

  // ---- 手
  const onRed = (id: string, rect?: DOMRect) => {
    if (!looping) return;
    const step = clickRed(ds, id);
    // 討論の前に、アイテムを渡せていなかった（何も起きない）
    if (step.s === ds && step.lines.length === 0) return;
    stopVoice();
    if (step.s.logs[ds.round].misses > ds.logs[ds.round].misses) playSfx('miss');
    if (step.lines.some((l) => l.kind === 'bind')) {
      // 正解: 押したセリフを、押した瞬間の形で残す（赤い糸は、その赤い言葉に巻きつく）
      const fly = [...flies].reverse().find((f) => f.stmt.red?.id === id);
      const r = rect ?? document.querySelector('.dg-flow .fl-red')?.getBoundingClientRect();
      if (fly && r) {
        const p = { fly, at: performance.now() - fly.born, target: { x: r.x, y: r.y, w: r.width, h: r.height } };
        pinnedRef.current = p;
        seqAtPin.current = seq;
        setPinned(p);
      } else {
        pinnedRef.current = null;
        setPinned(null);
      }
    }
    act(step, step.s.round === ds.round ? li + 1 : 0);
  };
  const onGive = (card: string) => {
    if (!giving) return;
    const step = give(ds, card);
    if (step.s.logs[ds.round].misses > ds.logs[ds.round].misses) playSfx('miss');
    act(step, step.s.round === ds.round ? li : 0);
  };
  useEffect(() => {
    if (!retry || busy || ds.result) return;
    const rt = retryOf(ds);
    let stop = waitLine(rt.who, rt.text[0], 600, () => {
      stop = waitLine(rt.who, rt.text[1], 600, () => undefined);
    });
    return () => {
      stop();
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry, busy]);

  const onRetry = () => {
    stopVoice();
    setRetry(false);
    setLi(0);
    setFlies([]);
    setSeq((n) => n + 1);
  };

  const onRedRef = useRef(onRed);
  onRedRef.current = onRed;
  useEffect(() => {
    (window as unknown as { __debate: unknown }).__debate = {
      state: () => dsRef.current,
      click: (id: string) => {
        const el = [...document.querySelectorAll<HTMLElement>('.dg-flow .fl-red')].pop();
        onRedRef.current(id, el?.getBoundingClientRect());
      },
      give: (card: string) => act(give(dsRef.current, card), 0),
      retry: onRetry,
      flush: () => {
        setQueue([]);
        setSeq((n) => n + 1);
      },
      // 開発用: いまの会話を、最後まで流したことにする（最後の討論の語りを、とばして見るとき）
      endLoop: () => setLi(loopOf(dsRef.current).length),
      // 開発用: 最後の討論の独白（語り）の頭へ飛ぶ（12/23 長い文を2回に分けたのを見るとき）
      speech: () => {
        const r = debateOf(dsRef.current).rounds.findIndex((x) => x.mode === 'speech');
        if (r < 0) return;
        const s2 = { ...dsRef.current, round: r, result: null };
        setDs(s2);
        setShown(s2);
        setQueue([]);
        setRetry(false);
        setLi(0);
        setSeq((n) => n + 1);
      },
      start: begin,
    };
  });

  // ---- 舞台にわたすもの
  const speakerName = cur
      ? cur.kind === 'inner'
        ? '氷室'
        : ['sys', 'record', 'crack'].includes(cur.kind ?? '')
          ? ''
          : cur.who
      : (stmt?.who ?? (giving ? NAME[current(ds).by] : ''));
  const speaker: StageWho | null = WHO_ID[speakerName] ?? null;
  const tone: Tone = cur ? toneOf(cur) : stmt ? (stmt.red && !lost ? 'claim' : 'say') : giving ? 'say' : 'idle';
  const camCue = seq * 100 + li;

  const cutWho = cur?.kind === 'cutin' ? WHO_ID[cur.who] : undefined;

  return (
    <div className={`dg${giving ? ' giving' : ''}${retry || busy ? ' still' : ''}`}>
      <Stage3D speaker={speaker} cue={camCue} tone={tone} faces={faces} cast={debateOf(ds).cast} />
      {backdrop && (
        <div className="dg-backdrop">
          <img src={A(backdrop)} alt="" />
        </div>
      )}
      <EdgeBlur />
      <div className={`dg-tint tone-${tone}`} />

      {/* ================= 流れる文字（討論のセリフ） */}
      <div className="dg-flow">
        {flies.map((f, i) => (
          <FlyText key={f.id} f={f} onRed={onRed} plain={lost} old={i < flies.length - 1} />
        ))}
      </div>

      {/* ================= 正解の言葉を押したセリフ（出たまま）と、それに巻きつく赤い糸 */}
      <div className={`dg-dim${threads.mode === 'bind' || threads.mode === 'hold' ? ' on' : ''}`} />
      {pinned && (
        <div className={`dg-pin${threads.mode === 'unbind' ? ' breaking' : ''}`}>
          <FlyText f={pinned.fly} frozenAt={pinned.at} onRed={() => undefined} shatter={threads.mode === 'unbind'} />
        </div>
      )}
      <RedThreads mode={threads.mode} cue={threads.cue} target={threads.target} />

      {/* ================= 左上。LIVE と時刻の枠に、論点（何番目か・まちがえてよい回数）を入れる。
          「やにかわの配信まで」と残り時間は出さない（12/21 本人「おかしいのでやめて。その枠に論点入れるとおしゃれ。のこり時間いらん」）。
          論点の見出しも出さない（正解の赤い言葉と同じ文で、答えになってしまう。結果の画面にだけ出す） */}
      <div className="dg-hud">
        <div className="dg-live">
          {!debateOf(shown).mini && <span className="dg-live-tag">● LIVE</span>}
          <b>{clockText(shown.t, debateOf(shown).start)}</b>
          {!shown.result && current(shown).mode !== 'speech' && (
            <span className="dg-round" key={shown.round}>
              <small>論点</small>
              <strong>
                {roundNo(shown)}
                <em>/ {roundTotal(shown)}</em>
              </strong>
              {/* 練習の討論・最後の討論は、まちがえても終わらないので、まちがえてよい回数は出さない */}
              {!noFail(debateOf(shown)) && (
                <span className="dg-tries" title="この論点で、間違えてよい回数">
                  {Array.from({ length: SAFE_MISS }, (_, i) => (
                    <i key={i} className={i < SAFE_MISS - shown.misses ? 'on' : ''} />
                  ))}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
      <button type="button" className="dg-help" onClick={() => setHelp(true)}>
        遊び方
      </button>
      <button type="button" className="dg-help dg-memo-btn" data-sfx="open" onClick={() => setMemo(true)}>
        持ち物
      </button>

      {/* ================= 右はし: コメント（いつも出す。渡すものを選ぶ窓は、この上に出る） */}
      {showChat && (
        <aside className="dg-chat">
          {/* 視聴者アンケート（YouTube のライブのアンケート風。12/21 本人「黒田が犯人とかをアンケート風に」）。
              思う = 黒田派＋やにかわファン、まだわからない = わからない人＋証拠を出せという人、スタッフがあやしい = 氷室を見ている人 */}
          <div className="dg-poll">
            <div className="dg-poll-k">
              <i />
              アンケート
            </div>
            <b className="dg-poll-q">{toKanji(pollOf(shown).q)}</b>
            {pollOf(shown)
              .opts.map((o) => [o.label, o.keys.reduce((a, k) => a + shown.op[k], 0), o.cls] as const)
              .map(([label, pct, k], _, all) => (
              <div key={k} className={`dg-poll-o ${k}${pct === Math.max(...all.map((x) => x[1])) ? ' top' : ''}`}>
                <i style={{ width: `${pct}%` }} />
                <span>{toKanji(label)}</span>
                <strong>{pct}%</strong>
              </div>
            ))}
            <small className="dg-poll-n">{votes.current.toLocaleString()} 票</small>
          </div>
          <div className="dg-msgs" ref={chatBox}>
            {chat.map((c) =>
              c.sc ? (
                <div key={c.id} className={`dg-sc ${c.sc.tier}`}>
                  <div className="dg-sc-head">
                    <b>{c.user}</b>
                    <strong>¥{c.sc.yen.toLocaleString()}</strong>
                  </div>
                  <span>{toKanji(c.text)}</span>
                </div>
              ) : (
                <div key={c.id} className={`dg-m${c.burst ? ' burst' : ''}${c.praise ? ' praise' : ''}`}>
                  <b>{c.user}</b>
                  <span>{toKanji(c.text)}</span>
                </div>
              ),
            )}
          </div>
        </aside>
      )}

      {/* ================= 氷室の論点: 渡すものを選ぶ（右） */}
      {giving && (
        <aside className="dg-give">
          <small className="dg-give-k">{NAME[current(ds).by]}に、何を見せる？</small>
          {/* 何に答えるのかを、パネルの中にも出す（12/22 本人のテストの人「右の選択肢が、真ん中の質問にかぶって、何を聞かれたか見づらい」） */}
          {(() => {
            const r = current(ds);
            const claim = r.loop.find((s) => s.red?.weak);
            const ask = r.lead?.filter((l) => l.who === NAME[r.by]).at(-1);
            return (
              <div className="dg-give-q">
                {claim && (
                  <p>
                    <small>{claim.who}</small>「{toKanji(claim.text)}」
                  </p>
                )}
                {ask && (
                  <p>
                    <small>{ask.who}</small>「{toKanji(ask.text)}」
                  </p>
                )}
              </div>
            );
          })()}
          {!debateOf(ds).practice && (
            <p className="dg-give-tries">
              間違えてよいのは、あと <b>{Math.max(0, SAFE_MISS - ds.misses)}</b> 回
            </p>
          )}
          <div className="dg-give-items">
            {ds.hand.map((id) => {
              const c = CARDS[id];
              return (
                <button type="button" key={id} className="dg-gi" onClick={() => onGive(id)}>
                  {c.img && <img src={A(c.img)} alt="" />}
                  <span>
                    <b>{toKanji(c.title)}</b>
                    <small>{toKanji(c.text)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* ================= 1周しても、だれも気づかなかった */}
      {retry && !busy && !ds.result && (
        <button type="button" className="dg-retry" onClick={onRetry}>
          <img src={A(`sprite/${retryOf(ds).sprite}.webp`)} alt="" />
          <span>
            <small>{retryOf(ds).who}</small>
            {retryOf(ds).text.map((t) => (
              <b key={t}>{toKanji(t)}</b>
            ))}
            <em>押すと、討論をもう一度</em>
          </span>
        </button>
      )}

      {/* ================= カットイン・記録・くずれた */}
      {cur?.kind === 'cutin' && cutWho && (
        <div className={`dg-cutin who-${cutWho}${cur.trio ? ' trio' : ''}${cutOut ? ' out' : ''}`} key={`ci${seq}`}>
          <div className="dg-cutin-band" />
          {/* 決定撃は3人（最後の討論）。笑う氷室など、絵を変えるときは Line の img */}
          {cur.trio ? (
            (['kiryu', 'kamishiro', 'tsukishiro'] as const).map((w, i) => <img key={w} className={`ci-trio ci-trio-${i}`} src={A(`sprite/${w}-cutin.webp`)} alt="" />)
          ) : (
            <img src={A(cur.img ?? `sprite/${cutWho}-cutin.webp`)} alt="" />
          )}
          <div className="dg-cutin-text">
            <b style={{ ['--n' as string]: [...toKanji(cur.text)].length }}>{toKanji(cur.text)}</b>
          </div>
        </div>
      )}
      {cur?.kind === 'record' && (
        <div className="dg-rec" key={seq}>
          <img src={A(cur.img ?? '')} alt="" />
          <span className="dg-rec-tag">REC</span>
          {cur.stamp && <span className="dg-rec-stamp">{cur.stamp}</span>}
        </div>
      )}
      {/* 渡せていない論点の始まり（12/21 本人「最初に特別演出として、誰も気づいていない話だ。私がいうしかない」）。押すと次へ */}
      {cur?.kind === 'lost' && (
        <div
          className="dg-lost"
          key={`l${seq}`}
          onClick={() => {
            stopVoice();
            setQueue((q) => q.slice(1));
            setSeq((n) => n + 1);
          }}
        >
          <div className="dg-lost-in">
            <img src={A('sprite/himuro-tense.webp')} alt="" />
            <div className="dg-lost-text">
              <small>氷室</small>
              {toKanji(cur.text).split('。').map((t, i, a) => (
                <b key={i} style={{ ['--i' as string]: i }}>
                  {t}
                  {i < a.length - 1 ? '。' : ''}
                </b>
              ))}
            </div>
          </div>
        </div>
      )}
      {cur?.kind === 'crack' && (
        <div className="dg-crack" key={`c${seq}`}>
          <span>崩れた</span>
        </div>
      )}

      {/* ================= 会話の箱（討論のあいまの反応だけ） */}
      {cur && cur.kind !== 'cutin' && cur.kind !== 'bind' && cur.kind !== 'unbind' && cur.kind !== 'lost' && (
        <div
          className={`dg-box${cur.kind ? ` ${cur.kind}` : ''}`}
          onClick={() => {
            stopVoice();
            setQueue((q) => q.slice(1));
            setSeq((n) => n + 1);
          }}
        >
          {cur.kind === 'inner' ? (
            <span className="dg-who inner">氷室（心の声）</span>
          ) : cur.kind === 'record' ? (
            <span className="dg-who rec">記録</span>
          ) : cur.who ? (
            <span className="dg-who">{cur.who}</span>
          ) : null}
          <p className={`dg-text${!cur.who && cur.kind !== 'inner' ? ' narr' : ''}`}>
            {cur.hl && cur.text.includes(cur.hl) ? (
              (() => {
                const [a, b, c] = splitKanji(cur.text, cur.hl);
                return (
                  <>
                    {a}
                    <em>{b}</em>
                    {c}
                  </>
                );
              })()
            ) : (
              toKanji(cur.text)
            )}
            <span className="dg-next">▼</span>
          </p>
          <button
            type="button"
            className="dg-skip"
            onClick={(e) => {
              e.stopPropagation();
              stopVoice();
              setQueue([]);
              setSeq((n) => n + 1);
            }}
          >
            スキップ
          </button>
        </div>
      )}

      <GameFrame />
      <BaseEmblem />

      {(help || !started) && (
        <div className="db-modal">
          <div className="db-panel db-intro">
            <small className="db-kicker">{toKanji(debateOf(ds).kicker)}</small>
            <h2>{toKanji(debateOf(ds).heading)}</h2>
            {/* 12/22 本人「開始前の説明をわかりやすく」（テストの人: 赤い言葉は、まちがいを押すのか合っているのを押すのか／手がかりが無い論点で勝手に話が進むのがわからない） */}
            {debateOf(ds).mini ? (
              // 小さな討論「にんじん消失事件」（12/25。1章の夕食。ゲームではじめての討論なので、本編の遊び方をそのまま短く）
              <ul>
                <li>
                  <b>みんなの話の、手がかりと食い違う言葉を押す。</b>
                  みんなの話が、画面に流れる。押せるのは、赤い糸が巻きついた言葉。あやしいだけの言葉や、本当のことを言っているだけの言葉も混ざっている。
                </li>
                <li>
                  <b>私は、答えを言えない。</b>
                  正しい言葉を押すと、その手がかりを持っている探偵が、自分で気づいてくれる。手がかりは「持ち物」で見られる。
                </li>
                <li>
                  <b>間違えても、終わらない。</b>
                  1周して分からなければ、右の窓を押すと、もう一度話してもらえる。
                </li>
              </ul>
            ) : debateOf(ds).final ? (
              // 最後の討論（12/23 本人「最後は氷室はちゃんと言い訳するけど、持ってるはずのアイテムで論破する」）
              <ul>
                <li>
                  {/* 12/24 本人「A 説明のほうを直すでいこう」: はずれには氷室の崩せないうそも混ざるので、「本当のことだけ」と書かない */}
                  <b>私の言い訳の、探偵が崩せる「うそ」を押す。</b>
                  私は、言い訳をする。押せるのは、赤い糸が巻きついた言葉。うそは、いくつもある。崩せるのは、探偵が手がかりを持っているうそだけ。押すと、その探偵が、うそを崩す。手がかりは「持ち物」で見られる。
                </li>
                <li>
                  <b>間違えても、終わらない。</b>
                  1周して分からなければ、右の窓を押すと、私がもう一度、言い訳をする。
                </li>
              </ul>
            ) : debateOf(ds).practice ? (
              // 練習の討論（12/22 本人が文を直して、本編に入れた。プレイヤーは氷室のまま、やにかわの推理を手伝う）
              <ul>
                <li>
                  <b>みんなの話の「怪しい」言葉を押す。</b>
                  みんなの話が、画面に流れる。押せるのは、赤い糸が巻きついた言葉。おかしいところ・気になるところを押す。本当のことを言っているだけの言葉も混ざっている。
                </li>
                <li>
                  <b>やにかわに記録を頼まれたら、手持ちから1つ見せる。</b>
                  合う記録を見せると、やにかわが推理して、その話が崩れる。押すだけで、やにかわが自分で気づく論点もある。
                </li>
                <li>
                  <b>間違えても、時間が過ぎても、終わらない。</b>
                  1周して分からなければ、右の窓を押すと、やにかわがもう一度話させる。
                </li>
              </ul>
            ) : (
            <ul>
              <li>
                {/* 12/24 本人「A 説明のほうを直すでいこう」: はずれには、やにかわのあやしい主張も混ざるので、「本当のことだけ」と書かない */}
                <b>やにかわの話の、手がかりと食い違う言葉を押す。</b>
                押せるのは、赤い糸が巻きついた言葉。あやしい言葉は、いくつもある。正解は、探偵の手がかり（最初の論点は、私の手持ち）と、はっきり食い違う言葉だけ。正しければ、探偵が自分で気づいて言ってくれる。手がかりは「持ち物」で見られる。
              </li>
              <li>
                <b>探偵は、探索で手に入れた手がかりで気づく。</b>
                私が手持ちから渡すのは、最初の論点だけ。
              </li>
              <li>
                <b>手がかりを持っていない論点は、糸が巻きついた言葉が出ない。</b>
                会話が1周すると、私が答えを言ってしまう（その探偵は、自分で気づけなかったことになる）。
              </li>
              <li>
                <b>間違えてよいのは、1つの論点につき{SAFE_MISS}回まで。</b>
                {MAX_MISS}回目は、私が言ってしまう。1周しても気づけないときは、右の窓を押すと、もう一度話してもらえる。
              </li>
            </ul>
            )}
            <p className="db-intro-goal">{toKanji(debateOf(ds).goal)}</p>
            <button type="button" className="db-go" onClick={started ? () => setHelp(false) : begin}>
              {started ? '戻る' : '始める'}
            </button>
          </div>
        </div>
      )}
      {memo && <ItemsMemo s={ds} onClose={() => setMemo(false)} />}
      {over && !((debateOf(ds).final || debateOf(ds).mini) && onEnd) && <Result s={ds} onRetry={begin} onNext={onEnd ? () => leave(() => onEnd(ds)) : undefined} />}
      <TransitionLayer t={crt} />
    </div>
  );
}

/**
 * 持ち物のメモ（12/24 本人「持ち物メモは欲しいね」）: わたしの手持ち・探偵が持っている手がかり・討論で出たもの（渡した・出てきた記録）。
 * 書くのはカードの名前と中身だけ（どの論点に使うかは書かない）
 */
function ItemsMemo({ s, onClose }: { s: GState; onClose: () => void }) {
  const dets = (['kiryu', 'kamishiro', 'tsukishiro'] as const).filter((d) => s.held[d]?.length);
  const card = (id: string) => {
    const c = CARDS[id];
    if (!c) return null;
    return (
      <li key={id}>
        {c.img && <img src={A(c.img)} alt="" />}
        <div>
          <b>{toKanji(c.title)}</b>
          <p>{toKanji(c.text)}</p>
        </div>
      </li>
    );
  };
  return (
    <div className="db-modal" onClick={onClose}>
      <div className="db-panel db-memo" onClick={(e) => e.stopPropagation()}>
        <small className="db-kicker">メモ</small>
        <h2>持ち物</h2>
        {s.hand.length > 0 && (
          <>
            <h3>わたしの手持ち</h3>
            <ul>{s.hand.map(card)}</ul>
          </>
        )}
        {dets.map((d) => (
          <section key={d}>
            <h3>{NAME[d]}が持っている手がかり</h3>
            <ul>{s.held[d].map(card)}</ul>
          </section>
        ))}
        {s.table.length > 0 && (
          <>
            <h3>討論で出たもの</h3>
            <ul className="db-memo-used">{s.table.map(card)}</ul>
          </>
        )}
        {s.hand.length + dets.length + s.table.length === 0 && <p className="db-r-note">まだ、何も持っていない。</p>}
        <button type="button" className="db-go" data-sfx="back" onClick={onClose}>
          戻る
        </button>
      </div>
    </div>
  );
}

function Result({ s, onRetry, onNext }: { s: GState; onRetry: () => void; onNext?: () => void }) {
  const d = debateOf(s);
  const win = s.result === 'win';
  const end = d.start + d.deadline;
  const at = `${Math.floor(end / 60) % 24}時${end % 60 ? `${end % 60}分` : ''}`;
  const title = win
    ? d.final
      ? '氷室の言い訳は、ぜんぶ、くずれた'
      : s.debate === 'd0'
      ? '黒田が、覆面の人だった'
      : s.debate === 'd1'
      ? '「扉から入れて、閉めただけ」は、くずれた'
      : 'やにかわの説は、くずれた'
    : s.result === 'time'
      ? `${at}。${s.debate === 'd1' ? 'やにかわさんが、配信でまとめた' : 'まとめの配信が始まった'}`
      : '説はくずれた。でも、だれも気づいていない';
  const NAMES: Record<string, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' };
  const note = d.practice
    ? 'でも、黒田さんは「ふりをしただけ」と言っている。'
    : s.result === 'time'
      ? '間に合わなかった。黒田さんは、朝7時に引きわたされる。'
      : s.result === 'weak'
        ? '自分の目で気づいた探偵が、1人もいない。探偵たちは、わたしを見ていただけだった。'
        : s.grown
          ? `自分の目で気づいた探偵: ${s.grown.map((g) => NAMES[g]).join('・')}`
          : solvedBy(s) === d.rounds.length
            ? `${counted(s).length}つとも、探偵たちが自分の口で崩した。`
            : 'いくつかは、わたしが言ってしまった。';
  return (
    <div className="db-modal">
      <div className={`db-panel db-result ${win ? 'win' : 'lose'}`}>
        <small className="db-kicker">{d.practice ? '練習終わり' : win ? '成功' : '失敗'}</small>
        <h2>{toKanji(title)}</h2>
        <p className="db-r-note">{toKanji(note)}</p>
        <ol className="db-r-chain">
          {d.rounds.map((r, i) => {
            const l = s.logs[i];
            // 語り（最後の討論で、氷室がぜんぶ話すところ）は、論点ではないので出さない
            if (r.mode === 'speech') return null;
            const ok = l.via && l.via !== 'told';
            return (
              <li key={r.id} className={ok ? 'got' : 'miss'}>
                <b>「{toKanji(r.title)}」</b>
                <small>
                  {toKanji(ok ? `${NAME[r.by]}が気づいた：${r.label ?? insight(r.insight)?.label ?? ''}` : l.via === 'told' ? 'わたしが言ってしまった' : 'たどりつけなかった')}
                  {l.misses > 0 && `（間違い${l.misses}）`}
                </small>
              </li>
            );
          })}
        </ol>
        {onNext ? (
          <button type="button" className="db-go" onClick={onNext}>
            次へ
          </button>
        ) : (
          <button type="button" className="db-go" onClick={onRetry}>
            もう一度
          </button>
        )}
      </div>
    </div>
  );
}
