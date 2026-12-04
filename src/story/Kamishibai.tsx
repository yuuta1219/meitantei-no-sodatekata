/**
 * 紙芝居（prompt-magic と同じ作り）。全画面に絵を出して、セリフを1行ずつ送る。
 * クリック / Enter / Space で次へ。「スキップ」で場面ごと飛ばす。
 * この作品では、紙芝居の画面が「配信のモニター」になっている:
 *   - 色:live のページは、LIVE の表示と枠が出る
 *   - 「コメント」の行は、画面の上を右から左へ流れて、待たずに次の行へ進む
 */
import { useEffect, useRef, useState } from 'react';
import { sfxFor, splitComments, type StoryPage } from './script';
import { voiceKey } from './voiceKey';
import voiceList from './voices.json';
import { VOICE_CREDIT } from './credit';

/** 作ってある声（scripts/voice.mts が書く一覧）。無いセリフは鳴らさない */
const VOICES = new Set<string>(voiceList as string[]);
const SOUND_KEY = 'smaho.sound';
/** ゲームは /play/ にあるので、public/ はひとつ上 */
const IMG_BASE = '../story/';
/** 立ち絵（背景を切りぬいた絵）。public/sprite/<id>.webp */
/** 配信の画面の中にいる人。「配信:」のあるページでは、この人の行で配信の絵に切りかえる */
const ON_STREAM = 'ミナト';
const SPRITE_BASE = '../sprite/';
const SPRITE_ID: Record<string, string> = { 氷室: 'himuro', やにかわ: 'yanikawa', ミナト: 'minato', 黒田: 'kuroda', 月城: 'tsukishiro', 雨宮: 'kamishiro', 霧生: 'kiryu' };
const VOICE_BASE = '../voice/';
const SFX_BASE = '../sfx/';
const VOICE_DELAY_MS = 200;
const TYPE_MS = 28;
const COMMENT_WHO = 'コメント';
/** コメントの行は、流してからこの時間で次へ */
const COMMENT_NEXT_MS = 900;

function pageSfx(p: StoryPage): string[] {
  const out: string[] = [];
  if (p.tone === 'alarm') out.push('alarm');
  if (p.fx === 'shake') out.push('impact');
  return out;
}

function loadSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

interface Flow {
  id: number;
  text: string;
  top: number;
  dur: number;
  delay: number;
}
let flowId = 0;
/** コメントを流す段（重ならないように順番に使う） */
let lane = 0;
const LANES = 7;

export function Kamishibai({ pages, onDone }: { pages: StoryPage[]; onDone: () => void }) {
  const [pageIdx, setPageIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});
  const [flows, setFlows] = useState<Flow[]>([]);
  const page = pages[pageIdx];
  const line = page.lines[lineIdx];
  const isComment = line.who === COMMENT_WHO;
  const typing = !isComment && typed < line.text.length;

  // ---- 声と効果音
  const [soundOn, setSoundOn] = useState(loadSoundOn);
  const voiceRef = useRef<HTMLAudioElement | null>(null);
  const play = (src: string, volume: number) => {
    const a = new Audio(src);
    a.volume = volume;
    a.play().catch(() => {}); // 自動再生が止められても進められるようにする
    return a;
  };
  useEffect(() => {
    if (!soundOn) return;
    for (const k of pageSfx(page)) play(`${SFX_BASE}${k}.mp3`, 0.27);
  }, [pageIdx, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    voiceRef.current?.pause();
    if (!soundOn || isComment) return;
    if (line.who === '') {
      const s = sfxFor(line.text);
      if (s) play(`${SFX_BASE}${s}.mp3`, 0.36);
    }
    const who = line.who === undefined ? 'ナレーション' : line.who;
    const key = voiceKey(who, line.text);
    if (!VOICES.has(key)) return;
    const t = setTimeout(() => (voiceRef.current = play(`${VOICE_BASE}${key}.mp3`, 1)), VOICE_DELAY_MS);
    return () => clearTimeout(t);
  }, [pageIdx, lineIdx, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => voiceRef.current?.pause(), []);
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (!next) voiceRef.current?.pause();
    try {
      localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    } catch {
      /* 保存できなくてもよい */
    }
  };

  // 1文字ずつ出す
  useEffect(() => {
    setTyped(0);
    if (isComment) return;
    const t = setInterval(() => setTyped((n) => (n >= line.text.length ? n : n + 1)), TYPE_MS);
    return () => clearInterval(t);
  }, [pageIdx, lineIdx, line.text, isComment]);

  const next = () => {
    if (typing) return setTyped(line.text.length);
    if (lineIdx + 1 < page.lines.length) return setLineIdx(lineIdx + 1);
    if (pageIdx + 1 < pages.length) {
      setPageIdx(pageIdx + 1);
      setLineIdx(0);
      return;
    }
    onDone();
  };
  // 開発用: 好きなページ・行へ飛ぶ（例: __ks.go(12, 2)。ページは1から）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __ks: object }).__ks = {
      go: (p: number, l = 0) => {
        setPageIdx(Math.max(0, Math.min(pages.length - 1, p - 1)));
        setLineIdx(l);
      },
    };
  }, [pages]);
  const nextRef = useRef(next);
  nextRef.current = next;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // コメントの行: 画面に流して、少し待って次へ
  useEffect(() => {
    if (!isComment) return;
    const items = splitComments(line.text).map((text, i) => ({
      id: ++flowId,
      text,
      top: 8 + ((lane++ % LANES) * 7),
      dur: 6 + ((flowId * 7) % 3),
      delay: i * 0.35,
    }));
    setFlows((f) => [...f.slice(-30), ...items]);
    const t = setTimeout(() => nextRef.current(), COMMENT_NEXT_MS);
    return () => clearTimeout(t);
  }, [pageIdx, lineIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        nextRef.current();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        doneRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // 一枚絵があれば、それを画面いっぱいに出す。無ければ、背景の上に立ち絵を重ねる
  const img = page.img && !brokenImg[page.img] ? `${IMG_BASE}${page.img}.jpg` : null;
  // いま画面にいる人: いちばん最近しゃべった人。まだだれもしゃべっていなければ、次にしゃべる人
  const isPerson = (l: { who?: string }) => !!l.who && !!SPRITE_ID[l.who];
  const speaker = ([...page.lines.slice(0, lineIdx + 1)].reverse().find(isPerson) ?? page.lines.slice(lineIdx + 1).find(isPerson))?.who;
  // 配信を見ている場面で、画面の中の人がしゃべる行は、配信の絵に切りかえる（立ち絵は出さない）
  const onStream = !img && !!page.stream && speaker === ON_STREAM;
  const bgName = onStream ? page.stream : page.bg;
  const bg = !img && bgName && !brokenImg[bgName] ? `${IMG_BASE}${bgName}.jpg` : null;
  // 【中央】の行（時刻など）のあいだは、立ち絵を出さない
  const spriteId = !img && !onStream && page.bg && speaker && line.who !== undefined ? SPRITE_ID[speaker] : null;
  const sprite = spriteId && !brokenImg[`sprite/${spriteId}`] ? `${SPRITE_BASE}${spriteId}.webp` : null;
  // コメントの行のあいだは、直前のセリフを出したままにする
  const shown = isComment ? [...page.lines.slice(0, lineIdx)].reverse().find((l) => l.who !== COMMENT_WHO) : line;

  return (
    <div className={`ks ks-${page.tone ?? 'plain'}`} role="dialog" aria-label="ストーリー" onClick={next}>
      {img && (
        <img
          key={page.img}
          className="ks-img"
          src={img}
          alt=""
          onError={() => setBrokenImg((b) => ({ ...b, [page.img!]: true }))}
        />
      )}
      {bg && <img key={bgName} className="ks-img ks-bg" src={bg} alt="" onError={() => setBrokenImg((b) => ({ ...b, [bgName!]: true }))} />}
      {sprite && (
        <img
          key={spriteId}
          className={`ks-sprite ks-sprite-${spriteId}`}
          src={sprite}
          alt=""
          onError={() => setBrokenImg((b) => ({ ...b, [`sprite/${spriteId}`]: true }))}
        />
      )}
      <div className="ks-tint" />
      {page.fx && <div key={`fx-${pageIdx}`} className={`ks-fx ks-fx-${page.fx}`} />}
      {page.tone === 'live' && <div className="ks-live-badge">● LIVE</div>}

      <div className="ks-flows" aria-hidden>
        {flows.map((f) => (
          <div
            key={f.id}
            className="ks-flow"
            style={{ top: `${f.top}%`, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}
            onAnimationEnd={() => setFlows((all) => all.filter((x) => x.id !== f.id))}
          >
            {f.text}
          </div>
        ))}
      </div>

      {page.title ? (
        <div className="ks-title" key={`t-${pageIdx}`}>
          {page.lines.slice(0, lineIdx + 1).map((l, i) => (
            <div key={i} className={i === 0 ? 'big' : 'small'}>{i === lineIdx ? l.text.slice(0, typed) : l.text}</div>
          ))}
        </div>
      ) : shown ? (
        <div className={`ks-box ${shown.who === undefined || shown.who === 'ナレーション' ? 'narr' : ''}`}>
          {shown.who && shown.who !== 'ナレーション' ? <div className="ks-who">{shown.who}</div> : null}
          <div className={`ks-text ${shown.who === '' ? 'sfx' : ''}`}>
            {shown === line ? line.text.slice(0, typed) : shown.text}
            {!typing && !isComment && <span className="ks-next">▼</span>}
          </div>
        </div>
      ) : null}

      <button
        className="ks-skip"
        onClick={(e) => {
          e.stopPropagation();
          onDone();
        }}
      >
        スキップ ▶▶
      </button>
      <button
        className="ks-sound"
        onClick={(e) => {
          e.stopPropagation();
          toggleSound();
        }}
        title="声と効果音の ON / OFF"
      >
        {soundOn ? '🔊 音あり' : '🔇 音なし'}
      </button>
      <div className="ks-hint">クリック / Enter で次へ</div>
      <div className="ks-credit">{VOICE_CREDIT}</div>
    </div>
  );
}
