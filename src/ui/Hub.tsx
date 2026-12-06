/**
 * リビングの画面（「育てなきゃ」のあと。育てるパートの前半戦と、ミッドポイントのあとの後半戦）。
 * - リビングに、やにかわ・月城・霧生・雨宮の4人がいる。人を押すと、短い雑談をする（ターンは使わない）
 * - 上の帯: 場所の名前。左上: 針の時計と、のこりの時間。下の帯: 手持ちの手がかり（押すと、絵つきの説明）、地図、これまでの会話のログ
 * - 手がかりを渡す（12/7 本人: アイテムから始める形）:
 *     手がかりを押す → 説明の箱の「だれかに渡す」→ 相手をえらぶ → 確かめる → ターンを1つ使って、会話
 *   決まり（当たり・外れ・ターン）は src/game/raise.ts。渡したあとの会話は、まだ仮（src/game/hub.ts）
 * - 後半戦（raise.mid）: 入りのセリフのあと、決定的な手がかり3つがふえる。そろっている人に、得意の合う決定的な手がかりを渡すと、
 *   その人が真の探偵になる。1人以上いれば「真実を、まかせる」が出て、まかせる相手をえらぶ → エンディング（onEnding）
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HUB_ALL, HUB_FINAL, HUB_HIT, HUB_ITEMS, HUB_MAPS, HUB_MISS, HUB_NEAR, HUB_PEOPLE, HUB_SECOND_START, type HubItem } from '../game/hub';
import { TURNS, anyHit, canEnd, canGive, clock, give, hand, mustEnd, newRaise, ready, truthChoices, type RaiseState, type Truth } from '../game/raise';
import type { StoryLine, StoryPage } from '../story/script';
import { EdgeBlur, GameFrame, IconLog, LogLine, Panel } from './Frame';

/** ゲームのページ（/play/）から見た public/ の場所 */
const PUB = '../';

/** これまでに読んだ話（プロローグ・1章・2章の頭）。ログに出す */
export interface LogSection {
  name: string;
  pages: StoryPage[];
}
type Modal = { kind: 'map' } | { kind: 'log' } | { kind: 'item'; item: HubItem } | { kind: 'confirm'; item: HubItem; person: string } | { kind: 'midpoint' } | { kind: 'truth' } | null;

function IconMap() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </svg>
  );
}
/**
 * 針の時計（左上。12/7 本人: 本物の時計にして、ちゃんと時間がすぎていくように。下に、のこりの時間）。
 * - 秒針は、ずっと動いている
 * - 1ターン使うと、長い針がひとまわりして、短い針が1時間ぶん進む（角度を足していくので、いつも前へ回る）
 */
function HubClock({ turn }: { turn: number }) {
  const left = Math.max(0, TURNS - turn);
  return (
    <div className="hub-clockbox" aria-label={`いまは ${clock(turn)}。船が来るまで、のこり${left}時間`}>
      <svg className="hub-clock" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <radialGradient id="hub-clock-face" cx="50%" cy="38%" r="70%">
            <stop offset="0%" stopColor="#3a2c4a" />
            <stop offset="100%" stopColor="#0e0a17" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="#0b0812" stroke="#d9b56a" strokeWidth="1.6" />
        <circle cx="50" cy="50" r="43.5" fill="url(#hub-clock-face)" stroke="rgba(217,181,106,0.45)" strokeWidth="0.8" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="50" y1={i % 3 === 0 ? 10 : 11.5} x2="50" y2={i % 3 === 0 ? 18 : 15.5} stroke={i % 3 === 0 ? '#ecd39a' : 'rgba(236,211,154,0.6)'} strokeWidth={i % 3 === 0 ? 2 : 1} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />
        ))}
        {/* 朝7時（船が来る時刻）のしるし */}
        <rect x="47.4" y="21" width="5.2" height="5.2" fill="#c0394f" transform="rotate(210 50 50) rotate(45 50 23.6)" />
        <g className="hub-hand" style={{ transform: `rotate(${(22 + turn) * 30}deg)` }}>
          <line x1="50" y1="54" x2="50" y2="27" stroke="#f3e6c4" strokeWidth="3.4" strokeLinecap="round" />
        </g>
        <g className="hub-hand" style={{ transform: `rotate(${turn * 360}deg)` }}>
          <line x1="50" y1="56" x2="50" y2="14.5" stroke="#f3e6c4" strokeWidth="2" strokeLinecap="round" />
        </g>
        <g className="hub-hand-sec">
          <line x1="50" y1="60" x2="50" y2="13" stroke="#c0394f" strokeWidth="0.9" strokeLinecap="round" />
        </g>
        <circle cx="50" cy="50" r="3" fill="#d9b56a" stroke="#0b0812" strokeWidth="0.8" />
      </svg>
      <div className="hub-remain">
        のこり<b>{left}</b>時間
      </div>
    </div>
  );
}

export function Hub({ log, raise, setRaise, onMidpoint, onEnding }: { log: LogSection[]; raise: RaiseState; setRaise: (s: RaiseState) => void; onMidpoint: () => void; onEnding: (t: Truth) => void }) {
  /** いま出している会話（雑談か、手がかりを渡したあとの会話）。id = 明るく残す相手 */
  const [talk, setTalk] = useState<{ id: string; lines: StoryLine[]; line: number } | null>(null);
  /** 人ごとに、次に出す雑談の番号 */
  const [nextTalk, setNextTalk] = useState<Record<string, number>>({});
  /** この画面で聞いた会話（ログに足す） */
  const [heard, setHeard] = useState<StoryLine[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  /** 渡す相手をえらんでいる手がかり */
  const [giving, setGiving] = useState<HubItem | null>(null);
  /** 画面のまん中に、少しのあいだ出すお知らせ */
  const [notice, setNotice] = useState<string[] | null>(null);
  const [floor, setFloor] = useState('f1');
  /** 絵が横にはみ出している（たて長の画面）。横に動かして見る */
  const [wide, setWide] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const logEnd = useRef<HTMLDivElement>(null);
  /** 会話が終わったら入れる、次の状態（手がかりを渡したとき） */
  const pending = useRef<{ state: RaiseState; notice: string[] } | null>(null);

  // たて長の画面では、絵が横にはみ出す（横に動かして見る）。はじめは、まん中を見せる
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    const check = () => setWide(el.scrollWidth > el.clientWidth + 4);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  // ログは、いちばん新しいところ（下）から見せる
  useEffect(() => {
    if (modal?.kind === 'log') logEnd.current?.scrollIntoView();
  }, [modal]);
  // お知らせは、少ししたら消す
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(t);
  }, [notice]);

  const items = hand(raise, HUB_ITEMS);
  const readyNow = ready(raise);
  const playing = !raise.over;
  /** 前半戦で、だれかの手がかりがそろった（ミッドポイントへ進む選択肢を出す） */
  const toMidpoint = !raise.mid && readyNow.length > 0;
  /** 後半戦で、真の探偵が1人以上いる（まかせる相手をえらべる） */
  const toTruth = canEnd(raise);
  /** ターンが尽きた。まかせる相手を、えらぶしかない */
  const forcedTruth = mustEnd(raise);
  const person = talk ? HUB_PEOPLE.find((p) => p.id === talk.id)! : null;
  const line = talk ? talk.lines[talk.line] : null;

  /** たて長の画面では、相手が見えるところまで、絵を動かす */
  const lookAt = (id: string) => {
    const p = HUB_PEOPLE.find((x) => x.id === id);
    const el = scroll.current;
    if (p && el && el.scrollWidth > el.clientWidth) {
      const center = ((p.box[0] + p.box[2] / 2) / 100) * el.scrollWidth;
      el.scrollTo({ left: center - el.clientWidth / 2, behavior: 'smooth' });
    }
  };
  const say = (id: string, lines: StoryLine[]) => {
    setHeard((h) => [...h, ...lines]);
    setTalk({ id, lines, line: 0 });
    lookAt(id);
  };
  /** 人を押した: ふだんは雑談。相手をえらんでいるときは、渡すかどうかを確かめる */
  const pick = (id: string) => {
    if (talk || modal) return;
    if (giving) {
      if (canGive(raise, giving.id, id)) setModal({ kind: 'confirm', item: giving, person: id });
      return;
    }
    const p = HUB_PEOPLE.find((x) => x.id === id)!;
    const n = (nextTalk[id] ?? 0) % p.talks.length;
    setNextTalk((m) => ({ ...m, [id]: n + 1 }));
    say(id, p.talks[n]);
  };
  /** 手がかりを渡す。ターンを1つ使って、会話になる。次の状態は、会話が終わってから入れる */
  const handOver = (item: HubItem, id: string) => {
    const p = HUB_PEOPLE.find((x) => x.id === id)!;
    const { state, result } = give(raise, item, id);
    const news: string[] = [
      result === 'hit' ? `${p.name}の推理が、進んだ` : result === 'final' ? `${p.name}が、答えにたどりついた` : result === 'near' ? 'あと少しで、届きそうだった' : result === 'all' ? '1時間、たった' : '何も、起きなかった',
    ];
    if (!anyHit(raise) && anyHit(state)) news.push('あたらしい手がかりが、3つふえた');
    if (ready(state).length > ready(raise).length) news.push(`${p.name}の手がかりが、そろった`);
    pending.current = { state, notice: news };
    setModal(null);
    setGiving(null);
    say(id, result === 'hit' ? HUB_HIT[item.id] : result === 'final' ? HUB_FINAL[item.id] : result === 'near' ? HUB_NEAR[id] : result === 'all' ? HUB_ALL : HUB_MISS[id]);
  };
  const advance = () => {
    if (!talk) return;
    if (talk.line + 1 < talk.lines.length) return setTalk({ ...talk, line: talk.line + 1 });
    setTalk(null);
    if (pending.current) {
      setRaise(pending.current.state);
      setNotice(pending.current.notice);
      pending.current = null;
    }
  };
  // 後半戦の入り: 氷室のセリフのあと、決定的な手がかり3つがふえる（1回だけ。開発中は effect が2回動くので、ref で止める）
  const introShown = useRef(false);
  useEffect(() => {
    if (!raise.mid || raise.intro2 || introShown.current) return;
    introShown.current = true;
    pending.current = { state: { ...raise, intro2: true }, notice: ['決定的な手がかりが、3つふえた'] };
    say('', HUB_SECOND_START);
  }, [raise.mid, raise.intro2]); // eslint-disable-line react-hooks/exhaustive-deps

  // 会話は、Enter / Space でも進む
  useEffect(() => {
    if (!talk || modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const sections = useMemo(() => log.map((s) => ({ name: s.name, lines: s.pages.flatMap((p) => p.lines) })), [log]);
  // 話しているあいだは、相手のまわりだけ明るくする
  const spot = person ? { '--sx': `${person.box[0] + person.box[2] / 2}%`, '--sy': `${person.box[1] + person.box[3] / 2}%` } : {};
  const nameOf = (id: string) => HUB_PEOPLE.find((p) => p.id === id)?.name ?? id;
  /** 8ターン目でそろったときは、ミッドポイントへ進むしかない（決まり） */
  const forced = raise.turn >= TURNS - 1;

  return (
    <div className={`hub${talk ? ' talking' : ''}${giving ? ' giving' : ''}`}>
      <div className="hub-scroll" ref={scroll}>
        <div className="hub-stage">
          <img className="hub-bg" src={`${PUB}hub/living.jpg`} alt="夜のリビング" draggable={false} />
          <div className="hub-shade" style={spot as React.CSSProperties} />
          {HUB_PEOPLE.map((p) => {
            const done = !!giving && !canGive(raise, giving.id, p.id);
            const hits = raise.hits[p.id]?.length ?? 0;
            const isFinal = raise.finals.includes(p.id);
            return (
              <button
                key={p.id}
                className={`hub-spot${talk?.id === p.id ? ' on' : ''}${done ? ' done' : ''}${isFinal ? ' final' : ''}`}
                style={{ left: `${p.box[0]}%`, top: `${p.box[1]}%`, width: `${p.box[2]}%`, height: `${p.box[3]}%` }}
                onClick={() => pick(p.id)}
                disabled={done}
                aria-label={giving ? `${p.name}に渡す` : `${p.name}と話す`}
              >
                <span className="hub-name">
                  {p.name}
                  {hits > 0 && <em className="hub-pips">{'◆'.repeat(hits)}</em>}
                  {isFinal && <em className="hub-pips final">◆</em>}
                </span>
                {done && <span className="hub-done">渡した</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 画面のはしっこだけ、ぼかす（絵の上、帯やボタンの下） */}
      <EdgeBlur />

      <header className="hub-head">
        <div className="hub-place">
          <i />
          <span>リビング</span>
          <i />
        </div>
      </header>

      <HubClock turn={raise.turn} />
      <GameFrame />

      {/* 下の帯: まん中に手持ちの手がかり、左右に地図とログ。話しているあいだと、相手をえらんでいるあいだは、かくす */}
      <footer className="hub-foot">
        <button className="hub-dock" onClick={() => setModal({ kind: 'map' })} aria-label="地図を開く">
          <span className="hub-dock-icon">
            <IconMap />
          </span>
          <span className="hub-dock-label">地図</span>
        </button>
        <div className={`hub-tray${items.length > 6 ? ' many full' : items.length > 3 ? ' many' : ''}`} aria-label="手持ちの手がかり">
          <i className="hub-corner tl" />
          <i className="hub-corner tr" />
          <i className="hub-corner bl" />
          <i className="hub-corner br" />
          <div className="hub-tray-cap">手持ち</div>
          <div className="hub-tray-items">
            {items.map((it) => (
              <button key={it.id} className={`hub-item${it.stage === 3 ? ' key' : ''}`} onClick={() => setModal({ kind: 'item', item: it })} aria-label={it.name}>
                <span className="hub-item-pic">
                  <img src={`${PUB}${it.img}`} alt="" />
                </span>
                <span className="hub-item-name">{it.name}</span>
              </button>
            ))}
          </div>
        </div>
        <button className="hub-dock" onClick={() => setModal({ kind: 'log' })} aria-label="これまでの会話を見る">
          <span className="hub-dock-icon">
            <IconLog />
          </span>
          <span className="hub-dock-label">ログ</span>
        </button>
      </footer>

      {/* 下の帯の上に出す、ひとことの案内。前半戦でだれかがそろったら、ミッドポイントへ進む選択肢に。後半戦で真の探偵がいれば、「真実を、まかせる」に変わる */}
      {!talk && !giving && playing && !toMidpoint && !toTruth && <div className="hub-tip">{wide ? '◀　横に動かして、話したい人をえらぶ　▶' : '話したい人を、えらぶ'}</div>}
      {!talk && !giving && playing && toMidpoint && (
        <button className="hub-option" onClick={() => setModal({ kind: 'midpoint' })}>
          廊下の記録を、やにかわに見せる
        </button>
      )}
      {!talk && !giving && playing && toTruth && (
        <button className="hub-option" onClick={() => setModal({ kind: 'truth' })}>
          真実を、まかせる
        </button>
      )}

      {/* 渡す相手をえらんでいるあいだの帯 */}
      {giving && !talk && (
        <div className="hub-givebar">
          <span className="hub-givebar-pic">
            <img src={`${PUB}${giving.img}`} alt="" />
          </span>
          <span className="hub-givebar-text">
            <small>だれに渡す？</small>
            <b>{giving.name}</b>
          </span>
          <button className="hub-btn" onClick={() => setGiving(null)}>
            やめる
          </button>
        </div>
      )}

      {line && (
        <div className="hub-talk" onClick={advance}>
          <div className="ks-box" key={`${talk!.id}-${talk!.line}`}>
            <div className="ks-who">{line.who}</div>
            <div className="ks-text">
              {line.text}
              <span className="ks-next">▼</span>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="hub-notice" key={notice.join('/')}>
          {notice.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </div>
      )}

      {modal?.kind === 'item' && (
        <Panel title={modal.item.name} sub={modal.item.stage === 3 ? '決定的な手がかり' : '手がかり'} onClose={() => setModal(null)}>
          <div className="hub-item-img">
            <img src={`${PUB}${modal.item.img}`} alt={modal.item.name} />
          </div>
          <p className="hub-item-text">{modal.item.text}</p>
          {playing && (
            <div className="hub-actions">
              <button
                className="hub-btn primary"
                onClick={() => {
                  setGiving(modal.item);
                  setModal(null);
                }}
              >
                だれかに渡す
              </button>
            </div>
          )}
        </Panel>
      )}
      {modal?.kind === 'confirm' && (
        <Panel title={`${nameOf(modal.person)}に、渡す`} sub="確かめる" onClose={() => setModal(null)}>
          <p className="hub-item-text">
            「{modal.item.name}」を、{nameOf(modal.person)}に渡します。{'\n'}1時間、たちます（いまは {clock(raise.turn)}。船は、朝の 7:00）。
          </p>
          <div className="hub-actions">
            <button className="hub-btn" onClick={() => setModal(null)}>
              やめる
            </button>
            <button className="hub-btn primary" onClick={() => handOver(modal.item, modal.person)}>
              渡す
            </button>
          </div>
        </Panel>
      )}
      {modal?.kind === 'midpoint' && (
        <Panel title="廊下の記録を、やにかわに見せる" sub="えらぶ" onClose={forced ? undefined : () => setModal(null)}>
          <p className="hub-item-text">1階の廊下のカメラの記録（21:56）を、やにかわさんに見せます。{'\n'}話が、先へ進みます。</p>
          <div className="hub-actions">
            {!forced && (
              <button className="hub-btn" onClick={() => setModal(null)}>
                まだ見せない
              </button>
            )}
            <button className="hub-btn primary" onClick={onMidpoint}>
              見せる
            </button>
          </div>
        </Panel>
      )}
      {raise.over && !raise.mid && !talk && (
        <Panel title="朝 7:00" sub="時間切れ">
          <p className="hub-item-text">船が来た。{'\n'}黒田さんが、つれていかれる。{'\n'}（この終わり方の話は、まだ作っていません）</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => setRaise(newRaise())}>
              夜のはじめに、もどる
            </button>
          </div>
        </Panel>
      )}
      {/* 後半戦: ターンが尽きて、真の探偵がいない → バッドエンドの話へ */}
      {raise.over && raise.mid && !talk && (
        <Panel title="朝 7:00" sub="時間切れ">
          <p className="hub-item-text">船が来た。{'\n'}だれも、本当のことに、届かなかった。</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => onEnding('bad')}>
              朝を、むかえる
            </button>
          </div>
        </Panel>
      )}
      {/* 後半戦: だれに真実をまかせるか。ターンが尽きたら、えらぶしかない */}
      {(modal?.kind === 'truth' || forcedTruth) && toTruth && !talk && (
        <Panel title="だれに、真実をまかせる？" sub={forcedTruth ? '朝 7:00' : 'えらぶ'} onClose={forcedTruth ? undefined : () => setModal(null)}>
          <p className="hub-item-text">
            {forcedTruth ? '船が来る。' : 'まだ、時間は残っています。'}
            {'\n'}まかせた人が、みんなの前で話します。
          </p>
          <div className="hub-actions hub-truths">
            {truthChoices(raise).map((t) => (
              <button key={t} className="hub-btn primary" onClick={() => onEnding(t)}>
                {t === 'all' ? '3人、全員に' : nameOf(t)}
              </button>
            ))}
            {!forcedTruth && (
              <button className="hub-btn" onClick={() => setModal(null)}>
                まだ、まかせない
              </button>
            )}
          </div>
        </Panel>
      )}
      {modal?.kind === 'map' && (
        <Panel title="館の地図" sub="地図" wide onClose={() => setModal(null)}>
          <nav className="hub-tabs">
            {HUB_MAPS.map((m) => (
              <button key={m.id} className={floor === m.id ? 'on' : ''} onClick={() => setFloor(m.id)}>
                {m.name}
              </button>
            ))}
          </nav>
          <div className="hub-map">
            <img key={floor} src={`${PUB}map/${floor}.jpg`} alt={`${HUB_MAPS.find((m) => m.id === floor)?.name}の地図`} />
          </div>
        </Panel>
      )}
      {modal?.kind === 'log' && (
        <Panel title="これまでの会話" sub="ログ" wide onClose={() => setModal(null)}>
          <div className="hub-log">
            {sections.map((s) => (
              <div key={s.name}>
                <h3>{s.name}</h3>
                {s.lines.map((l, i) => (
                  <LogLine key={i} l={l} />
                ))}
              </div>
            ))}
            {heard.length > 0 && (
              <div>
                <h3>リビング</h3>
                {heard.map((l, i) => (
                  <LogLine key={i} l={l} />
                ))}
              </div>
            )}
            <div ref={logEnd} />
          </div>
        </Panel>
      )}
    </div>
  );
}
