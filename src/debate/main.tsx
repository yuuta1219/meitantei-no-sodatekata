/**
 * 討論パートの試作（12/21 本人: 「やにかわの黒田犯人説を崩す一つの討論パートを、5〜10分で遊べるプロトタイプとして」）。
 * 開発サーバーの /debate/ で開く（本番には出ない。PC だけ。スマホには合わせていない）。いまのリビングの画面（src/ui/Hub.tsx）と /live/ には、さわっていない。
 *
 * 画面（12/21 本人）:
 * - 配信の画面そのものを全画面で。外枠はシナリオ編と同じ（src/ui/Frame.tsx の GameFrame・EdgeBlur・BaseEmblem）
 * - まん中は three.js の舞台（Stage3D.tsx）。立ち絵が輪になってならび、話す人へカメラが回りこむ
 * - コメントだけ、背景を半透明にして右はしに。赤い言葉を押すと、そこが「わたす」パネルに入れかわる
 * - 下は、シナリオ編と同じ形の会話の箱。その下に、すけた手持ちの帯
 *
 * 遊び方（決まりは rounds.ts）: セリフがくり返し流れる。赤い言葉を押すと止まって、右のパネルで「何を・だれにわたすか」か「指摘だけする」を選ぶ。
 * 開発用: window.__debate（state / present / point / pick / open / flush / start）
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BaseEmblem, EdgeBlur, GameFrame } from '../ui/Frame';
import { CARDS, CHATTER, DETS, MISSING, NAME, OP_LABEL, type Det, type Line, type Op } from './data';
import {
  COST,
  MAX_MISS,
  ROUNDS,
  STAGE_LABEL,
  VIA_LABEL,
  canSpeakUp,
  clockText,
  current,
  insight,
  lap,
  liveComments,
  loopOf,
  newGame,
  ownRounds,
  pick,
  pillarState,
  point,
  present,
  redOf,
  stage,
  type GState,
  type Red,
  type Step,
  type Stmt,
} from './rounds';
import Stage3D, { type StageLabel, type StageWho, type Tone } from './Stage3D';
import './debate.css';

const A = (p: string) => `../${p}`;
const KIND_LABEL: Record<string, string> = { evidence: '証拠', record: '記録', word: '発言', claim: 'やにかわの発言', reason: '推理', comment: 'コメント' };
const OP_KEYS: (keyof Op)[] = ['kuroda', 'fan', 'unsure', 'evidence', 'himuro'];
const WHO_ID: Record<string, StageWho> = { 氷室: 'himuro', 霧生: 'kiryu', 雨宮: 'kamishiro', 月城: 'tsukishiro', やにかわ: 'yanikawa' };

// ---------------------------------------------------------------- コメント
interface Chat {
  id: number;
  text: string;
  user: string;
  color: string;
  group?: keyof Op | 'burst';
  card?: string;
  sc?: { c: string; yen: string };
}
let chatId = 0;
const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const USERS = ['たぬき寝入り', 'user-8k2qz', '夜ふかし部', 'ミナト民', 'みかん箱', 'ねこじゃらし', '考察班', '名無しの視聴者', 'ゆうれい部員', 'ぺんぎん', '終電のがした', 'かもめ', '切り抜き職人', '眠れない人', 'ソースおじさん', 'うさぎ好き'];
const AV = ['#e06c75', '#61afef', '#98c379', '#c678dd', '#e5c07b', '#56b6c2', '#d19a66', '#be5046'];
const SC = [
  { c: 'blue', yen: '¥200' },
  { c: 'yellow', yen: '¥500' },
  { c: 'red', yen: '¥2,000' },
];
function weighted(op: Op): keyof Op {
  let r = Math.random() * 100;
  for (const k of OP_KEYS) {
    r -= op[k];
    if (r <= 0) return k;
  }
  return 'unsure';
}
const chatOf = (x: Omit<Chat, 'id' | 'user' | 'color'>): Chat => ({ ...x, id: ++chatId, user: rand(USERS), color: rand(AV) });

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
  if (kind === 'sys') return 1800;
  return Math.min(5800, Math.max(2200, 1100 + text.length * 85));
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
      title="押すと、討論が止まる"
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
  const [queue, setQueue] = useState<Line[]>([]);
  const [seq, setSeq] = useState(0);
  const [li, setLi] = useState(0);
  const [paused, setPaused] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [to, setTo] = useState<Det | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [chat, setChat] = useState<Chat[]>([]);
  const [started, setStarted] = useState(false);
  const [help, setHelp] = useState(false);
  const [notes, setNotes] = useState(false);
  const dsRef = useRef(ds);
  dsRef.current = ds;
  const chatBox = useRef<HTMLDivElement>(null);
  /** 画面に出す状態。反応のセリフが流れきってから新しくする（論点・時計・世論が、先に変わって見えないように） */
  const [shown, setShown] = useState<GState>(ds);

  const cur = queue[0];
  const busy = queue.length > 0;
  const looping = started && !busy && !ds.result && !paused;
  const loop = loopOf(ds);
  const stmt: Stmt | undefined = looping || (paused && !busy) ? loop[li % loop.length] : undefined;
  const over = !!ds.result && !busy;

  const pushChat = useCallback((items: Chat[]) => {
    const again = new Set(items.map((x) => x.card).filter(Boolean));
    setChat((c) => [...c.filter((x) => !x.card || !again.has(x.card)), ...items].slice(-50));
  }, []);

  const act = useCallback((step: Step) => {
    setDs(step.s);
    setQueue((q) => [...q, ...step.lines]);
    setSeq((n) => n + 1);
    setSel([]);
    setTo(null);
    setPaused(null);
    setLi(0);
  }, []);

  useEffect(() => {
    if (queue.length === 0) setShown(ds);
  }, [queue.length, ds]);

  // ---- 反応のセリフを1行ずつ
  useEffect(() => {
    if (!cur) return;
    if (cur.comments) pushChat(cur.comments.map((text) => chatOf({ text, group: 'burst' })));
    if (cur.sfx) playSfx(cur.sfx);
    else if (cur.kind === 'good') playSfx('chime');
    const t = setTimeout(() => {
      setQueue((q) => q.slice(1));
      setSeq((n) => n + 1);
    }, lineMs(cur.text, cur.kind));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, !!cur]);

  // ---- 討論のセリフを、くり返し流す。1周したら時間が進む
  useEffect(() => {
    if (!looping || !stmt) return;
    const t = setTimeout(() => {
      if (li + 1 >= loop.length) {
        const step = lap(dsRef.current);
        setDs(step.s);
        if (step.lines.length) setQueue((q) => [...q, ...step.lines]);
        setLi(0);
      } else setLi(li + 1);
      setSeq((n) => n + 1);
    }, lineMs(stmt.text) + (stmt.red ? 900 : 0));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looping, li, ds.round, seq]);

  // ---- コメント
  useEffect(() => {
    if (!started) return;
    let alive = true;
    let n = 0;
    let timer = 0;
    const tick = () => {
      if (!alive) return;
      n++;
      const s = dsRef.current;
      const live = liveComments(s);
      if (live.length && n % 7 === 0) {
        const id = rand(live);
        pushChat([chatOf({ text: CARDS[id].title, card: id, sc: rand(SC) })]);
      } else {
        const g = weighted(s.op);
        pushChat([chatOf({ text: rand(CHATTER[g]), group: g })]);
      }
      timer = window.setTimeout(tick, 650 + Math.random() * 900);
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
    setQueue(g.lines);
    setSeq((n) => n + 1);
    setLi(0);
    setPaused(null);
    setSel([]);
    setTo(null);
    setChat([]);
    setStarted(true);
    setHelp(false);
  }, []);

  // ---- 手
  const openRed = (id: string) => {
    if (busy || ds.result || !redOf(ds, id)) return;
    setPaused(id);
    setSel([]);
    setTo(null);
  };
  const onPresent = () => {
    if (paused && to && sel.length) act(present(ds, paused, sel, to));
  };
  const onPoint = () => {
    if (paused) act(point(ds, paused));
  };
  const onPick = (id: string) => {
    setDs((s) => pick(s, id));
    setShown((s) => pick(s, id));
    setChat((c) => c.map((x) => (x.card === id ? { ...x, card: undefined, text: `${x.text}　← 拾った` } : x)));
  };
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id].slice(-2));

  useEffect(() => {
    (window as unknown as { __debate: unknown }).__debate = {
      state: () => dsRef.current,
      present: (red: string, cards: string[], who: Det) => act(present(dsRef.current, red, cards, who)),
      point: (red: string) => act(point(dsRef.current, red)),
      pick: (id: string) => onPick(id),
      open: (red: string, cards: string[] = [], who: Det | null = null) => {
        setPaused(red);
        setSel(cards);
        setTo(who);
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
  const float = cur
    ? cur.hl && cur.text.includes(cur.hl)
      ? { text: cur.hl, gold: true }
      : null
    : stmt?.red && !paused
      ? { text: stmt.red.phrase, claim: stmt.red.id }
      : null;
  const labels = useMemo(() => {
    const out: Partial<Record<StageWho, StageLabel>> = {};
    for (const d of DETS) out[d] = { pips: stage(shown, d), chip: !busy && canSpeakUp(shown, d) ? { t: '言いたそう', c: 'gold' } : null };
    return out;
  }, [shown, busy]);

  const round = current(shown);
  const pillars = pillarState(shown);
  const left = Math.max(0, shown.deadline - shown.t);
  const pausedRed = paused ? redOf(ds, paused) : undefined;
  const pausedWho = paused ? loop.find((x) => x.red?.id === paused)?.who : undefined;
  const peekCard = peek ? CARDS[peek] : null;

  return (
    <div className={`dg${paused ? ' paused' : ''}`}>
      <Stage3D
        speaker={speaker}
        cue={seq * 100 + li}
        tone={tone}
        float={float}
        labels={labels}
        targeting={false}
        clickable={false}
        onPick={() => undefined}
        onFloat={openRed}
      />
      <EdgeBlur />
      <div className={`dg-tint tone-${tone}${paused ? ' paused' : ''}`} />

      {/* ================= 左上: LIVE・時計・やにかわの説 */}
      <div className="dg-hud">
        <div className="dg-live">
          <span className="dg-live-tag">● LIVE</span>
          <b>{clockText(shown.t)}</b>
          <span className="dg-left">
            まとめの配信まで <strong>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong>
            <i style={{ width: `${Math.min(100, (shown.t / shown.deadline) * 100)}%` }} />
          </span>
        </div>
        <div className="dg-theory" key={shown.round}>
          <small>やにかわの説</small>
          <ol>
            {pillars.map((p) => (
              <li key={p.id} className={p.state}>
                {p.state === 'hidden' ? '？' : `「${p.claim}」`}
              </li>
            ))}
          </ol>
          {!shown.result && (
            <div className="dg-round">
              <span>
                論点 {Math.min(shown.round + 1, ROUNDS.length)}/{ROUNDS.length}
              </span>
              <b>「{round.title}」</b>
              <span className="dg-tries" title="この論点で、まちがえてよい回数">
                {Array.from({ length: MAX_MISS }, (_, i) => (
                  <i key={i} className={i < MAX_MISS - shown.misses ? 'on' : ''} />
                ))}
              </span>
            </div>
          )}
        </div>
        <div className="dg-tools">
          <button type="button" onClick={() => setNotes(true)}>
            手帳
          </button>
          <button type="button" onClick={() => setHelp(true)}>
            遊び方
          </button>
        </div>
      </div>

      {/* ================= 右はし: コメント（止めたときは、わたすパネル） */}
      {!paused ? (
        <aside className="dg-chat">
          <div className="dg-poll">
            <div className="dg-poll-h">
              <b>コメントの空気</b>
              <small>勝ち負けは決めない</small>
            </div>
            <div className="dg-poll-bar">
              {OP_KEYS.map((k) => (
                <i key={k} className={`g-${k}`} style={{ width: `${shown.op[k]}%` }} title={`${OP_LABEL[k]} ${shown.op[k]}%`} />
              ))}
            </div>
            <ul>
              {OP_KEYS.map((k) => (
                <li key={k} className={`g-${k}`}>
                  {OP_LABEL[k]} <b>{shown.op[k]}%</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="dg-msgs" ref={chatBox}>
            {chat.map((c) =>
              c.sc ? (
                <button type="button" key={c.id} className={`dg-sc ${c.sc.c}${c.card ? '' : ' used'}`} onClick={() => c.card && onPick(c.card)} disabled={!c.card}>
                  <span className="dg-sc-h">
                    <i style={{ background: c.color }} />
                    <b>{c.user}</b>
                    <strong>{c.sc.yen}</strong>
                    {c.card && <em>押して拾う</em>}
                  </span>
                  <span className="dg-sc-b">{c.text}</span>
                </button>
              ) : (
                <div key={c.id} className={`dg-m g-${c.group}`}>
                  <b>{c.user}</b>
                  <span>{c.text}</span>
                </div>
              ),
            )}
          </div>
        </aside>
      ) : (
        <aside className="dg-panel">
          <small className="dg-panel-k">討論を止めた</small>
          <p className="dg-panel-q">
            {pausedWho}「<b>{pausedRed?.phrase}</b>」
          </p>
          <div className="dg-panel-tries">
            やりなおし あと <b>{MAX_MISS - ds.misses}</b> 回
          </div>
          <h3>何をわたす？（2つまで）</h3>
          <div className="dg-items">
            {ds.hand.map((id) => {
              const c = CARDS[id];
              return (
                <button type="button" key={id} className={`dg-item k-${c.kind}${sel.includes(id) ? ' sel' : ''}`} onClick={() => toggle(id)}>
                  {c.img ? <img src={A(c.img)} alt="" /> : <span className="dg-item-q">{c.kind === 'comment' ? '💬' : '◆'}</span>}
                  <span>
                    <small>{c.by && c.kind === 'reason' ? `${NAME[c.by]}の推理` : KIND_LABEL[c.kind]}</small>
                    {c.title}
                  </span>
                </button>
              );
            })}
          </div>
          {sel.length > 0 && <p className="dg-item-text">{sel.map((id) => CARDS[id].text || CARDS[id].title).join('\n\n')}</p>}
          <h3>だれに気づかせる？</h3>
          <div className="dg-whos">
            {DETS.map((d) => (
              <button type="button" key={d} className={to === d ? 'sel' : ''} onClick={() => setTo(d)}>
                <img src={A(`sprite/${d}.webp`)} alt="" />
                <b>{NAME[d]}</b>
                <small>{STAGE_LABEL[stage(ds, d)]}</small>
              </button>
            ))}
          </div>
          <div className="dg-panel-acts">
            <button type="button" className="go" disabled={!to || sel.length === 0} onClick={onPresent}>
              わたす<small>{COST.present}分</small>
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

      {/* ================= 下: 会話の箱 */}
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
              {!paused && <span className="dg-loop">討論中 ― 赤い言葉を押すと、止められる</span>}
            </>
          ) : null}
        </div>
      )}

      {/* ================= いちばん下: 手持ち（すけた帯） */}
      <div className="dg-hand">
        <span className="dg-hand-h">手持ち</span>
        <div className="dg-hand-cards">
          {shown.hand.map((id) => {
            const c = CARDS[id];
            return (
              <button type="button" key={id} className={`dg-hc k-${c.kind}${peek === id ? ' on' : ''}`} onMouseEnter={() => setPeek(id)} onMouseLeave={() => setPeek(null)} onClick={() => setPeek(peek === id ? null : id)}>
                {c.img ? <img src={A(c.img)} alt="" /> : <span className="dg-item-q">{c.kind === 'comment' ? '💬' : '◆'}</span>}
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
            <small>{KIND_LABEL[peekCard.kind]}</small>
            <b>{peekCard.title}</b>
            {peekCard.text && <p>{peekCard.text}</p>}
          </div>
        </div>
      )}

      <GameFrame />
      <BaseEmblem />

      {/* ================= パネル */}
      {notes && (
        <div className="db-modal" onClick={() => setNotes(false)}>
          <div className="db-panel" onClick={(e) => e.stopPropagation()}>
            <h2>手帳</h2>
            <p className="db-panel-sub">3人が、いまわかっていること</p>
            <div className="db-notes">
              {DETS.map((d) => (
                <section key={d}>
                  <h3>
                    {NAME[d]} <small>{STAGE_LABEL[stage(ds, d)]}</small>
                  </h3>
                  <ul>
                    {Object.entries(ds.got)
                      .filter(([id, g]) => g.by === d && !insight(id)?.noGrow)
                      .map(([id, g]) => (
                        <li key={id}>
                          {insight(id)?.label}
                          <small>（{VIA_LABEL[g.via]}）</small>
                        </li>
                      ))}
                    {!Object.values(ds.got).some((g) => g.by === d) && <li className="none">まだ、何もない</li>}
                  </ul>
                </section>
              ))}
            </div>
            <button type="button" className="db-close" onClick={() => setNotes(false)}>
              とじる
            </button>
          </div>
        </div>
      )}
      {(help || !started) && (
        <div className="db-modal">
          <div className="db-panel db-intro">
            <small className="db-kicker">第2回討論</small>
            <h2>やにかわの説を、崩させる</h2>
            <ul>
              <li>
                <b>答えは、言えない。</b>
                犯人のわたしが言っても、届かない。3人の探偵に、気づかせる。
              </li>
              <li>
                <b>赤い言葉を押すと、討論が止まる。</b>
                右に出るパネルで、何を・だれにわたすかを選ぶ。赤い言葉の中には、何もおかしくない言葉もまざっている。
              </li>
              <li>
                <b>迷ったら「指摘だけ」。</b>
                ヒントが聞けるが、時間が{COST.point}分へる。まちがえてよいのは、1つの論点につき{MAX_MISS}回まで。
              </li>
            </ul>
            <p className="db-intro-goal">1時の「まとめの配信」までに、5つの論点を、探偵たちの口で崩させれば成功。</p>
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
  const title = win ? 'やにかわの説は、くずれた' : s.result === 'time' ? '1時。まとめの配信が始まった' : '説はくずれた。でも、探偵は育たなかった';
  const missing = s.result === 'time' ? MISSING.find((m) => !s.got[m.id]) : undefined;
  const pillars = pillarState(s);
  const flows = s.flow.filter((f) => f.tone !== 'note');
  return (
    <div className="db-modal">
      <div className={`db-panel db-result ${win ? 'win' : 'lose'}`}>
        <small className="db-kicker">{win ? '成功' : '失敗'}</small>
        <h2>{title}</h2>

        <h3>論理 ― やにかわの説</h3>
        <ul className="db-r-pillars">
          {pillars.map((p) => (
            <li key={p.id} className={p.state}>
              {p.state === 'hidden' ? '（出てこなかった）' : `「${p.claim}」`}
              <small>{p.state === 'broken' ? 'くずれた' : p.state === 'standing' ? '残った' : ''}</small>
            </li>
          ))}
        </ul>

        <h3>論点と、推理のリレー</h3>
        <ol className="db-r-chain">
          {ROUNDS.map((r, i) => {
            const l = s.logs[i];
            const x = insight(r.insight);
            return (
              <li key={r.id} className={l.via && l.via !== 'told' ? 'got' : 'miss'}>
                <b>
                  「{r.title}」 → {x.label}
                </b>
                <small>{l.by ? `${NAME[l.by]}・${VIA_LABEL[l.via!]}・まちがい${l.misses}回・ヒント${l.hints}回` : '届かなかった'}</small>
              </li>
            );
          })}
        </ol>

        {missing && (
          <div className="db-r-miss">
            <b>足りなかったこと</b>
            <p>{missing.text}</p>
            <p className="hint">ヒント: {missing.hint}</p>
          </div>
        )}
        {s.result === 'weak' && (
          <div className="db-r-miss">
            <b>なぜ失敗？</b>
            <p>3つ以上の論点で、氷室が自分で答えを言ってしまった。探偵たちは、自分の目では何も見ていない。やにかわさんに「氷室さんの推理だね」と言われて、終わった。</p>
          </div>
        )}

        <div className="db-r-grid">
          <div>
            <h3>探偵</h3>
            <ul className="db-r-dets">
              {DETS.map((d: Det) => (
                <li key={d}>
                  <b>{NAME[d]}</b> {STAGE_LABEL[stage(s, d)]}
                </li>
              ))}
            </ul>
            <p className="db-r-own">
              探偵たちが崩した論点 <b>{ownRounds(s)}</b> / {ROUNDS.length}　・　氷室が証拠をわたした回数 <b>{s.marks}</b>
            </p>
          </div>
          <div>
            <h3>世論（勝ち負けとは別）</h3>
            <div className="db-op-bar">
              {OP_KEYS.map((k) => (
                <i key={k} className={`g-${k}`} style={{ width: `${s.op[k]}%` }} />
              ))}
            </div>
            <p className="db-r-op">
              「黒田が犯人」{s.op.kuroda}%　「スタッフがあやしい」{s.op.himuro}%
              {s.op.himuro >= 12 && <span>　…… 氷室を疑う声の理由は「スタッフがくわしすぎるから」。正しい理由ではない。</span>}
            </p>
          </div>
        </div>

        <h3>流れ</h3>
        <ul className="db-r-flow">
          {flows.map((f, i) => (
            <li key={i} className={f.tone}>
              <time>{clockText(f.t)}</time>
              {f.text}
            </li>
          ))}
        </ul>

        <button type="button" className="db-go" onClick={onRetry}>
          もう一度
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Debate />);
