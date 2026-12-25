/**
 * 画面の流れ（法廷パロ。12/21 本人「一旦これで作って」）:
 *   タイトル → 開幕（20時30分、氷室がミナトを殴る。story/opening.txt）→ タイトルが出る → プロローグ → 1章（ページ1〜41 → 練習の討論「やにかわの推理」→ ページ59〜。12/22）→ 2章 カフェ → 探索1（入りの紙芝居 → 地図）→ 討論1「地下の密室」
 *     （時間切れは、なくした。12/24 本人「間違えていい回数で」）
 *   → 2章 ボタン（直す案入り）→ 2章 選択 → 自供する → 狂人END ／ なにもしない → 2章 確定（直す案入り）→ ケーキの箱
 *   → 探索2 → 討論2「やにかわの説を崩す」
 *     真の探偵が0人 → バッドエンド（船）／3人 → 真エンド（三人の答え）／1〜2人 →「真実を、まかせる」で1人 → その人のエンディング
 *   真の探偵 = 討論1・2で自分の論点を氷室に言われずに全部気づき、探索でエンディングの手がかり（雨宮は靴、月城は動機の3つ）も持っている探偵
 *
 * 前の流れ（リビングの画面で手がかりを渡す。下）は、コードは残してあるが、流れからは外した（開発用の __dev.go('hub') で入れる）:
 *   タイトル → プロローグ（紙芝居）→ 1章（紙芝居）→ タイトルが出る → 2章の頭の回想（カフェ）→ リビングの画面（育てるパートの前半戦。手がかりを渡す）
 *   → だれかの手がかりがそろう →「廊下の記録を、やにかわに見せる」→ ミッドポイントの話（ボタン・選択）→ まん中の選択肢
 *       自供する → 狂人END → タイトル
 *       なにもしない → 確定・回想2 → リビングにもどる（後半戦。決定的な手がかりを渡す）→「真実を、まかせる」→ エンディング → タイトル
 *       （エンディングの話は、まだ前の台本のもの。仮）
 *   前の形（遊び方 → [1時間ごとの場面 → 調査] ×9 → エンディング）は、コードは残してあるが、流れからは外した（タイトルの「あの夜へ」と、開発用の __dev.go('howto') で入れる）
 * 進み具合（周回数・見たエンディング）は localStorage に残す。
 * 12/21 本人「LP とゲーム開始の動線をつくって」: 章の頭（CHECKPOINT）に来るたびに、そこまでの結果を localStorage に残して、
 *   タイトルの「つづきから」で、その章の頭から始められる。エンディングまで行ったら消す。1回クリアしたら「探索1から」（話をとばす）も出す
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Kamishibai } from '../story/Kamishibai';
import { AFTER_MID, CAFE, CHAPTER1, CHAPTER1_AFTER, CHAPTER1_SEARCH_AFTER, CHAPTER1_SEARCH_BEFORE, COURT_AFTER_MID, PROLOGUE_BEFORE, PROLOGUE_DINNER, PROLOGUE_EVENING_B, PROLOGUE_NIGHT, relocateSave, NOTHING_END, OPENING, COURT_MIDPOINT, ENDINGS, HOWTO, MAD_END, MIDPOINT, ENDING_SPLIT, MAD_CHOICE, NEW_ENDINGS, NIGHT, PROLOGUE, TRUE_ED_AT, exploreScene } from '../story';
import { Debate } from '../debate/Debate';
import { DEBATES, toldDets, type GState } from '../debate/rounds';
import type { Det } from '../debate/data';
import { lackFor, missingEnding, type ExploreState } from '../game/explore';
import { Explore } from './Explore';
import { EdgeBlur, GameFrame, Panel } from './Frame';
import { ENDING_CHAPTER, ending, newGame, type Ending, type GameState } from '../game/mystery';
import { newRaise, type RaiseState, type Truth } from '../game/raise';
import { Hub } from './Hub';
import { Investigate } from './Investigate';
import { TitleDrop } from './TitleDrop';
import { TitleScreen } from './TitleScreen';
import { EdMovie } from './EdMovie';
import { NothingConfirm, SecretNotice } from './NothingConfirm';
import { unlockAllCg } from '../story/gallery';
import { unlockAllBgm } from '../story/bgmRoom';
import { SystemBar, SystemHost } from './SystemHost';
import { clearLog } from '../story/history';
import type { SaveBase, SaveData } from '../game/saves';
import { playBgm } from '../story/bgm';


type Screen = 'title' | 'opening' | 'nothing' | 'prologue' | 'free' | 'prologue2' | 'dn' | 'prologue2b' | 'kill' | 'prologue3' | 'chapter1' | 'search' | 'chapter1m' | 'd0' | 'chapter1b' | 'titledrop' | 'cafe' | 'x1in' | 'x1' | 'd1' | 'x2in' | 'x2' | 'd2' | 'truth' | 'hub' | 'midpoint' | 'madend' | 'aftermid' | 'ending2' | 'd3' | 'ending2b' | 'ed' | 'trueend' | 'howto' | 'night' | 'turn' | 'ending';
const DET_NAME: Record<Det, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' };
/** リビングの画面の「ログ」に出す、これまでに読んだ話 */
const HUB_LOG = [
  { name: 'プロローグ', pages: PROLOGUE },
  { name: '1章', pages: CHAPTER1 },
  { name: '2章', pages: CAFE },
];
const SAVE_KEY = 'smaho.progress';
/** 記録に出す、エンディングの説明（見たあとだけ出す） */
const ENDING_TEXT: Record<Seen, string> = {
  true: '3人とも、自分の目で気づいた。3人に、真実をまかせた夜。',
  kiryu: '「どうやって」を見ぬいた霧生さんに、真実をまかせた。',
  kamishiro: '「だれが」を見ぬいた雨宮くんに、真実をまかせた。',
  tsukishiro: '「なぜ」を見ぬいた月城さんに、真実をまかせた。',
  bad: 'だれも真実にとどかないまま、朝の船が来た。',
  mad: '3章で、わたしは自分から名乗り出た。',
  nothing: 'あの夜、わたしは、なにもしなかった。ドッキリは、大成功だった。',
};
const ENDING_NAME: Record<Seen, string> = { kamishiro: '雨宮の答え', kiryu: '霧生の答え', tsukishiro: '月城の答え', true: 'TRUE END　三人の答え', bad: 'BAD END', mad: '狂人END', nothing: 'なにもしないEND' };
/** 記録に出すエンディングの順 */
const ALL_SEEN: Seen[] = ['true', 'kiryu', 'kamishiro', 'tsukishiro', 'bad', 'mad', 'nothing'];
/** 真エンドを見たあとの「特殊エンディングが、解放されました」を、もう出したか（localStorage） */
const SECRET_KEY = 'smaho.secretNotice';

/** 章の頭（「つづきから」でもどれるところ）と、タイトルに出す名前。法廷パロの流れだけ */
const CHECKPOINT: Partial<Record<Screen, string>> = {
  // 12/22 本人: 開幕をプロローグにして、ep1 のプロローグから先を1章ずつずらす（画面の名前だけ。台本の見出しはそのまま）
  opening: 'プロローグ',
  prologue: '1章',
  chapter1: '2章',
  cafe: '3章',
  x1in: '探索1',
  d1: '討論1「地下の密室」',
  midpoint: '3章　ボタン',
  aftermid: '3章　確定',
  x2in: '探索2',
  d2: '討論2「やにかわの説を崩す」',
};
const RESUME_KEY = 'smaho.resume';
interface Resume {
  screen: Screen;
  x1: ExploreState | null;
  x2: ExploreState | null;
  d1: GState | null;
}
function loadResume(): Resume | null {
  try {
    const r = JSON.parse(localStorage.getItem(RESUME_KEY) ?? '');
    if (r && typeof r.screen === 'string' && CHECKPOINT[r.screen as Screen]) return r;
  } catch {
    /* ない */
  }
  return null;
}
function saveResume(r: Resume | null) {
  try {
    if (r) localStorage.setItem(RESUME_KEY, JSON.stringify(r));
    else localStorage.removeItem(RESUME_KEY);
  } catch {
    /* 保存できなくても遊べる */
  }
}
/** スマホ・タブレット（指で操作する、または画面がせまい）。討論は PC 向けなので、タイトルでおすすめを出す */
const isTouch = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 900);

/** 見たエンディング（タイトルに出す）。'mad' = 狂人END（2章で「自供する」） */
type Seen = Ending | 'mad' | 'nothing';
interface Progress {
  loops: number;
  endings: Seen[];
}
function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '');
    if (typeof p?.loops === 'number' && Array.isArray(p?.endings)) return p;
  } catch {
    /* はじめて */
  }
  return { loops: 0, endings: [] };
}
function saveProgress(p: Progress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(p));
  } catch {
    /* 保存できなくても遊べる */
  }
}

/**
 * 開発用: /play/?go=ed で、真エンドの ED の少し前（船が来るページ）から流す（12/21 本人「ed どうやってながれるかみたい。とばす url とかない？」）。
 * 紙芝居 → ED の動画 → TRUE END → タイトル。本番では効かない
 * /play/?go=true で、真エンド「三人の答え」の頭（1ページ目）から（12/21 本人「ED じゃなくて、最後の真エンディングルートにとぶ URL」）
 */
const DEV_GO = import.meta.env.DEV ? new URLSearchParams(location.search).get('go') : null;
/**
 * /play/?go=all で、エンディングと CG を全部開放して、タイトルから（12/22 本人「CG・ED 全解放の URL」「本番でも使えるように」）。
 * これだけは本番でも効く
 */
if (new URLSearchParams(location.search).get('go') === 'all') {
  const p = loadProgress();
  // 1回クリアしたことにもする（タイトルに「探索1から」が出る）
  saveProgress({ loops: Math.max(1, p.loops), endings: [...new Set([...p.endings, ...ALL_SEEN])] });
  unlockAllCg();
  unlockAllBgm();
}
/** 真エンドから始める（?go=ed は ED の少し前から、?go=true は頭から） */
const GO_TRUE = DEV_GO === 'ed' || DEV_GO === 'true';
/** ?go=ed のとき、真エンドの紙芝居を、ED の何ページ前から始めるか */
const ED_LEAD = 3;

export function App() {
  // ?go=ed は、最後の討論のあとの紙芝居（ED の少し前）から
  const [screen, setScreen] = useState<Screen>(DEV_GO === 'ed' ? 'ending2b' : GO_TRUE ? 'ending2' : 'title');
  /** ?go=ed で来たとき（真エンドの紙芝居を、ED の少し前から） */
  const [edPreview, setEdPreview] = useState(DEV_GO === 'ed');
  const [game, setGame] = useState<GameState>(newGame);
  /** 育てるパート（リビングの画面）の進み具合 */
  const [raise, setRaise] = useState<RaiseState>(newRaise);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [end, setEnd] = useState<Ending>(GO_TRUE ? 'true' : 'bad');
  /** いま見おわったエンディング（タイトルの右下の X のボタンが「〇〇エンディングを見ました！」になる。タイトルを出たら消す） */
  const [shareEnd, setShareEnd] = useState<Seen | null>(null);
  /** エンディングのおわりから、タイトルへ */
  const endToTitle = (e: Seen) => {
    setShareEnd(e);
    setScreen('title');
  };
  useEffect(() => {
    if (screen !== 'title') setShareEnd(null);
  }, [screen]);
  /** いま何時間目か（調査の画面を出しているあいだは変えない） */
  const [hour, setHour] = useState(0);
  /** 法廷パロ: 探索1・2の結果、討論1の結果、討論2で決まった真の探偵 */
  const [x1, setX1] = useState<ExploreState | null>(null);
  const [x2, setX2] = useState<ExploreState | null>(null);
  const [d1, setD1] = useState<GState | null>(null);
  const [grown, setGrown] = useState<Det[]>([]);
  /** 「つづきから」で始められるところ */
  const [resume, setResume] = useState<Resume | null>(loadResume);
  /** プロローグで「なにもしない」を選んで、確認の画面を出している */
  const [confirmNothing, setConfirmNothing] = useState(false);
  /** プロローグの紙芝居の選択肢を、外からえらぶ（確認の画面で「殴る」を押したとき） */
  const pickOpening = useRef<((c: string) => void) | null>(null);
  /** 「特殊エンディングが、解放されました」（真エンドを見たあと、タイトルで1回だけ） */
  const [secretSeen, setSecretSeen] = useState(() => {
    try {
      return !!localStorage.getItem(SECRET_KEY);
    } catch {
      return true;
    }
  });
  /** なにもしないEND に入る（12/24 本人「全部の CG とか解放もなしで」で、エンディングと CG の全部開放はやめた。見たものだけ残る） */
  const startNothing = () => {
    setConfirmNothing(false);
    setScreen('nothing');
  };

  // 紙芝居・探索・討論・ED 以外の画面の BGM（紙芝居の曲は src/story/bgmCues.ts。タイトル回収は、前の曲をそのまま続ける）
  useEffect(() => {
    if (screen === 'title') playBgm('title');
    else if (screen === 'truth') playBgm('choice');
  }, [screen]);

  // 章の頭に来たら、そこまでの結果を残す（前の流れ＝リビングの画面から来たときは残さない）
  useEffect(() => {
    if (!CHECKPOINT[screen] || raise.turn > 0) return;
    const r: Resume = { screen, x1, x2, d1 };
    saveResume(r);
    setResume(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const startNight = (withPrologue: boolean) => {
    clearLog();
    setGame(newGame());
    setRaise(newRaise());
    setHour(0);
    setX1(null);
    setX2(null);
    setD1(null);
    setGrown([]);
    setScreen(withPrologue ? 'opening' : 'night');
  };
  /** 「つづきから」: 残した章の頭から。from を渡すと、そこから（「探索1から」） */
  const startFrom = (r: Resume) => {
    setGame(newGame());
    setRaise(newRaise());
    setHour(0);
    setX1(r.x1);
    setX2(r.x2);
    setD1(r.d1);
    setGrown([]);
    setScreen(r.screen);
  };
  // ---- セーブ・ロード（src/game/saves.ts・src/ui/SystemHost.tsx）
  /** ロードしたら増やす（同じ画面でも、作りなおして、そのページから始める） */
  const [nonce, setNonce] = useState(0);
  /** ロードした場所（その画面のときだけ使う） */
  const [startAt, setStartAt] = useState<{ screen: Screen; page?: number; line?: number; explore?: ExploreState } | null>(null);
  useEffect(() => {
    if (startAt && startAt.screen !== screen) setStartAt(null);
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (s: Screen) => (startAt?.screen === s && startAt.page !== undefined ? { page: startAt.page, line: startAt.line ?? 0 } : undefined);
  const base = (): SaveBase => ({ screen, x1, x2, d1, grown, end });
  const loadSave = (s: SaveData) => {
    setGame(newGame());
    setRaise(newRaise());
    setHour(0);
    setX1(s.x1);
    setX2(s.x2);
    setD1(s.d1);
    setGrown(s.grown ?? []);
    setEnd(s.end);
    setEdPreview(false);
    // 12/25: 1章・2章のページを削ったので、前のセーブは、残した文で場所をさがしなおす（12/23 に分けた prologue2 → prologue3 の読みかえも、この中。src/story/index.ts）
    const r = relocateSave(s);
    const scr = r.screen as Screen;
    setStartAt({ screen: scr, page: r.page, line: r.line, explore: s.explore });
    setNonce((n) => n + 1);
    setScreen(scr);
  };
  /** エンディングまで行ったら、「つづきから」を消す */
  const clearResume = () => {
    saveResume(null);
    setResume(null);
  };
  /**
   * 真実をまかせる相手をえらんだ（または、だれもいないまま朝になった）。新しい形のエンディング（midplot の第三幕）を流す。
   * 前半戦の時間切れも、ここ（バッドエンド）に来る
   */
  const finishRaise = (t: Truth) => {
    const e: Ending = t === 'all' ? 'true' : t;
    setEnd(e);
    clearResume();
    const p = { loops: progress.loops + 1, endings: [...new Set([...progress.endings, e])] };
    setProgress(p);
    saveProgress(p);
    setScreen('ending2');
  };
  /** 見たエンディングを残す（狂人END は、2章の「自供する」のあと） */
  const recordSeen = (e: Seen) => {
    const p = { loops: progress.loops + 1, endings: [...new Set([...progress.endings, e])] };
    setProgress(p);
    saveProgress(p);
  };
  const finish = (g: GameState) => {
    const e = ending(g);
    setEnd(e);
    const p = { loops: progress.loops + 1, endings: [...new Set([...progress.endings, e])] };
    setProgress(p);
    saveProgress(p);
    setScreen('ending');
  };

  // 開発用: 好きな画面へ飛ぶ（例: __dev.go('turn')）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __dev: object }).__dev = {
      go: (s: Screen) => setScreen(s),
      ending: (e: Ending) => {
        setEnd(e);
        setScreen('ending');
      },
      // 新しい形のエンディング（例: __dev.ending2('true')。kiryu / kamishiro / tsukishiro / true / bad）
      ending2: (e: Ending) => {
        setEnd(e);
        setScreen('ending2');
      },
      // 「だれに、真実をまかせる？」を出す（例: __dev.truth(['kiryu','kamishiro','tsukishiro'])）
      truth: (g: Det[]) => {
        setGrown(g);
        setScreen('truth');
      },
      game: () => game,
      // エンディングを見おわってタイトルにもどった形（右下の X のボタンの確認。例: __dev.endTitle('true')）
      endTitle: (e: Seen) => endToTitle(e),
    };
  }, [game]);

  const view = ((): ReactNode => {
  // 開幕（12/22 本人「殺すパートを、プロローグの開幕すぐに」）→ タイトルロゴ → プロローグ
  // 盾を取ったところで「殴る／なにもしない」。なにもしないは、真エンドを見た人だけ（12/22 本人「しょうもない END」）。選ぶと、1回の確認
  if (screen === 'opening')
    return (
      <>
        <Kamishibai
          key={`opening-${nonce}`}
          bgm="opening"
          chapter="プロローグ"
          start={at('opening')}
          pages={OPENING}
          showChoice={(c) => c !== 'なにもしない' || progress.endings.includes('true')}
          goOnChoices={['殴る']}
          pickRef={pickOpening}
          holdChoice={(c) => {
            if (c !== 'なにもしない') return false;
            setConfirmNothing(true);
            return true;
          }}
          onDone={() => setScreen('titledrop')}
        />
        {confirmNothing && (
          <NothingConfirm
            onHit={() => {
              setConfirmNothing(false);
              pickOpening.current?.('殴る');
            }}
            onGo={startNothing}
          />
        )}
      </>
    );
  if (screen === 'nothing')
    return (
      <Kamishibai
        key={`nothing-${nonce}`}
        bgm="nothing"
        chapter="なにもしないEND"
        start={at('nothing')}
        pages={NOTHING_END}
        onDone={() => {
          recordSeen('nothing');
          clearResume();
          endToTitle('nothing');
        }}
      />
    );
  // 1章（ep1.txt のプロローグ）: 金庫にスマホを入れるまで → 探索「自由行動」（12/23 本人「金庫開けた後は自由行動」）→ 夕食から（配信・事件まで）
  if (screen === 'prologue') return <Kamishibai key={`prologue-${nonce}`} bgm="prologue" chapter="1章" start={at('prologue')} pages={PROLOGUE_BEFORE} onDone={() => setScreen('free')} />;
  if (screen === 'free') return <Explore key={`free-${nonce}`} x="free" initial={startAt?.screen === 'free' ? startAt.explore : undefined} onEnd={() => setScreen('prologue2')} />;
  // 12/23 本人「プロローグと途中で2回やる」: 20:30 に氷室がリビングを出たら、探索（kill。控室で合鍵を取る → 離れ → 殺す場面）→ 20:50 リビングにもどった から
  // 12/25 本人「食事シーンを入れかえて、にんじん消失事件」: 夕食の頭（ふたを開けると、やにかわの皿にだけにんじんがない）→ 小さな討論 → にんじんをのせなおすところから 20:30 まで
  if (screen === 'prologue2') return <Kamishibai key={`prologue2-${nonce}`} bgm="prologue2" chapter="1章" start={at('prologue2')} pages={PROLOGUE_DINNER} onDone={() => setScreen('dn')} />;
  if (screen === 'dn') return <Debate key={`dn-${nonce}`} debate="dn" onEnd={() => setScreen('prologue2b')} />;
  if (screen === 'prologue2b') return <Kamishibai key={`prologue2b-${nonce}`} bgm="prologue2" chapter="1章" start={at('prologue2b')} pages={PROLOGUE_EVENING_B} onDone={() => setScreen('kill')} />;
  if (screen === 'kill') return <Explore key={`kill-${nonce}`} x="kill" initial={startAt?.screen === 'kill' ? startAt.explore : undefined} onEnd={() => setScreen('prologue3')} />;
  if (screen === 'prologue3') return <Kamishibai key={`prologue3-${nonce}`} bgm="prologue2" chapter="1章" start={at('prologue3')} pages={PROLOGUE_NIGHT} onDone={() => setScreen(CHAPTER1.length ? 'chapter1' : CAFE.length ? 'cafe' : 'x1in')} />;
  // 2章（ep1.txt の1章）: 離れにミナトがいない → 探索「ミナトさがし」（12/23 本人）→ 厨房のふたから → やにかわの推理（ページ42〜58）を練習の討論「やにかわの推理」で遊ぶ（12/22 本人「本編に入れて」）→ 討論のあと（ページ59〜）
  if (screen === 'chapter1') return <Kamishibai key={`chapter1-${nonce}`} bgm="chapter1" chapter="2章" start={at('chapter1')} pages={CHAPTER1_SEARCH_BEFORE} onDone={() => setScreen('search')} />;
  if (screen === 'search') return <Explore key={`search-${nonce}`} x="search" initial={startAt?.screen === 'search' ? startAt.explore : undefined} onEnd={() => setScreen('chapter1m')} />;
  if (screen === 'chapter1m') return <Kamishibai key={`chapter1m-${nonce}`} bgm="chapter1m" chapter="2章" start={at('chapter1m')} pages={CHAPTER1_SEARCH_AFTER} onDone={() => setScreen('d0')} />;
  if (screen === 'd0') return <Debate key={`d0-${nonce}`} debate="d0" onEnd={() => setScreen('chapter1b')} />;
  if (screen === 'chapter1b') return <Kamishibai key={`chapter1b-${nonce}`} bgm="chapter1b" chapter="2章" start={at('chapter1b')} pages={CHAPTER1_AFTER} onDone={() => setScreen(CAFE.length ? 'cafe' : 'x1in')} />;
  // タイトルロゴは、開幕のあと（12/22。前は1章のあと）
  if (screen === 'titledrop') return <TitleDrop onDone={() => setScreen('prologue')} />;
  if (screen === 'cafe') return <Kamishibai key={`cafe-${nonce}`} bgm="cafe" chapter="3章 カフェ" start={at('cafe')} pages={CAFE} onDone={() => setScreen('x1in')} />;
  // ---- 法廷パロ: 探索1 → 討論1
  if (screen === 'x1in') return <Kamishibai key={`x1in-${nonce}`} bgm="x1in" chapter="探索1" start={at('x1in')} pages={exploreScene('探索1 入り')} onDone={() => setScreen('x1')} />;
  if (screen === 'x1')
    return (
      <Explore
        key={`x1-${nonce}`}
        x="x1"
        initial={startAt?.screen === 'x1' ? startAt.explore : undefined}
        onEnd={(s) => {
          setX1(s);
          setScreen('d1');
        }}
      />
    );
  if (screen === 'd1')
    return (
      <Debate
        key={`d1-${nonce}`}
        debate="d1"
        lack={lackFor(DEBATES.d1.held, x1)}
        onEnd={(g) => {
          // 時間切れは、バッドエンド（12/21 本人）
          if (g.result !== 'win') return finishRaise('bad');
          setD1(g);
          setScreen('midpoint');
        }}
      />
    );
  // ---- 法廷パロ: 探索2 → 討論2 → エンディング
  if (screen === 'x2in') return <Kamishibai key={`x2in-${nonce}`} bgm="x2in" chapter="探索2" start={at('x2in')} pages={exploreScene('探索2 入り')} onDone={() => setScreen('x2')} />;
  if (screen === 'x2')
    return (
      <Explore
        key={`x2-${nonce}`}
        x="x2"
        initial={startAt?.screen === 'x2' ? startAt.explore : undefined}
        onEnd={(s) => {
          setX2(s);
          setScreen('d2');
        }}
      />
    );
  if (screen === 'd2')
    return (
      <Debate
        key={`d2-${nonce}`}
        debate="d2"
        lack={lackFor(DEBATES.d2.held, x1, x2)}
        out={[...new Set([...(d1 ? toldDets(d1) : []), ...missingEnding(x1, x2)])]}
        onEnd={(g) => {
          if (g.result !== 'win' || !g.grown?.length) return finishRaise('bad');
          // 3人とも真の探偵でも、だれにまかせるかを選べる（「3人に」を選ぶと真エンド）。12/22 本人「その場合でも選択肢でるようにする」
          setGrown(g.grown);
          setScreen('truth');
        }}
      />
    );
  if (screen === 'truth')
    return (
      <div className="xp xp-truth">
        <img className="xp-bg" src="../story/bg/living-night.jpg" alt="" />
        <EdgeBlur />
        <GameFrame />
        <Panel title="誰に、真実を任せる？" sub="討論の後">
          <p className="hub-item-text">
            自分の目で気づいた人に、任せる。
            {grown.length < 3 && <small className="xp-truth-note">（私が答えを言ってしまった人には、任せられない）</small>}
          </p>
          <div className="hub-actions">
            {grown.length === 3 && (
              <button className="hub-btn primary" onClick={() => finishRaise('all')}>
                3人に、任せる
              </button>
            )}
            {grown.map((g) => (
              <button key={g} className={`hub-btn${grown.length === 3 ? '' : ' primary'}`} onClick={() => finishRaise(g)}>
                {DET_NAME[g]}{grown.length === 3 ? 'だけに' : ''}
              </button>
            ))}
          </div>
        </Panel>
      </div>
    );
  // ログは、読んだところまで。ミッドポイントのあとは、その話も足す
  if (screen === 'hub') return <Hub log={raise.mid ? [...HUB_LOG, { name: '2章（つづき）', pages: [...MIDPOINT, ...AFTER_MID] }] : HUB_LOG} raise={raise} setRaise={setRaise} onMidpoint={() => setScreen('midpoint')} onEnding={finishRaise} />;
  // ミッドポイントの話。最後に、選択肢「もう、自分で言ってしまう／探偵を信じて解いてもらう」が、画面のまん中に出る（12/7 本人。12/23 に文を変えた）
  // 法廷パロ: 討論1のあと。ボタンの頭とページ22は、直す案（story/court-fix.txt）で差しかえてある。前の流れ（リビングの画面から来たとき）は MIDPOINT
  if (screen === 'midpoint') return <Kamishibai key={`midpoint-${nonce}`} bgm="midpoint" chapter="3章 ボタン" start={at('midpoint')} pages={raise.turn > 0 ? MIDPOINT : COURT_MIDPOINT} onDone={() => setScreen('aftermid')} onChoice={(c) => setScreen(c === MAD_CHOICE ? 'madend' : 'aftermid')} />;
  // 自供する → 狂人END → タイトルへ
  if (screen === 'madend')
    return (
      <Kamishibai
        key={`madend-${nonce}`}
        bgm="madend"
        chapter="狂人END"
        start={at('madend')}
        pages={MAD_END}
        onDone={() => {
          recordSeen('mad');
          clearResume();
          endToTitle('mad');
        }}
      />
    );
  // なにもしない → 確定 → 回想2 → リビングにもどる（ここから後半戦。決定的な手がかりを渡して、「真実を、まかせる」→ エンディング）
  if (screen === 'aftermid')
    return (
      <Kamishibai
        key={`aftermid-${nonce}`}
        bgm="aftermid"
        chapter="3章 確定"
        start={at('aftermid')}
        pages={raise.turn > 0 ? AFTER_MID : COURT_AFTER_MID}
        onDone={() => {
          // 前の流れ（リビングの画面から来たとき）は、リビングの後半戦へ。法廷パロは、探索2へ
          if (raise.turn > 0) {
            setRaise({ ...raise, mid: true });
            setScreen('hub');
          } else setScreen('x2in');
        }}
      />
    );
  if (screen === 'howto') return <Kamishibai pages={HOWTO} onDone={() => setScreen('night')} />;
  if (screen === 'night') return <Kamishibai key={`n${hour}`} pages={NIGHT[hour]} onDone={() => setScreen('turn')} />;
  if (screen === 'turn')
    return (
      <Investigate
        key={hour}
        game={game}
        hour={hour}
        loop={progress.loops + 1}
        onNext={() => {
          if (game.over) return finish(game);
          setHour(game.turn);
          setScreen('night');
        }}
      />
    );
  // エンディングの討論（12/23 本人）: 紙芝居（討論の前まで）→ 最後の討論 → 紙芝居（討論のあとから）。
  // 真エンド＝「三人の答え」（そのあと ED の動画 → TRUE END）、雨宮の答え・月城の答えも同じ形。霧生の答え・船は、紙芝居だけ
  const split = ENDING_SPLIT[end as keyof typeof ENDING_SPLIT];
  if (screen === 'ending2' && split)
    return <Kamishibai key={`e2${end}-${nonce}`} bgm={`ending:${end}`} chapter="エンディング" start={at('ending2')} pages={NEW_ENDINGS[end].slice(0, split.head)} onDone={() => setScreen('d3')} />;
  if (screen === 'd3' && split) return <Debate key={`d3-${end}-${nonce}`} debate={split.debate} onEnd={() => setScreen('ending2b')} />;
  if (screen === 'ending2b' && split) {
    const isTrue = end === 'true';
    // ?go=ed（真エンドの ED の確認）のときは、ED の少し前から
    const from = isTrue && edPreview ? Math.max(split.resume, TRUE_ED_AT - ED_LEAD) : split.resume;
    return (
      <Kamishibai
        key={`e2${end}-b-${nonce}`}
        bgm={isTrue ? 'ending:true2' : `ending:${end}`}
        chapter="エンディング"
        start={at('ending2b') ?? (from === split.resume ? { page: 0, line: split.resumeLine } : undefined)}
        pages={NEW_ENDINGS[end].slice(from, isTrue ? TRUE_ED_AT : undefined)}
        onDone={() => {
          setEdPreview(false);
          if (isTrue) setScreen('ed');
          else endToTitle(end);
        }}
      />
    );
  }
  if (screen === 'ending2') return <Kamishibai key={`e2${end}-${nonce}`} bgm={`ending:${end}`} chapter="エンディング" start={at('ending2')} pages={NEW_ENDINGS[end]} onDone={() => endToTitle(end)} />;
  if (screen === 'ed') return <EdMovie onDone={() => (TRUE_ED_AT < NEW_ENDINGS.true.length ? setScreen('trueend') : endToTitle('true'))} />;
  if (screen === 'trueend') return <Kamishibai key={`e2true-last-${nonce}`} bgm="trueend" chapter="エンディング" start={at('trueend')} enter="fade" pages={NEW_ENDINGS.true.slice(TRUE_ED_AT)} onDone={() => endToTitle('true')} />;
  if (screen === 'ending') return <Kamishibai key={`e${end}`} pages={ENDINGS[ENDING_CHAPTER[end] - 1]} onDone={() => endToTitle(end)} />;

  return (
    <TitleScreen
      resumeLabel={resume && resume.screen !== 'opening' ? (CHECKPOINT[resume.screen] ?? null) : null}
      loops={progress.loops}
      endings={ALL_SEEN.map((e) => ({ key: e, name: ENDING_NAME[e], got: progress.endings.includes(e), text: ENDING_TEXT[e] }))}
      onPlayEnding={(e) => {
        // 記録から、もう一度見る（回数は数えなおさない）
        setEdPreview(false);
        if (e === 'mad') return setScreen('madend');
        if (e === 'nothing') return setScreen('nothing');
        setEnd(e as Ending);
        setScreen('ending2');
      }}
      touch={isTouch()}
      ended={shareEnd}
      onContinue={() => resume && startFrom(resume)}
      onNew={() => startNight(true)}
      onFromX1={() => {
        clearLog();
        startFrom({ screen: 'x1in', x1: null, x2: null, d1: null });
      }}
    />
  );
  })();

  return (
    <>
      {view}
      {/* 右下のメニュー（紙芝居の画面では、紙芝居のフッターに入っているので出さない。styles.css の :has） */}
      {screen !== 'ed' && screen !== 'titledrop' && screen !== 'title' && <SystemBar save />}
      <SystemHost base={base} inGame={screen !== 'title'} onLoad={loadSave} />
      {/* 真エンドを見たら、タイトルで1回だけ（12/22 本人「トゥルー ED クリア時に、特殊エンディングが解放されましたってポップ」） */}
      {screen === 'title' && !secretSeen && progress.endings.includes('true') && (
        <SecretNotice
          onClose={() => {
            setSecretSeen(true);
            try {
              localStorage.setItem(SECRET_KEY, '1');
            } catch {
              /* 残せなくてもよい */
            }
          }}
        />
      )}
    </>
  );
}
