/**
 * リビングの画面（「育てなきゃ」のあと。育てるパートの土台）。
 * - リビングに、やにかわ・月城・霧生・雨宮の4人がいる。人を押すと、短い雑談をする
 * - 上の帯: 場所の名前。下の帯: 手持ちの手がかり（押すと、絵つきの説明）、地図、これまでの会話のログ
 * 手がかりを渡す・ターンが進む、などの仕組みは、まだ無い（12/6 は、画面だけ）。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HUB_ITEMS, HUB_MAPS, HUB_PEOPLE, type HubItem } from '../game/hub';
import type { StoryLine, StoryPage } from '../story/script';

/** ゲームのページ（/play/）から見た public/ の場所 */
const PUB = '../';
const NARRATOR = 'ナレーション';
const COMMENT = 'コメント';

/** これまでに読んだ話（プロローグ・1章・2章の頭）。ログに出す */
export interface LogSection {
  name: string;
  pages: StoryPage[];
}
type Modal = { kind: 'map' } | { kind: 'log' } | { kind: 'item'; item: HubItem } | null;

function IconMap() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </svg>
  );
}
function IconLog() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3.5h10.5a2 2 0 0 1 2 2V20l-3-1.8-3 1.8-3-1.8-3 1.8V5.5a2 2 0 0 0-2-2z" />
      <path d="M9.5 8.5h5.5M9.5 12h5.5" />
    </svg>
  );
}

/** わくのある箱（地図・ログ・手がかりの説明）。外がわを押すか、Esc で閉じる */
function Panel({ title, sub, wide, onClose, children }: { title: string; sub?: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="hub-veil" onClick={onClose}>
      <section className={`hub-panel${wide ? ' wide' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <i className="hub-corner tl" />
        <i className="hub-corner tr" />
        <i className="hub-corner bl" />
        <i className="hub-corner br" />
        <header className="hub-panel-head">
          {sub && <small>{sub}</small>}
          <h2>{title}</h2>
          <button className="hub-close" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

/** ログの1行 */
function LogLine({ l }: { l: StoryLine }) {
  if (l.who === undefined) return <div className="hub-log-center">{l.text}</div>;
  if (l.who === '') return <div className="hub-log-sfx">{l.text}</div>;
  if (l.who === NARRATOR) return <div className="hub-log-narr">{l.text}</div>;
  return (
    <div className={`hub-log-line${l.who === COMMENT ? ' comment' : ''}`}>
      <b>{l.who}</b>
      <span>「{l.text}」</span>
    </div>
  );
}

export function Hub({ log }: { log: LogSection[] }) {
  /** いま話している相手と、何行目か */
  const [talk, setTalk] = useState<{ id: string; talk: number; line: number } | null>(null);
  /** 人ごとに、次に出す雑談の番号 */
  const [nextTalk, setNextTalk] = useState<Record<string, number>>({});
  /** この画面で聞いた雑談（ログに足す） */
  const [heard, setHeard] = useState<StoryLine[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  const [floor, setFloor] = useState('f1');
  /** 絵が横にはみ出している（たて長の画面）。横に動かして見る */
  const [wide, setWide] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const logEnd = useRef<HTMLDivElement>(null);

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

  const person = talk ? HUB_PEOPLE.find((p) => p.id === talk.id)! : null;
  const lines = person && talk ? person.talks[talk.talk] : [];
  const line = talk ? lines[talk.line] : null;

  const start = (id: string) => {
    if (talk || modal) return;
    const p = HUB_PEOPLE.find((x) => x.id === id)!;
    const n = (nextTalk[id] ?? 0) % p.talks.length;
    setNextTalk((m) => ({ ...m, [id]: n + 1 }));
    setHeard((h) => [...h, ...p.talks[n]]);
    setTalk({ id, talk: n, line: 0 });
    // たて長の画面では、話す相手が見えるところまで、絵を動かす
    const el = scroll.current;
    if (el && el.scrollWidth > el.clientWidth) {
      const center = ((p.box[0] + p.box[2] / 2) / 100) * el.scrollWidth;
      el.scrollTo({ left: center - el.clientWidth / 2, behavior: 'smooth' });
    }
  };
  const advance = () => {
    if (!talk) return;
    setTalk(talk.line + 1 < lines.length ? { ...talk, line: talk.line + 1 } : null);
  };
  // 雑談は、Enter / Space でも進む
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

  return (
    <div className={`hub${talk ? ' talking' : ''}`}>
      <div className="hub-scroll" ref={scroll}>
        <div className="hub-stage">
          <img className="hub-bg" src={`${PUB}hub/living.jpg`} alt="夜のリビング" draggable={false} />
          <div className="hub-shade" style={spot as React.CSSProperties} />
          {HUB_PEOPLE.map((p) => (
            <button
              key={p.id}
              className={`hub-spot${talk?.id === p.id ? ' on' : ''}`}
              style={{ left: `${p.box[0]}%`, top: `${p.box[1]}%`, width: `${p.box[2]}%`, height: `${p.box[3]}%` }}
              onClick={() => start(p.id)}
              aria-label={`${p.name}と話す`}
            >
              <span className="hub-name">{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      <header className="hub-head">
        <div className="hub-place">
          <i />
          <span>リビング</span>
          <i />
        </div>
      </header>

      {/* 下の帯: まん中に手持ちの手がかり、左右に地図とログ（12/6 本人: 手持ち・地図・ログは下に置く）。話しているあいだは、かくす */}
      <footer className="hub-foot">
        <button className="hub-dock" onClick={() => setModal({ kind: 'map' })} aria-label="地図を開く">
          <span className="hub-dock-icon">
            <IconMap />
          </span>
          <span className="hub-dock-label">地図</span>
        </button>
        <div className="hub-tray" aria-label="手持ちの手がかり">
          <i className="hub-corner tl" />
          <i className="hub-corner tr" />
          <i className="hub-corner bl" />
          <i className="hub-corner br" />
          <div className="hub-tray-cap">手持ち</div>
          <div className="hub-tray-items">
            {HUB_ITEMS.map((it) => (
              <button key={it.id} className="hub-item" onClick={() => setModal({ kind: 'item', item: it })} aria-label={it.name}>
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

      {!talk && <div className="hub-tip">{wide ? '◀　横に動かして、話したい人をえらぶ　▶' : '話したい人を、えらぶ'}</div>}

      {line && (
        <div className="hub-talk" onClick={advance}>
          <div className="ks-box" key={`${talk!.id}-${talk!.talk}-${talk!.line}`}>
            <div className="ks-who">{line.who}</div>
            <div className="ks-text">
              {line.text}
              <span className="ks-next">▼</span>
            </div>
          </div>
        </div>
      )}

      {modal?.kind === 'item' && (
        <Panel title={modal.item.name} sub="手がかり" onClose={() => setModal(null)}>
          <div className="hub-item-img">
            <img src={`${PUB}${modal.item.img}`} alt={modal.item.name} />
          </div>
          <p className="hub-item-text">{modal.item.text}</p>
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
