/**
 * 討論パートの試作（12/21 本人: 「やにかわの黒田犯人説を崩す一つの討論パートを、5〜10分で遊べるプロトタイプとして」）。
 * 開発サーバーの /debate/ で開く（本番には出ない）。いまのリビングの画面（src/ui/Hub.tsx）と /live/ には、さわっていない。
 *
 * 決まりは engine.ts、文とカードは data.ts。この画面は、それを見せて、押させるだけ。
 * - セリフは自動で進む（押すと早送り）。セリフが流れているあいだは、手を打てない
 * - 時計・世論・説・育ちの表示は、セリフが流れきってから新しくする（先に答えが見えないように）
 * - 開発用: window.__debate（state / give / watch / play / pick / select / flush / start）
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { CARDS, CHATTER, DETS, INSIGHTS, MISSING, NAME, OP_LABEL, PEOPLE, RECORDS, SPRITE, type Det, type Line, type Op, type Who } from './data';
import {
  CHAIN,
  STAGE_LABEL,
  VIA_LABEL,
  clockText,
  currentClaim,
  give,
  holdsBack,
  insight,
  liveComments,
  newDebate,
  ownCount,
  pick,
  pillarState,
  pin,
  play,
  stage,
  swayed,
  wantsToSpeak,
  watch,
  type DState,
  type Step,
} from './engine';
import './debate.css';

const A = (p: string) => `../${p}`;
const KIND_LABEL: Record<string, string> = { evidence: '証拠', record: '記録', word: '発言', claim: 'やにかわの発言', reason: '推理', comment: 'コメント' };
const OP_KEYS: (keyof Op)[] = ['kuroda', 'fan', 'unsure', 'evidence', 'himuro'];

interface Chat {
  id: number;
  text: string;
  group?: keyof Op | 'burst';
  card?: string;
}

let chatId = 0;
const rand = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
function weighted(op: Op): keyof Op {
  let r = Math.random() * 100;
  for (const k of OP_KEYS) {
    r -= op[k];
    if (r <= 0) return k;
  }
  return 'unsure';
}

function playSfx(name: string) {
  try {
    const a = new Audio(A(`sfx/${name}.mp3`));
    a.volume = 0.25;
    void a.play().catch(() => undefined);
  } catch {
    /* 音が鳴らなくても、遊べる */
  }
}

function lineMs(l: Line): number {
  if (l.kind === 'record') return 4600;
  if (l.kind === 'crack') return 2200;
  if (l.kind === 'sys') return 1700;
  return Math.min(5600, Math.max(1800, 900 + l.text.length * 80));
}

/** 強調の言葉を光らせる。発言カードにできる言葉は、押せるようにする */
function Said({ line, pinned, onPin }: { line: Line; pinned: boolean; onPin: (id: string) => void }) {
  const { text, hl, claim } = line;
  if (!hl || !text.includes(hl)) return <>{text}</>;
  const [a, ...rest] = text.split(hl);
  const b = rest.join(hl);
  const mark: ReactNode = claim ? (
    <button
      type="button"
      className={`db-claim${pinned ? ' got' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onPin(claim);
      }}
      title="押すと、この言葉をカードにして手もとにとっておける"
    >
      {hl}
      <small>{pinned ? 'とっておいた' : 'とっておく'}</small>
    </button>
  ) : (
    <em>{hl}</em>
  );
  return (
    <>
      {a}
      {mark}
      {b}
    </>
  );
}

function Debate() {
  const [ds, setDs] = useState<DState>(() => newDebate().s);
  const [view, setView] = useState<DState>(ds);
  const [queue, setQueue] = useState<Line[]>([]);
  const [seq, setSeq] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [panel, setPanel] = useState<null | 'records' | 'notes' | 'help'>(null);
  const [chat, setChat] = useState<Chat[]>([]);
  const [started, setStarted] = useState(false);
  const [crackKey, setCrackKey] = useState(0);
  const dsRef = useRef(ds);
  dsRef.current = ds;
  const viewRef = useRef(view);
  viewRef.current = view;
  const chatBox = useRef<HTMLDivElement>(null);

  const cur = queue[0];
  const busy = queue.length > 0;
  const over = !!view.result && !busy;

  const pushChat = useCallback((items: Omit<Chat, 'id'>[]) => {
    // 拾えるコメントが流れなおすときは、前に流れた同じものを消す
    const again = new Set(items.map((x) => x.card).filter(Boolean));
    setChat((c) => [...c.filter((x) => !x.card || !again.has(x.card)), ...items.map((x) => ({ ...x, id: ++chatId }))].slice(-48));
  }, []);

  const next = useCallback(() => {
    setQueue((q) => q.slice(1));
    setSeq((n) => n + 1);
  }, []);

  const act = useCallback((step: Step) => {
    setDs(step.s);
    setQueue((q) => [...q, ...step.lines]);
    setSeq((n) => n + 1);
    setSel([]);
    setFocus(null);
  }, []);

  // ---- セリフを1行ずつ
  useEffect(() => {
    if (!cur) return;
    if (cur.comments) pushChat(cur.comments.map((text) => ({ text, group: 'burst' as const })));
    if (cur.sfx) playSfx(cur.sfx);
    else if (cur.kind === 'good') playSfx('chime');
    if (cur.kind === 'crack') setCrackKey((k) => k + 1);
    const t = setTimeout(next, lineMs(cur));
    return () => clearTimeout(t);
    // seq が変わるたびに、いまの行を出しなおす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, !!cur]);

  // ---- セリフが流れきったら、表示を新しくする
  useEffect(() => {
    if (!busy) setView(ds);
  }, [busy, ds]);

  // ---- コメント欄（世論の割合で流す。拾えるコメントも、ときどき流れてくる）
  useEffect(() => {
    if (!started) return;
    let alive = true;
    let n = 0;
    const tick = () => {
      if (!alive) return;
      const v = viewRef.current;
      n++;
      const live = liveComments(dsRef.current);
      if (live.length && n % 6 === 0) {
        const id = rand(live);
        pushChat([{ text: CARDS[id].title, card: id }]);
      } else {
        const g = weighted(v.op);
        pushChat([{ text: rand(CHATTER[g]), group: g }]);
      }
      setTimeout(tick, 650 + Math.random() * 900);
    };
    const t = setTimeout(tick, 600);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [started, pushChat]);

  useEffect(() => {
    const el = chatBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

  // ---- はじめる
  const begin = useCallback(() => {
    const st = newDebate();
    setDs(st.s);
    setView(st.s);
    setQueue(st.lines);
    setSeq((n) => n + 1);
    setSel([]);
    setFocus(null);
    setChat([]);
    setPanel(null);
    setStarted(true);
  }, []);

  // ---- 手
  const onPerson = (who: Who) => {
    if (busy || view.result) return;
    act(give(ds, sel, who));
  };
  const onWatch = () => {
    if (busy || view.result) return;
    act(watch(ds));
  };
  const onPlay = (id: string) => {
    if (busy || view.result) return;
    setPanel(null);
    act(play(ds, id));
  };
  const onPin = (id: string) => {
    setDs((s) => pin(s, id));
    setView((s) => pin(s, id));
  };
  const onPick = (id: string) => {
    setDs((s) => pick(s, id));
    setView((s) => pick(s, id));
    setChat((c) => c.map((x) => (x.card === id ? { ...x, card: undefined, text: `${x.text}　← 拾った` } : x)));
  };
  const toggle = (id: string) => {
    if (sel.includes(id)) {
      setSel(sel.filter((x) => x !== id));
      setFocus(sel.filter((x) => x !== id).at(-1) ?? null);
    } else {
      setSel([...sel, id].slice(-2));
      setFocus(id);
    }
  };

  // ---- 開発用
  useEffect(() => {
    (window as unknown as { __debate: unknown }).__debate = {
      state: () => dsRef.current,
      give: (cards: string[], who: Who) => act(give(dsRef.current, cards, who)),
      watch: () => act(watch(dsRef.current)),
      play: (id: string) => act(play(dsRef.current, id)),
      pick: (id: string) => onPick(id),
      select: (ids: string[]) => {
        setSel(ids);
        setFocus(ids.at(-1) ?? null);
      },
      flush: () => {
        setQueue([]);
        setSeq((n) => n + 1);
      },
      start: begin,
    };
  });

  const pillars = pillarState(view);
  const left = Math.max(0, view.deadline - view.t);
  const speaking = cur && !['sys', 'record', 'crack'].includes(cur.kind ?? '') ? cur.who : '';
  const focusCard = focus ? CARDS[focus] : null;

  const prompt = view.result
    ? ''
    : sel.length
      ? `「${sel.map((id) => CARDS[id].title).join('」と「')}」を、だれに見せる？（人を押す）`
      : 'どうする？　カードを選んで、人を押す。何も選ばずに人を押すと、質問';

  return (
    <div className="db">
      {/* ================= 上: 時計と説 */}
      <header className="db-top">
        <div className="db-title">
          <span className="db-live">LIVE</span>
          <b>第2回討論</b>
          <span className="db-sub">やにかわの説を崩す</span>
        </div>
        <div className="db-clock" aria-label={`いまは ${clockText(view.t)}`}>
          <b>{clockText(view.t)}</b>
          <div className="db-left">
            <span>
              まとめの配信まで <strong>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong>
            </span>
            <i style={{ width: `${Math.min(100, (view.t / view.deadline) * 100)}%` }} />
          </div>
          <span className="db-boat">船 7:00</span>
        </div>
        <button type="button" className="db-help" onClick={() => setPanel('help')} aria-label="遊び方">
          ？
        </button>
      </header>

      <section className="db-theory" key={crackKey}>
        <span className="db-theory-h">やにかわの説</span>
        <ol>
          {pillars.map((p) => (
            <li key={p.id} className={p.state}>
              {p.state === 'hidden' ? '？' : `「${p.claim}」`}
              {p.state === 'broken' && <small>くずれた</small>}
            </li>
          ))}
        </ol>
        {!view.result && (
          <span className="db-now">
            いま: <b>「{currentClaim(view)}」</b>
          </span>
        )}
      </section>

      {/* ================= まん中: 舞台とコメント */}
      <main className="db-main">
        <div className="db-stage">
          <div className="db-stage-bg" />
          <div className="db-cast">
            {PEOPLE.map((p) => {
              const det = p !== 'yanikawa' ? (p as Det) : null;
              const st = det ? stage(view, det) : 0;
              const chip = det
                ? swayed(view, det)
                  ? { t: '黒田説に染まった', c: 'red' }
                  : view.sway[det] === 1
                    ? { t: 'うなずきかけ', c: 'orange' }
                    : !busy && wantsToSpeak(view, det)
                      ? { t: '言いたそう', c: 'gold' }
                      : !busy && holdsBack(view, det)
                        ? { t: '言い出せない', c: 'gray' }
                        : null
                : null;
              return (
                <button
                  type="button"
                  key={p}
                  className={`db-p${speaking === NAME[p] ? ' talk' : speaking ? ' quiet' : ''}${!busy && !view.result ? ' can' : ''}${sel.length && !busy ? ' target' : ''}`}
                  onClick={() => onPerson(p)}
                  disabled={busy || !!view.result}
                  aria-label={sel.length ? `${NAME[p]}に見せる` : `${NAME[p]}に聞く`}
                  title={det ? `${NAME[p]}: ${STAGE_LABEL[st]}` : 'やにかわ: 何を見せても、黒田さんの話にする'}
                >
                  <img src={A(`sprite/${SPRITE[p]}.webp`)} alt="" draggable={false} />
                  {chip && <span className={`db-chip ${chip.c}`}>{chip.t}</span>}
                  <span className="db-plate">
                    <b>{NAME[p]}</b>
                    {det ? (
                      <span className="db-pips" aria-label={STAGE_LABEL[st]}>
                        {[0, 1].map((i) => (
                          <i key={i} className={i < st ? 'on' : ''} />
                        ))}
                      </span>
                    ) : (
                      <span className="db-yani">自称名探偵</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {cur?.kind === 'record' && (
            <div className="db-rec" key={seq}>
              <img src={A(cur.img ?? '')} alt="" />
              <span className="db-rec-tag">REC</span>
              {cur.stamp && <span className="db-rec-stamp">{cur.stamp}</span>}
            </div>
          )}
          {cur?.kind === 'crack' && (
            <div className="db-crack" key={`c${seq}`}>
              <span>くずれた</span>
            </div>
          )}

          <div className={`db-say ${cur?.kind ?? 'idle'}${cur?.who === '氷室' ? ' himuro' : ''}`} onClick={() => busy && next()} role="button" tabIndex={0}>
            {cur ? (
              <>
                {cur.who === '氷室' && <img className="db-face" src={A('sprite/himuro.webp')} alt="" />}
                <div className="db-say-in">
                  {cur.kind === 'record' ? (
                    <b className="db-who rec">記録</b>
                  ) : cur.kind === 'inner' ? (
                    <b className="db-who inner">氷室（心の声）</b>
                  ) : cur.who ? (
                    <b className="db-who">{cur.who}</b>
                  ) : null}
                  <p>
                    <Said line={cur} pinned={!!cur.claim && ds.hand.includes(cur.claim)} onPin={onPin} />
                  </p>
                </div>
                <span className="db-next" aria-hidden>
                  ▼
                </span>
              </>
            ) : (
              <p className="db-prompt">{prompt}</p>
            )}
          </div>
          {busy && (
            <button type="button" className="db-skip" onClick={() => (setQueue([]), setSeq((n) => n + 1))}>
              ▶▶ とばす
            </button>
          )}
        </div>

        <aside className="db-side">
          <div className="db-op">
            <div className="db-op-h">
              <b>視聴者</b>
              <small>勝ち負けは決めない</small>
            </div>
            <div className="db-op-bar">
              {OP_KEYS.map((k) => (
                <i key={k} className={`g-${k}`} style={{ width: `${view.op[k]}%` }} title={`${OP_LABEL[k]} ${view.op[k]}%`} />
              ))}
            </div>
            <ul className="db-op-legend">
              {OP_KEYS.map((k) => (
                <li key={k} className={`g-${k}`}>
                  {OP_LABEL[k]} <b>{view.op[k]}%</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="db-chat" ref={chatBox}>
            {chat.map((c) =>
              c.card ? (
                <button type="button" key={c.id} className="db-c q" onClick={() => onPick(c.card!)} title="押すと、このコメントを手もとにとっておける">
                  <span className="db-q">？</span>
                  {c.text}
                </button>
              ) : (
                <div key={c.id} className={`db-c g-${c.group}`}>
                  {c.text}
                </div>
              ),
            )}
          </div>
        </aside>
      </main>

      {/* ================= 下: 手もと */}
      <footer className="db-tray">
        <div className="db-detail">
          {focusCard ? (
            <>
              {focusCard.img && <img src={A(focusCard.img)} alt="" />}
              <div>
                <small className={`k-${focusCard.kind}`}>{KIND_LABEL[focusCard.kind]}</small>
                <b>{focusCard.title}</b>
                {focusCard.text && <p>{focusCard.text}</p>}
              </div>
            </>
          ) : (
            <p className="db-tip">
              見せる <b>10分</b>／質問・コメント・推理の引き継ぎ <b>5分</b>／アーカイブ <b>5分</b>／見守る <b>10分</b>
            </p>
          )}
        </div>
        <div className="db-hand">
          <div className="db-cards">
            {view.hand.map((id) => {
              const c = CARDS[id];
              return (
                <button type="button" key={id} className={`db-card k-${c.kind}${sel.includes(id) ? ' sel' : ''}`} onClick={() => toggle(id)}>
                  {c.img ? <img src={A(c.img)} alt="" /> : <span className="db-card-q">{c.kind === 'comment' ? '💬' : c.kind === 'claim' ? '「」' : '◆'}</span>}
                  <small>{c.by && c.kind === 'reason' ? `${NAME[c.by]}の推理` : KIND_LABEL[c.kind]}</small>
                  <span>{c.title}</span>
                </button>
              );
            })}
          </div>
          <div className="db-acts">
            <button type="button" onClick={() => setPanel('records')} disabled={busy || !!view.result}>
              アーカイブ
            </button>
            <button type="button" className="watch" onClick={onWatch} disabled={busy || !!view.result}>
              見守る
            </button>
            <button type="button" onClick={() => setPanel('notes')}>
              手帳
            </button>
            {sel.length > 0 && (
              <button type="button" onClick={() => (setSel([]), setFocus(null))}>
                選ぶのをやめる
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* ================= パネル */}
      {panel === 'records' && (
        <div className="db-modal" onClick={() => setPanel(null)}>
          <div className="db-panel" onClick={(e) => e.stopPropagation()}>
            <h2>アーカイブを流す</h2>
            <p className="db-panel-sub">リビングの大きな画面に流す。みんなが見る（5分）。育った探偵は、見ただけで気づくことがある</p>
            <div className="db-recs">
              {RECORDS.map((id) => (
                <button type="button" key={id} onClick={() => onPlay(id)}>
                  <img src={A(CARDS[id].img ?? '')} alt="" />
                  {CARDS[id].stamp && <span className="db-recs-stamp">{CARDS[id].stamp}</span>}
                  <b>{CARDS[id].title}</b>
                  {ds.table.includes(id) && <small>流した</small>}
                </button>
              ))}
            </div>
            <button type="button" className="db-close" onClick={() => setPanel(null)}>
              とじる
            </button>
          </div>
        </div>
      )}
      {panel === 'notes' && (
        <div className="db-modal" onClick={() => setPanel(null)}>
          <div className="db-panel" onClick={(e) => e.stopPropagation()}>
            <h2>手帳</h2>
            <p className="db-panel-sub">3人が、いまわかっていること</p>
            <div className="db-notes">
              {DETS.map((d) => (
                <section key={d}>
                  <h3>
                    {NAME[d]} <small>{STAGE_LABEL[stage(view, d)]}</small>
                  </h3>
                  <ul>
                    {INSIGHTS.filter((x) => x.who === d && view.got[x.id] && !x.noGrow).map((x) => (
                      <li key={x.id} className={x.obs ? 'obs' : ''}>
                        {x.label}
                        <small>（{VIA_LABEL[view.got[x.id].via]}）</small>
                      </li>
                    ))}
                    {!INSIGHTS.some((x) => x.who === d && view.got[x.id]) && <li className="none">まだ、何もない</li>}
                  </ul>
                </section>
              ))}
            </div>
            <button type="button" className="db-close" onClick={() => setPanel(null)}>
              とじる
            </button>
          </div>
        </div>
      )}
      {(panel === 'help' || !started) && (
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
                <b>カードを選んで、人を押す。</b>
                何も選ばずに人を押すと、質問になる。同じものでも、だれに・いつ見せるかで、出てくる答えがちがう。
              </li>
              <li>
                <b>見守ることも、手のひとつ。</b>
                推理を1つ持った探偵は、だまって見ていれば、自分から話す。
              </li>
            </ul>
            <p className="db-intro-goal">1時の「まとめの配信」までに、正しい理由で崩させれば成功。</p>
            {started ? (
              <button type="button" className="db-go" onClick={() => setPanel(null)}>
                もどる
              </button>
            ) : (
              <button type="button" className="db-go" onClick={begin}>
                はじめる
              </button>
            )}
          </div>
        </div>
      )}
      {over && <Result s={view} onRetry={begin} />}
    </div>
  );
}

function Result({ s, onRetry }: { s: DState; onRetry: () => void }) {
  const win = s.result === 'win';
  const missing = MISSING.find((m) => !s.got[m.id]);
  const own = ownCount(s);
  const title = win ? 'やにかわの説は、くずれた' : s.result === 'time' ? '1時。まとめの配信が始まった' : '3人とも、うなずいた';
  const pillars = pillarState(s);
  const flows = useMemo(() => s.flow.filter((f) => f.tone !== 'note' || f.text.startsWith('まだ早かった')), [s.flow]);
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

        <h3>推理のリレー</h3>
        <ol className="db-r-chain">
          {CHAIN.map((id) => {
            const g = s.got[id];
            const x = insight(id)!;
            return (
              <li key={id} className={g ? 'got' : 'miss'}>
                <b>{x.label}</b>
                <small>{g ? `${NAME[g.by]}・${VIA_LABEL[g.via]}・${clockText(g.t)}` : '出なかった'}</small>
              </li>
            );
          })}
        </ol>

        {!win && missing && (
          <div className="db-r-miss">
            <b>足りなかったこと</b>
            <p>{missing.text}</p>
            <p className="hint">ヒント: {missing.hint}</p>
          </div>
        )}

        <div className="db-r-grid">
          <div>
            <h3>探偵</h3>
            <ul className="db-r-dets">
              {DETS.map((d) => (
                <li key={d}>
                  <b>{NAME[d]}</b> {STAGE_LABEL[stage(s, d)]}
                  {swayed(s, d) && <span className="red">（黒田説に染まった）</span>}
                </li>
              ))}
            </ul>
            <p className="db-r-own">
              自分たちで出した推理 <b>{own}</b> / 5　・　氷室が証拠を見せた回数 <b>{s.marks}</b>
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
              {s.op.himuro >= 12 && <span>　…… 氷室を疑う声の理由は「スタッフがよくしゃべるから」。正しい理由ではない。</span>}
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
