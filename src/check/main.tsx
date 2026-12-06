/**
 * 絵と声の確認ページ（作る人用）。開発サーバーの /check/ で開く（本番には出ない。vite.config.ts の入力に入れていない）。
 * 台本（story/ep1.txt）の全ページを上から並べて、絵と声をまとめて確かめる。
 *   - 左: ゲームと同じ見た目の画面（絵・立ち絵・色）。ゲームの CSS（.ks-*）をそのまま使う
 *   - 右: ページの一覧。行をクリックすると、その行の声が鳴る。「続けて再生」で、選んだ行から最後まで順番に鳴る
 * どの行でどの絵を出すかは、紙芝居と同じ stageAt（src/story/script.ts）で決める。
 * 台本と声の一覧（voices.json）は、変わるとすぐ読みなおす（開発サーバーの機能）。
 */
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import ep1 from '../../story/ep1.txt?raw';
import { hasVoice } from '../../harness.config.mts';
import { CAST } from '../cast/cast';
import speakers from '../cast/speakers.json';
import { pageSfx, parseScript, sfxFor, splitComments, stageAt, type StoryLine, type StoryPage } from '../story/script';
import { VOICE_CREDIT } from '../story/credit';
import { BaseEmblem, EdgeBlur, GameFrame, IconLog, IconSkip, IconSound } from '../ui/Frame';
import { voiceKey } from '../story/voiceKey';
import voiceList from '../story/voices.json';
import '../ui/styles.css';
import './check.css';

/** このページは /check/ にあるので、public/ はひとつ上（ゲームの /play/ と同じ） */
const IMG = '../story/';
const SPRITE = '../sprite/';
const VOICE = '../voice/';
const SFX = '../sfx/';
const COMMENT = 'コメント';
const NARRATOR = 'ナレーション';
/** 続けて再生するとき、声が終わってから次の行までの間 */
const GAP_MS = 250;
/** 声のない行（効果音など）で待つ時間。コメントはゲームと同じ 900 */
const NO_VOICE_MS = 700;
const COMMENT_MS = 900;
const RATES = [1, 1.5, 2];
const FLAG_KEY = 'check.flags';

const VOICES = new Set<string>(voiceList as string[]);
const SPEAKERS = speakers as Record<string, string>;
const ELEVEN_NAME: Record<string, string> = Object.fromEntries(CAST.flatMap((c) => c.eleven ?? []).map((e) => [e.voiceId, e.name]));

interface Section {
  name: string;
  pages: StoryPage[];
  /** 全部の行を上から順に（p = ページ、l = ページの中の行） */
  rows: { p: number; l: number }[];
}
const SC = parseScript(ep1);
const SECTIONS: Section[] = [{ name: 'プロローグ', pages: SC.prologue }, ...SC.chapters.map((c) => ({ name: c.title, pages: [...c.before, ...c.after] }))]
  .filter((s) => s.pages.length > 0)
  .map((s) => ({ ...s, rows: s.pages.flatMap((pg, p) => pg.lines.map((_, l) => ({ p, l }))) }));

/** その行の声のファイル名。声をつけない行（コメント・効果音）は null。決め方は scripts/voice.mts と同じ */
function voiceOf(line: StoryLine): string | null {
  const who = line.who === undefined ? NARRATOR : line.who;
  return hasVoice(who) ? voiceKey(who, line.text) : null;
}
/** 声の作り方（public/voice/spoken.json の1つぶん）を、読める形にする */
function howOf(how: string | undefined): { engine: string; sent: string } | null {
  if (!how) return null;
  try {
    const a = JSON.parse(how) as (string | number)[];
    if (a[0] === 'eleven') return { engine: `${ELEVEN_NAME[String(a[1])] ?? 'ElevenLabs'}（${a[2]}）`, sent: String(a[3]) };
    return { engine: `VOICEVOX: ${SPEAKERS[String(a[0])] ?? `話者${a[0]}`}`, sent: String(a[4]) };
  } catch {
    return null;
  }
}
/** 声が鳴らせるか。spoken は作った声の記録（まだ読めていないあいだは、一覧だけで決める） */
function voiceReady(key: string, spoken: Record<string, string> | null): boolean {
  return VOICES.has(key) && (!spoken || spoken[key] !== undefined);
}
const picLabel = (p: StoryPage) => (p.img ? `絵 ${p.img}` : p.bg ? `背景 ${p.bg}` : p.tone === 'black' ? '黒い画面' : '絵の指定なし');
const lineLabel = (l: StoryLine) => (l.who === undefined ? `【中央】${l.text}` : l.who === '' ? `【効果音】${l.text}` : l.who === NARRATOR ? l.text : `${l.who}「${l.text}」`);
const flagId = (sec: string, p: number, l: number) => `${sec}:${p + 1}:${l + 1}`;
const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v));

function loadFlags(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(FLAG_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
/** URL の「#1章-13」から、開く場所を決める */
function fromHash(): { sec: number; cur: number } {
  const m = decodeURIComponent(location.hash.slice(1)).match(/^(.*)-(\d+)$/);
  const sec = m ? SECTIONS.findIndex((s) => s.name === m[1]) : -1;
  if (!m || sec < 0) return { sec: 0, cur: 0 };
  const cur = SECTIONS[sec].rows.findIndex((r) => r.p === Number(m[2]) - 1);
  return { sec, cur: Math.max(0, cur) };
}

/** ゲームと同じ見た目の画面。決まった大きさ（横 1280×720 / たて 390×844）で作って、枠に合わせて縮める */
function Screen({ page, lineIdx, tall }: { page: StoryPage; lineIdx: number; tall: boolean }) {
  const W = tall ? 390 : 1280;
  const H = tall ? 844 : 720;
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);
  const line = page.lines[lineIdx];
  const st = stageAt(page, lineIdx);
  const isComment = line.who === COMMENT;
  // コメントの行のあいだは、直前のセリフを出したままにする（ゲームと同じ）
  const shown = isComment ? [...page.lines.slice(0, lineIdx)].reverse().find((l) => l.who !== COMMENT) : line;
  const missing = [st.img, st.bg, ...st.sprites.map((sp) => `sprite/${sp.id}`)].filter((n): n is string => !!n && broken[n]);
  const someoneSpeaks = st.sprites.some((sp) => sp.speaking);
  const bad = (name: string) => () => setBroken((b) => ({ ...b, [name]: true }));
  // ゲームの文字の大きさは画面の幅で決まる（clamp と vw）。ここでは、作った大きさ（W）で計算しなおす
  const vw = W / 100;
  const style = {
    width: W,
    height: H,
    transform: `scale(${scale})`,
    '--ck-text': `${clamp(16.8, 2.4 * vw, 21.6)}px`,
    '--ck-big': `${clamp(25.6, 5 * vw, 48)}px`,
    '--ck-flow': `${clamp(16, 2.4 * vw, 24)}px`,
    '--ck-box-bottom': `${H * 0.05}px`,
  } as CSSProperties;
  return (
    <div ref={ref} className={`ck-screen ${tall ? 'tall' : ''}`} style={{ aspectRatio: `${W} / ${H}` }}>
      <div className={`ks ks-${page.tone ?? 'plain'}${page.title ? ' ks-titlepage' : ''}`} style={style}>
        {/* ゲーム（src/story/Kamishibai.tsx）と同じ形: 絵の場所 → 台座 → 会話の箱 → ふちの枠 */}
        <div className="ks-stage">
          <div className="ks-canvas">
            {st.img && !broken[st.img] && <img key={st.img} className="ks-img" src={`${IMG}${st.img}.jpg`} alt="" onError={bad(st.img)} />}
            {st.bg && !broken[st.bg] && <img key={st.bg} className="ks-img ks-bg" src={`${IMG}${st.bg}.jpg`} alt="" onError={bad(st.bg)} />}
            <div className="ks-sprites">
              {st.sprites
                .filter((sp) => !broken[`sprite/${sp.id}`])
                .map((sp) => (
                  <img key={sp.id} className={`ks-sprite ks-sprite-${sp.id} pos-${sp.pos}${someoneSpeaks && !sp.speaking ? ' dim' : ''}${sp.speaking ? ' speaking' : ''}`} src={`${SPRITE}${sp.id}.webp`} alt="" onError={bad(`sprite/${sp.id}`)} />
                ))}
            </div>
            <div className="ks-tint" />
            {page.tone === 'live' && <div className="ks-live-badge">● LIVE</div>}
            {isComment && (
              <div className="ck-flows">
                {splitComments(line.text).map((t, i) => (
                  <div key={i} className="ck-flow" style={{ top: `${14 + i * 9}%`, right: `${4 + (i % 3) * 12}%` }}>
                    {t}
                  </div>
                ))}
              </div>
            )}
          </div>
          <EdgeBlur />
          {page.title && (
            <div className="ks-title">
              {page.lines.slice(0, lineIdx + 1).map((l, i) => (
                <div key={i} className={i === 0 ? 'big' : 'small'}>{l.text}</div>
              ))}
            </div>
          )}
        </div>
        <div className="ks-base">
          <div className="ks-bar">
            <span className="ks-hint">クリック / Enter で次へ</span>
            <span className="ks-credit">{VOICE_CREDIT}</span>
            <span className="ks-tools">
              <span className="ks-tool"><IconLog /><span>ログ</span></span>
              <span className="ks-tool"><IconSound on /><span>音あり</span></span>
              <span className="ks-tool"><IconSkip /><span>スキップ</span></span>
            </span>
          </div>
        </div>
        {!page.title && shown ? (
          <div className={`ks-box ${shown.who === undefined || shown.who === NARRATOR ? 'narr' : ''}`}>
            {shown.who && shown.who !== NARRATOR ? <div className="ks-who">{shown.who}</div> : null}
            <div className={`ks-text ${shown.who === '' ? 'sfx' : ''}`}>{shown.text}</div>
          </div>
        ) : null}
        <GameFrame />
        <BaseEmblem />
      </div>
      {missing.length > 0 && <div className="ck-miss">絵のファイルがない: {missing.join('、')}</div>}
    </div>
  );
}

/** 一覧の小さい絵。ゲームと同じ色（夜・回想など）をかける。下を暗くする影（.ks-tint）は、小さいと絵が見えなくなるので、かけない */
function Thumb({ page, same }: { page: StoryPage; same: boolean }) {
  const name = page.img ?? page.bg;
  const [bad, setBad] = useState(false);
  return (
    <div className={`ks ks-${page.tone ?? 'plain'} ck-thumb ${same ? 'same' : ''}`}>
      {name && !bad && <img className={`ks-img ${page.img ? '' : 'ks-bg'}`} loading="lazy" src={`${IMG}${name}.jpg`} alt="" onError={() => setBad(true)} />}
      {bad ? <span className="ck-thumb-note miss">絵がない</span> : !name ? <span className={`ck-thumb-note ${page.tone === 'black' ? '' : 'miss'}`}>{page.tone === 'black' ? '黒い画面' : '絵の指定なし'}</span> : null}
    </div>
  );
}

interface PageProps {
  sec: Section;
  p: number;
  /** このページの最初の行が、全体の何行目か */
  first: number;
  /** いま選んでいる行（このページに無ければ -1） */
  curL: number;
  flags: Record<string, string>;
  spoken: Record<string, string> | null;
  onPick: (cur: number) => void;
}
/** 一覧の1ページぶん。選んでいる行が変わったページだけ描きなおす */
const PageCard = memo(function PageCard({ sec, p, first, curL, flags, spoken, onPick }: PageProps) {
  const page = sec.pages[p];
  const prev = sec.pages[p - 1];
  const same = !!prev && (prev.img ?? prev.bg) === (page.img ?? page.bg) && prev.tone === page.tone;
  return (
    <section className={`ck-page ${curL >= 0 ? 'cur' : ''}`}>
      <Thumb page={page} same={same} />
      <div className="ck-body">
        <div className="ck-pid">
          ページ{p + 1}
          <span>
            {picLabel(page)}
            {page.stream ? ` ／ 配信 ${page.stream}` : ''}
            {page.tone ? ` ／ 色 ${page.tone}` : ''}
            {page.fx ? ` ／ 演出 ${page.fx}` : ''}
          </span>
        </div>
        {page.lines.map((l, i) => {
          const key = voiceOf(l);
          const todo = key !== null && !voiceReady(key, spoken);
          const kind = l.who === undefined ? 'center' : l.who === '' ? 'sfx' : l.who === NARRATOR ? 'narr' : l.who === COMMENT ? 'comment' : 'say';
          return (
            <button key={i} id={`r${first + i}`} className={`ck-line ${kind} ${i === curL ? 'cur' : ''} ${todo ? 'todo' : ''}`} onClick={() => onPick(first + i)}>
              {kind === 'say' || kind === 'comment' ? <span className="who">{l.who}</span> : kind === 'center' ? <span className="tag">中央</span> : kind === 'sfx' ? <span className="tag">効果音</span> : null}
              <span className="tx">{kind === 'say' || kind === 'comment' ? `「${l.text}」` : l.text}</span>
              {todo && <span className="badge">声がまだ無い</span>}
              {flags[flagId(sec.name, p, i)] !== undefined && <span className="flag">⚑</span>}
            </button>
          );
        })}
        {page.choices && <div className="ck-choices">選択肢（画面のまん中に出る）: {page.choices.join(' ／ ')}</div>}
      </div>
    </section>
  );
});

function App() {
  const [pos, setPos] = useState(() => ({ ...fromHash(), sound: false, tick: 0 }));
  const [auto, setAutoState] = useState(false);
  const [rate, setRate] = useState(1);
  const [tall, setTall] = useState(false);
  const [spoken, setSpoken] = useState<Record<string, string> | null>(null);
  const [flags, setFlags] = useState<Record<string, string>>(loadFlags);
  const [copied, setCopied] = useState(false);
  const autoRef = useRef(false);
  const rateRef = useRef(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastPage = useRef('');
  const setAuto = (v: boolean) => {
    autoRef.current = v;
    setAutoState(v);
  };

  const sec = SECTIONS[pos.sec];
  const row = sec.rows[pos.cur];
  const page = sec.pages[row.p];
  const line = page.lines[row.l];

  // 声の作り方の記録（どの声で、どんな文を読ませたか）
  useEffect(() => {
    fetch(`${VOICE}spoken.json`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: Record<string, string>) => setSpoken(d))
      .catch(() => setSpoken(null));
  }, []);

  // 選んだ行の声を鳴らす。続けて再生のときは、終わったら次の行へ
  useEffect(() => {
    history.replaceState(null, '', `#${encodeURIComponent(sec.name)}-${row.p + 1}`);
    if (!pos.sound) return;
    let alive = true;
    let timer = 0;
    const sounds: HTMLAudioElement[] = [];
    const play = (src: string, volume: number) => {
      const a = new Audio(src);
      a.volume = volume;
      a.play().catch(() => {});
      sounds.push(a);
      return a;
    };
    const next = (ms: number) => {
      if (!autoRef.current) return;
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (pos.cur + 1 < sec.rows.length) setPos((x) => ({ ...x, cur: x.cur + 1, sound: true, tick: x.tick + 1 }));
        else setAuto(false);
      }, ms / rateRef.current);
    };
    // ページに入ったときの音と、【効果音】の行の音（ゲームと同じ）
    const pageKey = `${pos.sec}:${row.p}`;
    if (lastPage.current !== pageKey) for (const k of pageSfx(page)) play(`${SFX}${k}.mp3`, 0.27);
    lastPage.current = pageKey;
    if (line.who === '') {
      const k = sfxFor(line.text);
      if (k) play(`${SFX}${k}.mp3`, 0.36);
    }
    const key = voiceOf(line);
    if (key && VOICES.has(key)) {
      const a = play(`${VOICE}${key}.mp3`, 1);
      a.playbackRate = rateRef.current;
      a.onended = () => next(GAP_MS);
      a.onerror = () => next(NO_VOICE_MS);
      audioRef.current = a;
    } else next(line.who === COMMENT ? COMMENT_MS : NO_VOICE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
      for (const a of sounds) a.pause();
    };
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    rateRef.current = rate;
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate]);

  // 選んだ行が見えるところまで、一覧を動かす
  useEffect(() => {
    // 開いたときと、続けて再生のときは、まん中に。クリックや ↑↓ のときは、見えていれば動かさない
    document.getElementById(`r${pos.cur}`)?.scrollIntoView({ block: auto || pos.tick === 0 ? 'center' : 'nearest', behavior: pos.tick === 0 ? 'auto' : 'smooth' });
  }, [pos.sec, pos.cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (cur: number) => setPos((x) => ({ ...x, cur, sound: true, tick: x.tick + 1 }));
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const onPick = useRef((cur: number) => pickRef.current(cur)).current;
  const step = (d: number) => setPos((x) => ({ ...x, cur: clamp(0, x.cur + d, SECTIONS[x.sec].rows.length - 1), sound: true, tick: x.tick + 1 }));
  const toggleAuto = () => {
    const v = !autoRef.current;
    setAuto(v);
    // 止めるときは、鳴っている声も止める
    setPos((x) => ({ ...x, sound: v, tick: x.tick + 1 }));
  };
  const openSection = (i: number) => {
    setAuto(false);
    setPos((x) => ({ sec: i, cur: 0, sound: false, tick: x.tick + 1 }));
    window.scrollTo({ top: 0 });
  };

  // ---- しるし（気になる行。あとでまとめてコピーして、直す人に渡す）
  const curFlag = flagId(sec.name, row.p, row.l);
  const saveFlags = (f: Record<string, string>) => {
    setFlags(f);
    try {
      localStorage.setItem(FLAG_KEY, JSON.stringify(f));
    } catch {
      /* 保存できなくてもよい */
    }
  };
  const toggleFlag = () => {
    const f = { ...flags };
    if (f[curFlag] !== undefined) delete f[curFlag];
    else f[curFlag] = `${sec.name} ページ${row.p + 1}（${picLabel(page)}） ${lineLabel(line)}`;
    saveFlags(f);
  };
  const flagCount = Object.keys(flags).length;
  const copyFlags = () => {
    // 台本の順にならべる（台本が変わって場所が無くなったしるしは、うしろに足す）
    const inOrder = SECTIONS.flatMap((s) => s.rows.map((r) => flagId(s.name, r.p, r.l))).filter((id) => flags[id] !== undefined);
    const rest = Object.keys(flags).filter((id) => !inOrder.includes(id));
    void navigator.clipboard.writeText([...inOrder, ...rest].map((id) => flags[id]).join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  // ---- キーボード: Space = 続けて再生／止める、↑↓ = 前後の行、F = しるし
  const keyRef = useRef({ toggleAuto, step, toggleFlag });
  keyRef.current = { toggleAuto, step, toggleFlag };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = keyRef.current;
      const act = e.key === ' ' ? k.toggleAuto : e.key === 'ArrowDown' ? () => k.step(1) : e.key === 'ArrowUp' ? () => k.step(-1) : e.key === 'f' || e.key === 'F' ? k.toggleFlag : null;
      if (!act) return;
      e.preventDefault();
      // ボタンにフォーカスが残っていると、Space でそのボタンも押されてしまう
      (document.activeElement as HTMLElement | null)?.blur?.();
      act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 声がまだ無い行（台本を直したあと、声を作っていないとき）
  const todos = useMemo(() => sec.rows.map((r, i) => ({ i, key: voiceOf(sec.pages[r.p].lines[r.l]) })).filter((x) => x.key !== null && !voiceReady(x.key, spoken)).map((x) => x.i), [sec, spoken]);
  const firsts = useMemo(() => {
    let n = 0;
    return sec.pages.map((pg) => {
      const f = n;
      n += pg.lines.length;
      return f;
    });
  }, [sec]);

  const key = voiceOf(line);
  const how = key ? howOf(spoken?.[key]) : null;
  const sfxName = line.who === '' ? sfxFor(line.text) : undefined;
  return (
    <div className="ck">
      <header className="ck-top">
        <h1>絵と声の確認</h1>
        <nav>
          {SECTIONS.map((s, i) => (
            <button key={s.name} className={i === pos.sec ? 'on' : ''} onClick={() => openSection(i)}>
              {s.name}
              <small>{s.pages.length}ページ</small>
            </button>
          ))}
        </nav>
        {todos.length > 0 && (
          <button className="ck-todo" onClick={() => pick(todos.find((i) => i > pos.cur) ?? todos[0])}>
            声がまだ無い行 {todos.length} ▶
          </button>
        )}
      </header>

      <main className="ck-main">
        <aside className="ck-stage">
          <Screen page={page} lineIdx={row.l} tall={tall} />
          <div className="ck-ctl">
            <button className={`ck-play ${auto ? 'on' : ''}`} onClick={toggleAuto}>
              {auto ? '■ 止める' : '▶ 続けて再生'}
            </button>
            <button onClick={() => step(-1)}>↑ 前</button>
            <button onClick={() => step(1)}>↓ 次</button>
            <button onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}>速さ ×{rate}</button>
            <button className={tall ? 'on' : ''} onClick={() => setTall(!tall)}>
              スマホのたて画面
            </button>
            <button className={flags[curFlag] !== undefined ? 'on' : ''} onClick={toggleFlag}>
              ⚑ しるし
            </button>
          </div>
          <dl className="ck-info">
            <dt>場所</dt>
            <dd>
              {sec.name} ページ{row.p + 1} ／ {picLabel(page)}
              {page.tone ? ` ／ 色 ${page.tone}` : ''}
              {page.fx ? ` ／ 演出 ${page.fx}` : ''}
            </dd>
            <dt>声</dt>
            <dd className={key && !voiceReady(key, spoken) ? 'miss' : ''}>
              {key === null
                ? line.who === COMMENT
                  ? 'なし（コメントは、画面を流れるだけ）'
                  : sfxName
                    ? `なし（効果音 ${sfxName}.mp3 が鳴る）`
                    : 'なし'
                : !voiceReady(key, spoken)
                  ? 'まだ作っていない（scripts/voice.mts を動かすと作る）'
                  : (how?.engine ?? '（作り方の記録を読みこみ中）')}
            </dd>
            {key && how && (
              <>
                <dt>読ませた文</dt>
                <dd>{how.sent}</dd>
              </>
            )}
          </dl>
          <p className="ck-hint">行をクリックすると、その行の声が鳴る。Space = 続けて再生／止める、↑↓ = 前後の行、F = しるし。</p>
        </aside>

        <div className="ck-list">
          {sec.pages.map((_, p) => (
            <PageCard key={`${sec.name}-${p}`} sec={sec} p={p} first={firsts[p]} curL={row.p === p ? row.l : -1} flags={flags} spoken={spoken} onPick={onPick} />
          ))}
        </div>
      </main>

      {flagCount > 0 && (
        <div className="ck-flags">
          ⚑ しるし {flagCount}件
          <button onClick={copyFlags}>{copied ? 'コピーした' : 'まとめてコピー'}</button>
          <button
            onClick={() => {
              if (window.confirm(`しるし ${flagCount}件を、全部はずす？`)) saveFlags({});
            }}
          >
            全部はずす
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
