/**
 * 紙芝居（prompt-magic と同じ作り）。絵を出して、セリフを1行ずつ送る。
 * クリック / Enter / Space で次へ。「スキップ」で場面ごと飛ばす。
 * 画面は「ゲームの枠」の形（12/7 本人）: 上が絵、下が台座。会話の箱は、上3分の1だけ絵に重ねる。
 * スキップ・音・ログのボタンは、台座に入れてある。
 * この作品では、紙芝居の画面が「配信のモニター」になっている:
 *   - 色:live のページは、LIVE の表示と枠が出る
 *   - 「コメント」の行は、画面の上を右から左へ流れて、待たずに次の行へ進む
 */
import { CgPicture } from './CgPicture';
import { useEffect, useRef, useState } from 'react';
import { SFX_VOLUME, pageSfx, sfxFor, splitComments, spriteIdsOf, stageAt, type StoryPage } from './script';
import { voiceKey } from './voiceKey';
import voiceList from './voices.json';
import { VOICE_CREDIT } from './credit';
import { playBgm, setBgmSound, stopBgm } from './bgm';
import { BGM_PLAN, bgmAt } from './bgmCues';
import { BaseEmblem, EdgeBlur, GameFrame, IconLog, IconSkip, IconSound, LogLine, Panel } from '../ui/Frame';

/** 作ってある声（scripts/voice.mts が書く一覧）。無いセリフは鳴らさない */
const VOICES = new Set<string>(voiceList as string[]);
const SOUND_KEY = 'smaho.sound';
/** ゲームは /play/ にあるので、public/ はひとつ上 */
const IMG_BASE = '../story/';
// 一枚絵（部品ごとに動かす・奥と手前の2枚・1枚）は CgPicture.tsx
/** 立ち絵（背景を切りぬいた絵）。public/sprite/<id>.webp。だれがどの絵かは script.ts の SPRITE_ID */
const SPRITE_BASE = '../sprite/';
const VOICE_BASE = '../voice/';
const SFX_BASE = '../sfx/';
const VOICE_DELAY_MS = 200;
const TYPE_MS = 28;
const COMMENT_WHO = 'コメント';
/** コメントの行は、流してからこの時間で次へ */
const COMMENT_NEXT_MS = 900;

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
/** コメントを流す段（重ならないように順番に使う）。コメントが多い行が続いても重ならないように、段ごとに、次に流してよい時刻をおぼえる */
let lane = 0;
const LANES = 8;
const LANE_GAP_S = 1.7;
const laneFree: number[] = Array(LANES).fill(0);

/**
 * onChoice: 選択肢（【選択】の行）のあるページで、えらんだときに呼ぶ。渡さなければ、えらんだら onDone
 * bgm: どの曲の流れにするか（bgmCues.ts の BGM_PLAN の名前）。渡さなければ、いま鳴っている曲をそのまま続ける（探索の場所ごとの紙芝居など）
 */
export function Kamishibai({ pages, onDone, onChoice, bgm }: { pages: StoryPage[]; onDone: () => void; onChoice?: (choice: string) => void; bgm?: string }) {
  const [pageIdx, setPageIdx] = useState(0);
  // ---- BGM（ページをめくるたびに、そのページの曲にする。同じ曲なら、そのまま続く）
  useEffect(() => {
    if (!bgm) return;
    const t = bgmAt(BGM_PLAN[bgm], pages, pageIdx);
    if (t === 'none') stopBgm();
    else if (t) playBgm(t);
  }, [bgm, pages, pageIdx]);
  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});
  const [flows, setFlows] = useState<Flow[]>([]);
  /** 選択肢を、画面のまん中に出している */
  const [choosing, setChoosing] = useState(false);
  /** ログ（ここまでに読んだ行の一覧）を開いている */
  const [logOpen, setLogOpen] = useState(false);
  const logOpenRef = useRef(false);
  logOpenRef.current = logOpen;
  const logEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (logOpen) logEnd.current?.scrollIntoView();
  }, [logOpen]);
  const page = pages[pageIdx];
  // このページで出るかもしれない立ち絵（差分）を、先に読みこんでおく
  useEffect(() => {
    if (!page) return;
    for (const id of spriteIdsOf(page)) new Image().src = `${SPRITE_BASE}${id}.webp`;
  }, [page]);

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
    for (const k of pageSfx(page)) play(`${SFX_BASE}${k}.mp3`, SFX_VOLUME);
  }, [pageIdx, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    voiceRef.current?.pause();
    if (!soundOn || isComment) return;
    if (line.who === '' || line.sfx) {
      const s = sfxFor(line.sfx ?? line.text);
      if (s) play(`${SFX_BASE}${s}.mp3`, SFX_VOLUME);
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
    setBgmSound(next);
  };

  // 1文字ずつ出す
  useEffect(() => {
    setTyped(0);
    if (isComment) return;
    const t = setInterval(() => setTyped((n) => (n >= line.text.length ? n : n + 1)), TYPE_MS);
    return () => clearInterval(t);
  }, [pageIdx, lineIdx, line.text, isComment]);

  const next = () => {
    if (choosing) return; // 選択肢が出ているあいだは、えらぶまで進まない
    if (typing) return setTyped(line.text.length);
    if (lineIdx + 1 < page.lines.length) return setLineIdx(lineIdx + 1);
    // 選択肢のあるページは、最後まで読んだら、選択肢を出す
    if (page.choices?.length) return setChoosing(true);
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
        setChoosing(false);
      },
    };
  }, [pages]);
  /** スキップ: この先に選択肢があれば、そこで止まる。なければ、最後まで飛ばす */
  const skip = () => {
    if (choosing) return;
    const at = pages.findIndex((p, i) => i >= pageIdx && !!p.choices?.length);
    if (at < 0) return onDone();
    voiceRef.current?.pause();
    setPageIdx(at);
    setLineIdx(pages[at].lines.length - 1);
    setChoosing(true);
  };
  const choose = (c: string) => {
    voiceRef.current?.pause();
    if (onChoice) onChoice(c);
    else onDone();
  };
  const nextRef = useRef(next);
  nextRef.current = next;
  const doneRef = useRef(skip);
  doneRef.current = skip;

  // コメントの行: 画面に流して、少し待って次へ
  useEffect(() => {
    if (!isComment) return;
    const now = performance.now() / 1000;
    const items = splitComments(line.text).map((text, i) => {
      const l = lane++ % LANES;
      const start = Math.max(now + i * 0.35, laneFree[l]);
      laneFree[l] = start + LANE_GAP_S;
      return { id: ++flowId, text, top: 8 + l * 6.5, dur: 6 + ((flowId * 7) % 3), delay: start - now };
    });
    setFlows((f) => [...f.slice(-30), ...items]);
    const t = setTimeout(() => nextRef.current(), COMMENT_NEXT_MS);
    return () => clearTimeout(t);
  }, [pageIdx, lineIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (logOpenRef.current) return; // ログを開いているあいだは、箱のほうで Esc を受ける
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

  // どの絵を出すかは script.ts の stageAt が決める（一枚絵 → 背景＋立ち絵 → 配信の絵）
  const stage = stageAt(page, lineIdx, brokenImg);
  const img = stage.img ? `${IMG_BASE}${stage.img}.jpg` : null;
  const bgName = stage.bg;
  const bg = bgName ? `${IMG_BASE}${bgName}.jpg` : null;
  // 立ち絵は2人まで。だれかがしゃべっているあいだ、もう1人は少し暗くする
  const someoneSpeaks = stage.sprites.some((sp) => sp.speaking);
  // コメントの行のあいだは、直前のセリフを出したままにする
  const shown = isComment ? [...page.lines.slice(0, lineIdx)].reverse().find((l) => l.who !== COMMENT_WHO) : line;

  // ここまでに読んだ行（ログ用）
  const readLines = logOpen ? [...pages.slice(0, pageIdx).flatMap((p) => p.lines), ...page.lines.slice(0, lineIdx + 1)] : [];

  // ボタン（ログ・音・スキップ）。会話の箱の上のふちの右がわに、のせる（12/7 本人）。音は、しるしだけ
  const tools = (
    <span className="ks-tools" onClick={(e) => e.stopPropagation()}>
      <button className="ks-tool" onClick={() => setLogOpen(true)} title="ここまでの会話を見る">
        <IconLog />
        <span>ログ</span>
      </button>
      <button className="ks-tool icon" onClick={toggleSound} title={soundOn ? '音あり（押すと、音なしにする）' : '音なし（押すと、音ありにする）'} aria-label={soundOn ? '音あり' : '音なし'}>
        <IconSound on={soundOn} />
      </button>
      <button className="ks-tool" onClick={skip} title="この場面を飛ばす">
        <IconSkip />
        <span>スキップ</span>
      </button>
    </span>
  );

  return (
    <div className={`ks ks-${page.tone ?? 'plain'}${page.title ? ' ks-titlepage' : ''}`} role="dialog" aria-label="ストーリー" onClick={next}>
      {/* 絵の場所。画面いっぱい（12/7 本人: 一回り小さくすると没入感が消えるので、やめた） */}
      <div className="ks-stage">
        {/* 背景・一枚絵・立ち絵・コメントは、全部この中 */}
        <div className="ks-canvas">
          {img && page.img && <CgPicture key={page.img} base={IMG_BASE} k={page.img} onError={() => setBrokenImg((b) => ({ ...b, [page.img!]: true }))} />}
          {bg && <img key={bgName} className="ks-img ks-bg" src={bg} alt="" onError={() => setBrokenImg((b) => ({ ...b, [bgName!]: true }))} />}
          {/* 立ち絵どうしの重なり順（しゃべっている人が手前）が、文字の箱より上に出ないように、1つの層にまとめる */}
          <div className="ks-sprites">
            {stage.sprites.map((sp) => (
              <img
                key={sp.id.split('-')[0]}
                className={`ks-sprite ks-sprite-${sp.id} ks-sprite-${sp.id.split('-')[0]} pos-${sp.pos}${someoneSpeaks && !sp.speaking ? ' dim' : ''}${sp.speaking ? ' speaking' : ''}`}
                src={`${SPRITE_BASE}${sp.id}.webp`}
                alt=""
                onError={() => setBrokenImg((b) => ({ ...b, [`sprite/${sp.id}`]: true }))}
              />
            ))}
          </div>
          <div className="ks-tint" />
          {page.fx && <div key={`fx-${pageIdx}`} className={`ks-fx ks-fx-${page.fx}`} />}
          {page.tone === 'live' && <div className="ks-live-badge">● LIVE</div>}
          {/* 回想のページ: 色をあせさせて、左上に「回想」と出す（12/22 本人「21:56 のあと 20:30 になってとまどった。回想の見せ方を変える」） */}
          {page.tone === 'memory' && <div className="ks-memory-badge">回想</div>}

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
        </div>
        {/* 画面のはしっこだけ、ぼかす */}
        <EdgeBlur />
        {page.title && (
          <div className="ks-title" key={`t-${pageIdx}`}>
            {page.lines.slice(0, lineIdx + 1).map((l, i) => (
              <div key={i} className={i === 0 ? 'big' : 'small'}>{i === lineIdx ? l.text.slice(0, typed) : l.text}</div>
            ))}
          </div>
        )}
      </div>

      {/* 台座: 上のふちに飾り。下の段に、案内と声のクレジット（ボタンは、会話の箱の上のふちへ移した） */}
      <div className="ks-base">
        <div className="ks-bar">
          <span className="ks-hint">クリック / Enter で次へ</span>
          <span className="ks-credit">{VOICE_CREDIT}</span>
        </div>
      </div>

      {page.title ? null : shown ? (
        // 地の文は、セリフと同じく左から出す（12/22 本人「セリフと同じで」。真ん中から生えてくるのが読みにくい）。【中央】の行（時刻・場所）だけ、まん中
        <div className={`ks-box ${shown.who === undefined || shown.who === 'ナレーション' ? 'narr' : ''}${shown.who === undefined ? ' center' : ''}`}>
          {shown.who && shown.who !== 'ナレーション' ? <div className="ks-who">{shown.who}</div> : null}
          {tools}
          <div className={`ks-text ${shown.who === '' ? 'sfx' : ''}`}>
            {shown === line ? (choosing ? line.text : line.text.slice(0, typed)) : shown.text}
            {!typing && !isComment && !choosing && <span className="ks-next">▼</span>}
          </div>
        </div>
      ) : (
        // 会話の箱が出ていないとき（ページの最初がコメントの行のとき）も、ボタンは押せるようにしておく
        <div className="ks-tools-free">{tools}</div>
      )}

      <GameFrame />
      {/* 枠の上のまん中の飾り */}
      <BaseEmblem />

      {/* 選択肢: 画面のまん中にボタンでならべる（12/7 本人）。えらぶまで、ほかのところを押しても進まない */}
      {choosing && page.choices && (
        // 長い選択肢（探索のヒントの3択など）は、横に広く、字のあいだをつめる
        <div className={`ks-choices${page.choices.some((c) => c.length > 10) ? ' long' : ''}`} onClick={(e) => e.stopPropagation()}>
          {page.choices.map((c) => (
            <button key={c} className="ks-choice" onClick={() => choose(c)}>
              {c}
            </button>
          ))}
        </div>
      )}

      {logOpen && (
        <Panel title="ここまでの会話" sub="ログ" wide onClose={() => setLogOpen(false)}>
          <div className="hub-log">
            {readLines.map((l, i) => (
              <LogLine key={i} l={l} />
            ))}
            <div ref={logEnd} />
          </div>
        </Panel>
      )}
    </div>
  );
}
