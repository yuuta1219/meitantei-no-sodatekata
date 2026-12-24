/**
 * 紙芝居（prompt-magic と同じ作り）。絵を出して、セリフを1行ずつ送る。
 * クリック / Enter / Space で次へ。「スキップ」で場面ごと飛ばす。
 * 画面は「ゲームの枠」の形（12/7 本人）: 上が絵、下が台座。会話の箱は、上3分の1だけ絵に重ねる。
 * 台座の下の段がフッター（12/22 本人「オートとかセーブとか入れるならフッターを」）: ログ・オート・スキップ・セーブ・ロード・メモ・音・設定。
 * パネル（ログ・セーブ・ロード・メモ・設定）は src/ui/SystemHost.tsx。ログは章ごとに残す（src/story/history.ts）。
 * この作品では、紙芝居の画面が「配信のモニター」になっている:
 *   - 色:live のページは、LIVE の表示と枠が出る
 *   - 「コメント」の行は、画面の上を右から左へ流れて、待たずに次の行へ進む
 *   - ミナトの配信の絵が出ているあいだは、右はしにコメント欄（動かない。赤スパ・青スパつき。src/story/streamChat.ts）
 * 絵は全画面（12/23 夜 本人。styles.css の .ks-canvas）: 一枚絵は画面の幅に合わせる（スマホの横持ちは全部見せる）、背景は画面いっぱい。
 * 会話は箱なし。画面の下から 35% まで暗くして（.ks-under）、明朝体の文字を浮かせる。名前の下に赤い糸
 * 「絵を見る」（フッター・右クリック・H キー）で、会話の文字とフッターを消して、絵だけを見られる。どこかを押すか、もう一度で、もどる
 */
import { CgPicture, cgUrls } from './CgPicture';
import { BloodSplash } from './BloodSplash';
import { useEffect, useRef, useState } from 'react';
import { SFX_VOLUME, pageSfx, sfxFor, splitComments, spriteIdsOf, stageAt, type StoryPage } from './script';
import { TYPE_MS, bySpeed, getPanel, openPanel, setSettings, speedNow, useSettings, volOf } from '../ui/settings';
import { SpeedButton } from '../ui/SpeedButton';
import { pushLog } from './history';
import { markCg } from './gallery';
import { useSaveWhere } from '../game/saves';
import { isVideo, transFor, type TransKind } from './transitions';
import { TransitionLayer, coverMs, revealMs, type TransState } from '../ui/Transition';
import { voiceKey } from './voiceKey';
import { toKanji } from './kanji';
import voiceList from './voices.json';
import { playBgm, stopBgm } from './bgm';
import { BGM_PLAN, bgmAt } from './bgmCues';
import { BaseEmblem, EdgeBlur, GameFrame, IconLog, IconSkip, IconSound } from '../ui/Frame';
import { chatFor, scTier } from './streamChat';
import { channelAudio } from '../ui/iosAudio';

/** 作ってある声（scripts/voice.mts が書く一覧）。無いセリフは鳴らさない */
const VOICES = new Set<string>(voiceList as string[]);
/** ゲームは /play/ にあるので、public/ はひとつ上 */
const IMG_BASE = '../story/';
/** 先読みした画像（同じものを何度も頼まない） */
const PRELOADED = new Set<string>();
function preload(src: string) {
  if (PRELOADED.has(src)) return;
  PRELOADED.add(src);
  new Image().src = src;
}
// 一枚絵（部品ごとに動かす・奥と手前の2枚・1枚）は CgPicture.tsx
/** 立ち絵（背景を切りぬいた絵）。public/sprite/<id>.webp。だれがどの絵かは script.ts の SPRITE_ID */
const SPRITE_BASE = '../sprite/';
const VOICE_BASE = '../voice/';
const SFX_BASE = '../sfx/';
const VOICE_DELAY_MS = 200;
const COMMENT_WHO = 'コメント';
/** コメントの行は、流してからこの時間で次へ */
const COMMENT_NEXT_MS = 900;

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
 * showChoice: 出す選択肢をしぼる（プロローグの「なにもしない」は、真エンドを見た人だけ。12/22 本人）
 * goOnChoices: えらんだら、紙芝居を終えずに、そのまま次のページへ進む選択肢（プロローグの「殴る」）
 * holdChoice: えらんだときに呼ぶ。true を返したら、選択肢を出したままにする（上に確認の画面を重ねる）
 * pickRef: 外から選択肢をえらぶための入れもの（確認の画面で「殴る」を押したら、紙芝居の「殴る」をえらんだことにする）
 * bgm: どの曲の流れにするか（bgmCues.ts の BGM_PLAN の名前）。渡さなければ、いま鳴っている曲をそのまま続ける（探索の場所ごとの紙芝居など）
 * chapter: ログの章の名前（「1章」など）。セーブのスロットにも出す
 * savable: false なら、この紙芝居のページからはセーブしない（探索の場所ごとの紙芝居。地図からのセーブになる）
 * start: ロードしたとき、このページ・行から始める
 * enter / exit: 始まるとき・終わるときの演出（ふつうは章の始まりと終わりなので iris。探索の場所ごとの紙芝居は zaza）。ページの切りかえは transitions.ts の transFor
 */
export function Kamishibai({
  pages,
  onDone,
  onChoice,
  showChoice,
  goOnChoices,
  holdChoice,
  pickRef,
  bgm,
  chapter = 'そのほか',
  savable = true,
  start,
  enter = 'iris',
  exit = 'iris',
}: {
  pages: StoryPage[];
  onDone: () => void;
  onChoice?: (choice: string) => void;
  showChoice?: (choice: string) => boolean;
  goOnChoices?: string[];
  holdChoice?: (choice: string) => boolean;
  pickRef?: { current: ((choice: string) => void) | null };
  bgm?: string;
  chapter?: string;
  savable?: boolean;
  start?: { page: number; line: number };
  enter?: TransKind;
  exit?: TransKind;
}) {
  const [pageIdx, setPageIdx] = useState(() => Math.min(Math.max(0, start?.page ?? 0), pages.length - 1));
  // ---- BGM（ページをめくるたびに、そのページの曲にする。同じ曲なら、そのまま続く）
  useEffect(() => {
    if (!bgm) return;
    const t = bgmAt(BGM_PLAN[bgm], pages, pageIdx);
    if (t === 'none') stopBgm();
    else if (t) playBgm(t);
  }, [bgm, pages, pageIdx]);
  const [lineIdx, setLineIdx] = useState(() => Math.min(Math.max(0, start?.line ?? 0), (pages[Math.min(start?.page ?? 0, pages.length - 1)]?.lines.length ?? 1) - 1));
  const settings = useSettings();
  // ---- 場面がかわるときの演出（src/story/transitions.ts・src/ui/Transition.tsx）。演出のあいだは、押しても進まない
  const [tr, setTr] = useState<TransState | null>(() => (enter === 'cut' ? null : { kind: enter, phase: 'reveal', id: 0 }));
  const trRef = useRef(tr);
  trRef.current = tr;
  const trTimers = useRef<number[]>([]);
  const trId = useRef(0);
  useEffect(() => {
    if (enter === 'cut') return;
    const t = window.setTimeout(() => setTr(null), revealMs(enter));
    trTimers.current.push(t);
    const timers = trTimers.current;
    return () => timers.forEach((x) => window.clearTimeout(x));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 隠す → swap（ページを切りかえる・次の画面へ）→ あらわす */
  const runTrans = (kind: TransKind, swap: () => void, reveal = true) => {
    if (kind === 'cut') return swap();
    const id = ++trId.current;
    setTr({ kind, phase: 'cover', id });
    trTimers.current.push(
      window.setTimeout(() => {
        swap();
        if (!reveal) return;
        setTr({ kind, phase: 'reveal', id });
        trTimers.current.push(window.setTimeout(() => setTr((x) => (x?.id === id ? null : x)), revealMs(kind)));
      }, coverMs(kind)),
    );
  };
  /** 紙芝居ごとのしるし（ログで、同じ行を2回入れないため） */
  const sheetId = useRef(`${chapter}:${pages[0]?.lines[0]?.text ?? ''}`).current;
  const [typed, setTyped] = useState(0);
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});
  const [flows, setFlows] = useState<Flow[]>([]);
  /** 選択肢を、画面のまん中に出している */
  const [choosing, setChoosing] = useState(false);
  /** 会話の箱を消して、絵だけを見ている（12/23 本人「箱を消して絵だけ見る機能、これもほしい」） */
  const [peek, setPeek] = useState(false);
  const peekRef = useRef(peek);
  peekRef.current = peek;
  const page = pages[pageIdx];
  // 先に読みこんでおく: このページで出るかもしれない立ち絵（差分）と、このページ（文の途中で出る一枚絵）・次の2ページの一枚絵と背景
  // （12/24 本人「そうしよ」。スマホで、ページをめくってから絵が遅れて出ないように）
  useEffect(() => {
    if (!page) return;
    for (const id of spriteIdsOf(page)) preload(`${SPRITE_BASE}${id}.webp`);
    for (const p of [page, pages[pageIdx + 1], pages[pageIdx + 2]]) {
      if (!p) continue;
      if (p.img) for (const u of cgUrls(IMG_BASE, p.img)) preload(u);
      if (p.bg) preload(`${IMG_BASE}${p.bg}.jpg`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const line = page.lines[lineIdx];
  /** 画面に出す文（ひらがなに開いた言葉を漢字にもどす。12/22 本人。src/story/kanji.ts）。声・立ち絵の差分・ログ・セーブには、もとの line.text を使う */
  const text = toKanji(line.text);
  const isComment = line.who === COMMENT_WHO;
  const typing = !isComment && typed < text.length;

  // ---- 記録: 一枚絵のページを出したら、見つけた CG にする（src/story/gallery.ts）
  useEffect(() => {
    markCg(page.img);
  }, [pageIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- ログ（章ごと）に、出した行を入れる
  useEffect(() => {
    pushLog(chapter, line, `${sheetId}:${pageIdx}:${lineIdx}`);
  }, [pageIdx, lineIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- セーブするときの「どこから」（このページ・この行から）
  useSaveWhere(() =>
    savable
      ? {
          where: `${chapter}（${pageIdx + 1}ページ目）`,
          text: (isComment ? '' : line.text).slice(0, 40),
          page: pageIdx,
          line: lineIdx,
        }
      : null,
  );

  // ---- 声と効果音（音量は設定。src/ui/settings.ts）
  const soundOn = !settings.mute;
  const voiceRef = useRef<HTMLAudioElement | null>(null);
  /** いまの行の声が終わったか（オート用）。声の無い行は、はじめから true */
  const [voiceDone, setVoiceDone] = useState(true);
  // iPhone では、押した瞬間に用意した入れ物を使いまわす（src/ui/iosAudio.ts。PC・Android は new Audio と同じ）
  const play = (src: string, volume: number, rate = 1, ch: 'voice' | 'sfx' = 'sfx') => {
    const a = channelAudio(ch, src);
    a.volume = volume;
    // 声だけ速さをかける（効果音は 1 のまま。音の高さは変えない＝preservesPitch は既定の true）
    a.playbackRate = rate;
    a.play().catch(() => {}); // 自動再生が止められても進められるようにする
    return a;
  };
  useEffect(() => {
    if (!soundOn) return;
    for (const k of pageSfx(page)) play(`${SFX_BASE}${k}.mp3`, SFX_VOLUME * volOf('sfx'));
  }, [pageIdx, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    voiceRef.current?.pause();
    setVoiceDone(true);
    if (!soundOn || isComment) return;
    if (line.who === '' || line.sfx) {
      const s = sfxFor(line.sfx ?? line.text);
      if (s) play(`${SFX_BASE}${s}.mp3`, SFX_VOLUME * volOf('sfx'));
    }
    const who = line.who === undefined ? 'ナレーション' : line.who;
    const key = voiceKey(who, line.text);
    if (!VOICES.has(key) || volOf('voice') <= 0) return;
    setVoiceDone(false);
    const t = setTimeout(() => {
      const a = play(`${VOICE_BASE}${key}.mp3`, volOf('voice'), speedNow(), 'voice');
      a.onended = a.onerror = () => setVoiceDone(true);
      voiceRef.current = a;
    }, bySpeed(VOICE_DELAY_MS));
    return () => clearTimeout(t);
  }, [pageIdx, lineIdx, soundOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => voiceRef.current?.pause(), []);
  // 声の音量と速さを、設定を動かしたらすぐ変える
  useEffect(() => {
    if (voiceRef.current) {
      voiceRef.current.volume = volOf('voice');
      voiceRef.current.playbackRate = speedNow();
    }
  }, [settings]);
  const toggleSound = () => {
    if (soundOn) voiceRef.current?.pause();
    setSettings({ mute: soundOn });
  };

  // 1文字ずつ出す（速さは設定。「すぐ」なら全部いっぺんに）
  // 速さ（設定の speed）で割る。「すぐ」は 0 のまま
  const typeMs = TYPE_MS[settings.text] / speedNow();
  useEffect(() => {
    if (isComment) return setTyped(0);
    if (typeMs <= 0) return setTyped(text.length);
    setTyped(0);
    const t = setInterval(() => setTyped((n) => (n >= text.length ? n : n + 1)), typeMs);
    return () => clearInterval(t);
  }, [pageIdx, lineIdx, text, isComment, typeMs]);

  const next = () => {
    if (peekRef.current) return setPeek(false); // 絵だけを見ているときは、押したら箱をもどすだけ（進まない）
    if (trRef.current) return; // 場面がかわる演出のあいだは進まない
    if (choosing) return; // 選択肢が出ているあいだは、えらぶまで進まない
    if (typing) return setTyped(text.length);
    if (lineIdx + 1 < page.lines.length) return setLineIdx(lineIdx + 1);
    // 選択肢のあるページは、最後まで読んだら、選択肢を出す
    if (page.choices?.length) return setChoosing(true);
    if (pageIdx + 1 < pages.length) {
      const to = pageIdx + 1;
      runTrans(transFor(page, pages[to]), () => {
        setPageIdx(to);
        setLineIdx(0);
      });
      return;
    }
    voiceRef.current?.pause();
    runTrans(exit, onDone, false);
  };
  // 開発用: 好きなページ・行へ飛ぶ（例: __ks.go(12, 2)。ページは1から）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __ks: object }).__ks = {
      go: (p: number, l = 0) => {
        const i = Math.max(0, Math.min(pages.length - 1, p - 1));
        setPageIdx(i);
        setLineIdx(Math.max(0, Math.min(pages[i].lines.length - 1, l)));
        setChoosing(false);
      },
    };
  }, [pages]);
  /** スキップ: この先に選択肢があれば、そこで止まる。なければ、最後まで飛ばす */
  const skip = () => {
    if (choosing || trRef.current) return;
    const at = pages.findIndex((p, i) => i >= pageIdx && !!p.choices?.length);
    if (at < 0) {
      voiceRef.current?.pause();
      return runTrans(exit, onDone, false);
    }
    voiceRef.current?.pause();
    setPageIdx(at);
    setLineIdx(pages[at].lines.length - 1);
    setChoosing(true);
  };
  const choose = (c: string) => {
    if (trRef.current) return;
    voiceRef.current?.pause();
    if (holdChoice?.(c)) return;
    setChoosing(false);
    // そのまま次のページへ（プロローグの「殴る」）
    if (goOnChoices?.includes(c) && pageIdx + 1 < pages.length) {
      const to = pageIdx + 1;
      runTrans(transFor(page, pages[to]), () => {
        setPageIdx(to);
        setLineIdx(0);
      });
      return;
    }
    runTrans(exit, () => (onChoice ? onChoice(c) : onDone()), false);
  };
  const choices = (page.choices ?? []).filter((c) => !showChoice || showChoice(c));
  if (pickRef) pickRef.current = choose;
  const nextRef = useRef(next);
  nextRef.current = next;
  const doneRef = useRef(skip);
  doneRef.current = skip;

  // オート（12/22 β版の感想）: 文が出きって、声が終わったら、設定の秒数だけ待って次へ。声の無い行は、文の長さぶん読む時間をとる。選択肢では止まる
  useEffect(() => {
    if (!settings.auto || isComment || choosing || typing || !voiceDone || peek) return;
    const read = VOICES.has(voiceKey(line.who === undefined ? 'ナレーション' : line.who, line.text)) && soundOn ? 0 : Math.min(4000, 600 + [...line.text].length * 70);
    // 読む時間とオートの間も、速さで割る（12/23 本人「4倍速」）
    const t = setTimeout(() => {
      if (!getPanel()) nextRef.current();
    }, bySpeed(read + settings.autoWait * 1000));
    return () => clearTimeout(t);
  }, [settings.auto, settings.autoWait, settings.speed, isComment, choosing, typing, voiceDone, peek, pageIdx, lineIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // コメントの行: 画面に流して、少し待って次へ
  useEffect(() => {
    if (!isComment) return;
    const now = performance.now() / 1000;
    const items = splitComments(line.text).map((c, i) => {
      const l = lane++ % LANES;
      const start = Math.max(now + i * 0.35, laneFree[l]);
      laneFree[l] = start + LANE_GAP_S;
      return { id: ++flowId, text: toKanji(c), top: 8 + l * 6.5, dur: 6 + ((flowId * 7) % 3), delay: start - now };
    });
    setFlows((f) => [...f.slice(-30), ...items]);
    const t = setTimeout(() => nextRef.current(), bySpeed(COMMENT_NEXT_MS));
    return () => clearTimeout(t);
  }, [pageIdx, lineIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getPanel()) return; // パネル（ログ・設定など）を開いているあいだは、パネルのほうで Esc を受ける
      // H キーで、絵だけを見る／もどる。絵だけを見ているときは、どのキーでも、もどるだけ
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        return setPeek((x) => !x);
      }
      if (peekRef.current) {
        e.preventDefault();
        e.stopPropagation();
        return setPeek(false);
      }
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
  /** 一枚絵のページか（背景の絵 bg/… を一枚絵の欄に出しているときは、背景あつかい）。一枚絵は画面の幅に合わせ、背景は画面いっぱい（styles.css の .ks-on-cg） */
  const onCg = !!img && !stage.img?.startsWith('bg/');
  // ミナトの配信の絵が出ているあいだだけ、右はしにコメント欄（12/23 本人「赤スパとか読まれる形のコメントが表示された方がいい。討論と同じ感じで」）
  const chat = (page.stream && bgName === page.stream) || stage.img === 'bg/stream' ? chatFor(page) : null;
  // 立ち絵は2人まで。だれかがしゃべっているあいだ、もう1人は少し暗くする
  const someoneSpeaks = stage.sprites.some((sp) => sp.speaking);
  // コメントの行のあいだは、直前のセリフを出したままにする
  const shown = isComment ? [...page.lines.slice(0, lineIdx)].reverse().find((l) => l.who !== COMMENT_WHO) : line;

  // フッター（台座の下の段）。12/22 本人「オートとかセーブとか入れるなら、フッターを」
  const foot = (
    <nav className="ks-foot" aria-label="メニュー" onClick={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => openPanel('log')} title="これまでの会話を、章ごとに見る">
        <IconLog />
        ログ
      </button>
      <button type="button" className={settings.auto ? 'on' : ''} data-sfx="toggle" onClick={() => setSettings({ auto: !settings.auto })} title="声が終わったら、自動で次へ">
        オート
      </button>
      <SpeedButton className="ks-speed" />
      <button type="button" onClick={skip} title="この場面を最後まで飛ばす（選択肢があれば、そこで止まる）">
        <IconSkip />
        スキップ
      </button>
      <button type="button" onClick={() => openPanel('save')} title="このページからセーブ">
        セーブ
      </button>
      <button type="button" onClick={() => openPanel('load')}>
        ロード
      </button>
      <button type="button" onClick={() => openPanel('memo')} title="人物と、手に入れた手がかり">
        メモ
      </button>
      <button type="button" data-sfx="open" onClick={() => setPeek(true)} title="会話の箱を消して、絵だけを見る（右クリック・H キーでも。どこかを押すと、もどる）">
        絵を見る
      </button>
      <button type="button" className="icon" data-sfx="toggle" onClick={toggleSound} title={soundOn ? '音あり（押すと、音を止める）' : '音なし（押すと、音を出す）'} aria-label={soundOn ? '音あり' : '音なし'}>
        <IconSound on={soundOn} />
      </button>
      <button type="button" onClick={() => openPanel('settings')} title="音量・文字の速さ">
        設定
      </button>
    </nav>
  );

  return (
    <div
      className={`ks ks-${page.tone ?? 'plain'}${page.title ? ' ks-titlepage' : ''}${isVideo(page) ? ' ks-memory ks-video' : ''}${peek ? ' ks-peek' : ''}${onCg ? ' ks-on-cg' : ''}`}
      role="dialog"
      aria-label="ストーリー"
      onClick={next}
      onContextMenu={(e) => {
        // 右クリックで、絵だけを見る／もどる（ブラウザのメニューは出さない）
        e.preventDefault();
        if (!page.title) setPeek((x) => !x);
      }}
    >
      {/* 絵の場所（12/23 夜 本人が /layout/ で決めた形。styles.css の .ks-canvas）。まわりのぼかし（モザイク）は出さない（本人「モザイク違和感ある」）。
          一枚絵は画面の幅に合わせる（スマホの横持ちは、絵を全部見せる）。背景は画面いっぱいに拡大してよい（本人「背景パターンは別に拡大して OK」） */}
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
          {page.tone === 'live' && <div className="ks-live-badge">● LIVE</div>}
          {/* 回想のページ: 色をあせさせて、左上に「回想」と出す（12/22 本人「21:56 のあと 20:30 になってとまどった。回想の見せ方を変える」）。
              ひなのの昔の動画は、同じ色で「動画」（12/22 本人「回想じゃなくて動画」） */}
          {isVideo(page) ? <div className="ks-memory-badge video">▶ 動画</div> : page.tone === 'memory' && <div className="ks-memory-badge">回想</div>}

          {chat && (
            <aside className="ks-chat" aria-label="配信のコメント">
              {chat.map((c, i) =>
                c.yen ? (
                  <div key={i} className={`ks-sc ${scTier(c.yen)}`}>
                    <div className="ks-sc-head">
                      <b>{c.user}</b>
                      <strong>¥{c.yen.toLocaleString()}</strong>
                    </div>
                    <span>{toKanji(c.text)}</span>
                  </div>
                ) : (
                  <div key={i} className="ks-m">
                    <b>{c.user}</b>
                    <span>{toKanji(c.text)}</span>
                  </div>
                ),
              )}
            </aside>
          )}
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
        {/* 色味（下を暗く・LIVE の赤いふち・夕方の色）と、フラッシュ・血しぶきは、絵の四角だけでなく画面ぜんたいに（四角のふちに線が出ないように） */}
        <div className="ks-tint" />
        {/* 会話の箱のかわりに、画面の下から 35% まで暗くして、文字を浮かせる（12/23 夜 本人） */}
        <div className="ks-under" />
        {page.fx && <div key={`fx-${pageIdx}`} className={`ks-fx ks-fx-${page.fx}`} />}
        {/* 演出:blood = 血しぶきがついて、下へたれる（プロローグの「ゴッ」のあと。12/22 本人） */}
        {page.fx === 'blood' && <BloodSplash key={`blood-${pageIdx}`} src={`${IMG_BASE}fx/blood.jpg`} />}
        {/* 画面のはしっこだけ、ぼかす */}
        <EdgeBlur />
        {page.title && (
          <div className="ks-title" key={`t-${pageIdx}`}>
            {page.lines.slice(0, lineIdx + 1).map((l, i) => (
              <div key={i} className={i === 0 ? 'big' : 'small'}>{i === lineIdx ? text.slice(0, typed) : toKanji(l.text)}</div>
            ))}
          </div>
        )}
      </div>

      {/* フッター: ボタンだけ。声のクレジットは、設定のパネルのいちばん下へ移した（12/23 夜 本人「左下の音声の何使ってますよは消して」。VOICEVOX の規約でゲームの中にも書くので。SystemHost.tsx） */}
      <div className="ks-base">
        <div className="ks-bar">
          {foot}
        </div>
      </div>

      {page.title ? null : shown ? (
        // 地の文は、セリフと同じく左から出す（12/22 本人「セリフと同じで」。真ん中から生えてくるのが読みにくい）。【中央】の行（時刻・場所）だけ、まん中
        <div className={`ks-box ${shown.who === undefined || shown.who === 'ナレーション' ? 'narr' : ''}${shown.who === undefined ? ' center' : ''}`}>
          {/* data-who: 名前の札を、人ごとの色にするとき用（12/23 名前の出し方の試し。src/layout/layout.css） */}
          {shown.who && shown.who !== 'ナレーション' ? (
            <div className="ks-who" data-who={shown.who}>
              {shown.who}
            </div>
          ) : null}
          <div className={`ks-text ${shown.who === '' ? 'sfx' : ''}`}>
            {shown === line ? (choosing ? text : text.slice(0, typed)) : toKanji(shown.text)}
            {!typing && !isComment && !choosing && <span className="ks-next">▼</span>}
          </div>
        </div>
      ) : null}

      {peek && <div className="ks-peek-hint">押すと、もどる</div>}
      <TransitionLayer t={tr} />
      <GameFrame />
      {/* 枠の上のまん中の飾り */}
      <BaseEmblem />

      {/* 選択肢: 画面のまん中にボタンでならべる（12/7 本人）。えらぶまで、ほかのところを押しても進まない */}
      {choosing && choices.length > 0 && (
        // 長い選択肢（探索のヒントの3択など）は、横に広く、字のあいだをつめる
        <div className={`ks-choices${choices.some((c) => c.length > 10) ? ' long' : ''}`} onClick={(e) => e.stopPropagation()}>
          {choices.map((c) => (
            // 出すのは漢字にした文。えらんだときに渡すのは、もとの文（App.tsx の onChoice・showChoice が、もとの文でくらべる）
            <button key={c} className="ks-choice" onClick={() => choose(c)}>
              {toKanji(c)}
            </button>
          ))}
        </div>
      )}

    </div>
  );
}
