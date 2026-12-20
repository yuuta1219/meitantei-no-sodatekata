/**
 * 討論パートの試作（12/21 本人: 「やにかわの黒田犯人説を崩す一つの討論パートを、5〜10分で遊べるプロトタイプとして」）。
 * 開発サーバーの /debate/ で開く（本番には出ない。PC だけ）。いまのリビングの画面（src/ui/Hub.tsx）と /live/ には、さわっていない。
 *
 * 画面（12/21 本人）:
 * - 配信の画面そのものを全画面で。外枠はシナリオ編と同じ（src/ui/Frame.tsx の GameFrame・EdgeBlur・BaseEmblem）
 * - まん中は three.js の舞台（Stage3D.tsx）。話す人へカメラが回りこむ
 * - コメントだけ、背景を半透明にして右はしに。赤い言葉を押すと、そこが止めたときのパネルに入れかわる
 * - 下は、シナリオ編と同じ形の会話の箱。いちばん下に、すけた手持ちの帯（止めたときは、ここから1つ選ぶ）
 * - 「超シンプルに」: 赤い言葉を押す → 手持ちを1つ選んで「見せる」か「指摘だけ」。それだけ
 *
 * 決まりは rounds.ts。開発用: window.__debate（state / show / point / open / flush / start）
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BaseEmblem, EdgeBlur, GameFrame } from '../ui/Frame';
import { CARDS, CHATTER, NAME, type Line, type Op } from './data';
import { COST, MAX_MISS, ROUNDS, clockText, current, insight, lap, loopOf, newGame, point, redOf, show, solvedBy, type GState, type Red, type Step, type Stmt } from './rounds';
import Stage3D, { type StageWho, type Tone } from './Stage3D';
import './debate.css';

const A = (p: string) => `../${p}`;
const KIND_LABEL: Record<string, string> = { evidence: '証拠', record: '記録', word: '発言', reason: '推理' };
const OP_KEYS: (keyof Op)[] = ['kuroda', 'fan', 'unsure', 'evidence', 'himuro'];
const WHO_ID: Record<string, StageWho> = { 氷室: 'himuro', 霧生: 'kiryu', 雨宮: 'kamishiro', 月城: 'tsukishiro', やにかわ: 'yanikawa' };

// ---------------------------------------------------------------- コメント
interface Chat {
  id: number;
  text: string;
  user: string;
  burst?: boolean;
}
let chatId = 0;
const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const USERS = ['たぬき寝入り', 'user-8k2qz', '夜ふかし部', 'ミナト民', 'みかん箱', 'ねこじゃらし', '考察班', '名無しの視聴者', 'ゆうれい部員', 'ぺんぎん', '終電のがした', 'かもめ', '切り抜き職人', '眠れない人', 'ソースおじさん', 'うさぎ好き'];
function weighted(op: Op): keyof Op {
  let r = Math.random() * 100;
  for (const k of OP_KEYS) {
    r -= op[k];
    if (r <= 0) return k;
  }
  return 'unsure';
}
const chatOf = (text: string, burst = false): Chat => ({ id: ++chatId, text, user: rand(USERS), burst });

function playSfx(name: string) {
  try {
    const a = new Audio(A(`sfx/${name}.mp3`));
    a.volume = 0.25;
    void a.play().catch(() => undefined);
  } catch {
    /* 音が鳴らなくても、遊べる */
  }
}

function lineMs(text: string, kind?: string): number {
  if (kind === 'record') return 4600;
  if (kind === 'crack') return 2200;
  if (kind === 'sys') return 1600;
  return Math.min(5600, Math.max(2000, 1000 + text.length * 80));
}

const toneOf = (l: Line | undefined): Tone =>
  !l ? 'idle' : l.kind === 'good' ? 'good' : l.kind === 'crack' ? 'crack' : l.kind === 'inner' ? 'inner' : l.kind === 'sys' ? 'sys' : l.kind === 'record' ? 'record' : 'say';

/** セリフの文。強調の言葉を光らせる。赤い言葉は押せる */
function Said({ text, hl, red, onRed }: { text: string; hl?: string; red?: Red; onRed?: (id: string) => void }) {
  const mark = red?.phrase ?? hl;
  if (!mark || !text.includes(mark)) return <>{text}</>;
  const [a, ...rest] = text.split(mark);
  const node: ReactNode = red ? (
    <button
      type="button"
      className="dg-red"
      onClick={(e) => {
        e.stopPropagation();
        onRed?.(red.id);
      }}
    >
      {mark}
    </button>
  ) : (
    <em>{mark}</em>
  );
  return (
    <>
      {a}
      {node}
      {rest.join(mark)}
    </>
  );
}

function Debate() {
  const [ds, setDs] = useState<GState>(() => newGame().s);
  /** 画面に出す状態。反応のセリフが流れきってから新しくする */
  const [shown, setShown] = useState<GState>(ds);
  const [queue, setQueue] = useState<Line[]>([]);
  const [seq, setSeq] = useState(0);
  const [li, setLi] = useState(0);
  const [paused, setPaused] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [chat, setChat] = useState<Chat[]>([]);
  const [started, setStarted] = useState(false);
  const [help, setHelp] = useState(false);
  const dsRef = useRef(ds);
  dsRef.current = ds;
  const chatBox = useRef<HTMLDivElement>(null);

  const cur = queue[0];
  const busy = queue.length > 0;
  const looping = started && !busy && !ds.result && !paused;
  const loop = loopOf(ds);
  const stmt: Stmt | undefined = !busy && started && !ds.result ? loop[li % loop.length] : undefined;
  const over = !!ds.result && !busy;

  const pushChat = useCallback((items: Chat[]) => setChat((c) => [...c, ...items].slice(-50)), []);

  const act = useCallback((step: Step) => {
    setDs(step.s);
    setQueue((q) => [...q, ...step.lines]);
    setSeq((n) => n + 1);
    setSel(null);
    setPaused(null);
    setLi(0);
  }, []);

  useEffect(() => {
    if (queue.length === 0) setShown(ds);
  }, [queue.length, ds]);

  // ---- 反応のセリフを1行ずつ
  useEffect(() => {
    if (!cur) return;
    if (cur.comments) pushChat(cur.comments.map((t) => chatOf(t, true)));
    if (cur.sfx) playSfx(cur.sfx);
    else if (cur.kind === 'good') playSfx('chime');
    const t = setTimeout(() => {
      setQueue((q) => q.slice(1));
      setSeq((n) => n + 1);
    }, lineMs(cur.text, cur.kind));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, !!cur]);

  // ---- 討論の会話を、くり返し流す。1周したら時間が進む
  useEffect(() => {
    if (!looping || !stmt) return;
    if (stmt.comments) pushChat(stmt.comments.map((t) => chatOf(t, true)));
    const t = setTimeout(() => {
      if (li + 1 >= loop.length) {
        const step = lap(dsRef.current);
        setDs(step.s);
        if (step.lines.length) setQueue((q) => [...q, ...step.lines]);
        setLi(0);
      } else setLi(li + 1);
      setSeq((n) => n + 1);
    }, lineMs(stmt.text) + (stmt.red ? 1000 : 0));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looping, li, ds.round, seq]);

  // ---- 流れるコメント
  useEffect(() => {
    if (!started) return;
    let alive = true;
    let timer = 0;
    const tick = () => {
      if (!alive) return;
      pushChat([chatOf(rand(CHATTER[weighted(dsRef.current.op)]))]);
      timer = window.setTimeout(tick, 700 + Math.random() * 1000);
    };
    timer = window.setTimeout(tick, 600);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [started, pushChat]);

  useEffect(() => {
    const el = chatBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat, paused]);

  const begin = useCallback(() => {
    const g = newGame();
    setDs(g.s);
    setShown(g.s);
    setQueue(g.lines);
    setSeq((n) => n + 1);
    setLi(0);
    setPaused(null);
    setSel(null);
    setChat([]);
    setStarted(true);
    setHelp(false);
  }, []);

  // ---- 手
  const openRed = (id: string) => {
    if (busy || ds.result || !redOf(ds, id)) return;
    setPaused(id);
    setSel(null);
  };
  const onShow = () => {
    if (paused && sel) act(show(ds, paused, sel));
  };
  const onPoint = () => {
    if (paused) act(point(ds, paused));
  };

  useEffect(() => {
    (window as unknown as { __debate: unknown }).__debate = {
      state: () => dsRef.current,
      show: (red: string, card: string) => act(show(dsRef.current, red, card)),
      point: (red: string) => act(point(dsRef.current, red)),
      open: (red: string, card: string | null = null) => {
        setPaused(red);
        setSel(card);
      },
      flush: () => {
        setQueue([]);
        setSeq((n) => n + 1);
      },
      start: begin,
    };
  });

  // ---- 舞台にわたすもの
  const speakerName = cur ? (cur.kind === 'inner' ? '氷室' : ['sys', 'record', 'crack'].includes(cur.kind ?? '') ? '' : cur.who) : (stmt?.who ?? '');
  const speaker: StageWho | null = WHO_ID[speakerName] ?? null;
  const tone: Tone = cur ? toneOf(cur) : stmt ? (stmt.red ? 'claim' : 'say') : 'idle';
  const float = cur ? (cur.hl && cur.text.includes(cur.hl) ? { text: cur.hl, gold: true } : null) : stmt?.red && !paused ? { text: stmt.red.phrase, claim: stmt.red.id } : null;

  const round = current(shown);
  const left = Math.max(0, shown.deadline - shown.t);
  const pausedRed = paused ? redOf(ds, paused) : undefined;
  const pausedWho = paused ? loop.find((x) => x.red?.id === paused)?.who : undefined;
  const selCard = sel ? CARDS[sel] : null;
  const peekCard = peek && !paused ? CARDS[peek] : null;

  return (
    <div className={`dg${paused ? ' paused' : ''}`}>
      <Stage3D speaker={speaker} cue={seq * 100 + li} tone={tone} float={float} labels={{}} targeting={false} clickable={false} onPick={() => undefined} onFloat={openRed} />
      <EdgeBlur />
      <div className={`dg-tint tone-${tone}${paused ? ' paused' : ''}`} />

      {/* ================= 左上 */}
      <div className="dg-hud">
        <div className="dg-live">
          <span className="dg-live-tag">● LIVE</span>
          <b>{clockText(shown.t)}</b>
          <span className="dg-left">
            まとめの配信まで <strong>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong>
            <i style={{ width: `${Math.min(100, (shown.t / shown.deadline) * 100)}%` }} />
          </span>
        </div>
        {!shown.result && (
          <div className="dg-round" key={shown.round}>
            <small>論点 {Math.min(shown.round + 1, ROUNDS.length)} / {ROUNDS.length}</small>
            <b>「{round.title}」</b>
            <span className="dg-tries" title="この論点で、まちがえてよい回数">
              {Array.from({ length: MAX_MISS }, (_, i) => (
                <i key={i} className={i < MAX_MISS - shown.misses ? 'on' : ''} />
              ))}
            </span>
          </div>
        )}
        <button type="button" className="dg-help" onClick={() => setHelp(true)}>
          遊び方
        </button>
      </div>

      {/* ================= 右はし: コメント／止めたときのパネル */}
      {!paused ? (
        <aside className="dg-chat">
          <div className="dg-meter">
            <span>黒田が犯人</span>
            <i>
              <b style={{ width: `${shown.op.kuroda}%` }} />
            </i>
            <strong>{shown.op.kuroda}%</strong>
          </div>
          <div className="dg-msgs" ref={chatBox}>
            {chat.map((c) => (
              <div key={c.id} className={`dg-m${c.burst ? ' burst' : ''}`}>
                <b>{c.user}</b>
                <span>{c.text}</span>
              </div>
            ))}
          </div>
        </aside>
      ) : (
        <aside className="dg-panel">
          <small className="dg-panel-k">討論を止めた</small>
          <p className="dg-panel-q">
            {pausedWho}「<b>{pausedRed?.phrase}</b>」
          </p>
          <p className="dg-panel-tries">
            まちがえてよいのは、あと <b>{MAX_MISS - ds.misses}</b> 回
          </p>
          <div className={`dg-pick${selCard ? ' has' : ''}`}>
            {selCard ? (
              <>
                {selCard.img && <img src={A(selCard.img)} alt="" />}
                <small>{selCard.by && selCard.kind === 'reason' ? `${NAME[selCard.by]}の推理` : KIND_LABEL[selCard.kind]}</small>
                <b>{selCard.title}</b>
                <p>{selCard.text}</p>
              </>
            ) : (
              <span>↓ 下の手持ちから、見せるものを1つ選ぶ</span>
            )}
          </div>
          <div className="dg-panel-acts">
            <button type="button" className="go" disabled={!sel} onClick={onShow}>
              これを見せる<small>{COST.show}分</small>
            </button>
            <button type="button" onClick={onPoint}>
              指摘だけする<small>ヒント・{COST.point}分</small>
            </button>
            <button type="button" className="back" onClick={() => setPaused(null)}>
              討論にもどる
            </button>
          </div>
        </aside>
      )}

      {/* ================= 記録・くずれた */}
      {cur?.kind === 'record' && (
        <div className="dg-rec" key={seq}>
          <img src={A(cur.img ?? '')} alt="" />
          <span className="dg-rec-tag">REC</span>
          {cur.stamp && <span className="dg-rec-stamp">{cur.stamp}</span>}
        </div>
      )}
      {cur?.kind === 'crack' && (
        <div className="dg-crack" key={`c${seq}`}>
          <span>くずれた</span>
        </div>
      )}

      {/* ================= 会話の箱 */}
      {(cur || stmt) && (
        <div
          className={`dg-box${cur?.kind ? ` ${cur.kind}` : ''}${!cur && stmt?.red ? ' hasred' : ''}`}
          onClick={() => {
            if (cur) {
              setQueue((q) => q.slice(1));
              setSeq((n) => n + 1);
            }
          }}
        >
          {cur ? (
            <>
              {cur.kind === 'inner' ? (
                <span className="dg-who inner">氷室（心の声）</span>
              ) : cur.kind === 'record' ? (
                <span className="dg-who rec">記録</span>
              ) : cur.who ? (
                <span className="dg-who">{cur.who}</span>
              ) : null}
              <p className={`dg-text${!cur.who && cur.kind !== 'inner' ? ' narr' : ''}`}>
                <Said text={cur.text} hl={cur.hl} />
                <span className="dg-next">▼</span>
              </p>
              <button
                type="button"
                className="dg-skip"
                onClick={(e) => {
                  e.stopPropagation();
                  setQueue([]);
                  setSeq((n) => n + 1);
                }}
              >
                スキップ
              </button>
            </>
          ) : stmt ? (
            <>
              <span className="dg-who">{stmt.who}</span>
              <p className="dg-text">
                <Said text={stmt.text} red={stmt.red} onRed={openRed} />
              </p>
              {!paused && <span className="dg-loop">赤い言葉を押すと、止められる</span>}
            </>
          ) : null}
        </div>
      )}

      {/* ================= 手持ち（すけた帯。止めたときは、ここから選ぶ） */}
      <div className={`dg-hand${paused ? ' choose' : ''}`}>
        <span className="dg-hand-h">手持ち</span>
        <div className="dg-hand-cards">
          {shown.hand.map((id) => {
            const c = CARDS[id];
            return (
              <button
                type="button"
                key={id}
                className={`dg-hc k-${c.kind}${sel === id ? ' sel' : ''}`}
                onMouseEnter={() => setPeek(id)}
                onMouseLeave={() => setPeek(null)}
                onClick={() => (paused ? setSel(sel === id ? null : id) : setPeek(peek === id ? null : id))}
              >
                {c.img ? <img src={A(c.img)} alt="" /> : <span className="dg-hc-q">◆</span>}
                <span>{c.title}</span>
              </button>
            );
          })}
        </div>
      </div>
      {peekCard && (
        <div className="dg-peek">
          {peekCard.img && <img src={A(peekCard.img)} alt="" />}
          <div>
            <small>{peekCard.by && peekCard.kind === 'reason' ? `${NAME[peekCard.by]}の推理` : KIND_LABEL[peekCard.kind]}</small>
            <b>{peekCard.title}</b>
            <p>{peekCard.text}</p>
          </div>
        </div>
      )}

      <GameFrame />
      <BaseEmblem />

      {(help || !started) && (
        <div className="db-modal">
          <div className="db-panel db-intro">
            <small className="db-kicker">第2回討論</small>
            <h2>やにかわの説を、崩させる</h2>
            <ul>
              <li>
                <b>赤い言葉を押すと、討論が止まる。</b>
                手持ちから1つ選んで見せる。合っていれば、それに気づける探偵が、自分の口で言ってくれる。
              </li>
              <li>
                <b>迷ったら「指摘だけ」。</b>
                ヒントが聞ける（{COST.point}分へる）。赤い言葉には、本当のことを言っているだけの言葉もまざっている。
              </li>
              <li>
                <b>まちがえてよいのは、1つの論点につき{MAX_MISS}回まで。</b>
                こえると、わたしが自分で言ってしまう。犯人の言葉は、だれの推理にもならない。
              </li>
            </ul>
            <p className="db-intro-goal">1時の「まとめの配信」までに、5つの論点を崩させれば成功。</p>
            <button type="button" className="db-go" onClick={started ? () => setHelp(false) : begin}>
              {started ? 'もどる' : 'はじめる'}
            </button>
          </div>
        </div>
      )}
      {over && <Result s={ds} onRetry={begin} />}
    </div>
  );
}

function Result({ s, onRetry }: { s: GState; onRetry: () => void }) {
  const win = s.result === 'win';
  const title = win ? 'やにかわの説は、くずれた' : s.result === 'time' ? '1時。まとめの配信が始まった' : '説はくずれた。でも、だれも気づいていない';
  const note =
    s.result === 'time'
      ? '間に合わなかった。黒田さんは、朝7時に引きわたされる。'
      : s.result === 'weak'
        ? '3つ以上の論点で、わたしが自分で言ってしまった。探偵たちは、自分の目では何も見ていない。'
        : solvedBy(s) === ROUNDS.length
          ? '5つとも、探偵たちが自分の口で崩した。'
          : 'いくつかは、わたしが言ってしまった。';
  return (
    <div className="db-modal">
      <div className={`db-panel db-result ${win ? 'win' : 'lose'}`}>
        <small className="db-kicker">{win ? '成功' : '失敗'}</small>
        <h2>{title}</h2>
        <p className="db-r-note">{note}</p>
        <ol className="db-r-chain">
          {ROUNDS.map((r, i) => {
            const l = s.logs[i];
            const ok = l.via && l.via !== 'told';
            return (
              <li key={r.id} className={ok ? 'got' : 'miss'}>
                <b>「{r.title}」</b>
                <small>
                  {ok ? `${NAME[r.by]}が気づいた：${insight(r.insight).label}` : l.via === 'told' ? 'わたしが言ってしまった' : 'たどりつけなかった'}
                  {l.misses + l.hints > 0 && `（まちがい${l.misses}・ヒント${l.hints}）`}
                </small>
              </li>
            );
          })}
        </ol>
        <p className="db-r-op">
          「黒田が犯人」{s.op.kuroda}%　「スタッフがあやしい」{s.op.himuro}%
          {s.op.himuro >= 12 && <span>　…… スタッフを疑う声の理由は「くわしすぎるから」。正しい理由ではない。</span>}
        </p>
        <button type="button" className="db-go" onClick={onRetry}>
          もう一度
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Debate />);
