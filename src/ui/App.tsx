/**
 * 画面の流れ（法廷パロ。12/21 本人「一旦これで作って」）:
 *   タイトル → プロローグ → 1章 → タイトルが出る → 2章 カフェ → 探索1（入りの紙芝居 → 地図）→ 討論1「地下の密室」
 *     時間切れ → バッドエンド（船）
 *   → 2章 ボタン（直す案入り）→ 2章 選択 → 自供する → 狂人END ／ なにもしない → 2章 確定（直す案入り）→ ケーキの箱
 *   → 探索2 → 討論2「やにかわの説を崩す」
 *     時間切れ・真の探偵が0人 → バッドエンド（船）／3人 → 真エンド（三人の答え）／1〜2人 →「真実を、まかせる」で1人 → その人のエンディング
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
 */
import { useEffect, useState } from 'react';
import { Kamishibai } from '../story/Kamishibai';
import { AFTER_MID, CAFE, CHAPTER1, COURT_AFTER_MID, COURT_MIDPOINT, ENDINGS, HOWTO, MAD_END, MIDPOINT, NEW_ENDINGS, NIGHT, PROLOGUE, exploreScene } from '../story';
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
import { TitleDrop, TitleText } from './TitleDrop';

type Screen = 'title' | 'prologue' | 'chapter1' | 'titledrop' | 'cafe' | 'x1in' | 'x1' | 'd1' | 'x2in' | 'x2' | 'd2' | 'truth' | 'hub' | 'midpoint' | 'madend' | 'aftermid' | 'ending2' | 'howto' | 'night' | 'turn' | 'ending';
const DET_NAME: Record<Det, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' };
/** リビングの画面の「ログ」に出す、これまでに読んだ話 */
const HUB_LOG = [
  { name: 'プロローグ', pages: PROLOGUE },
  { name: '1章', pages: CHAPTER1 },
  { name: '2章', pages: CAFE },
];
const SAVE_KEY = 'smaho.progress';
const ENDING_NAME: Record<Ending, string> = { kamishiro: '雨宮の答え', kiryu: '霧生の答え', tsukishiro: '月城の答え', true: 'TRUE END　三人の答え', bad: 'BAD END' };

interface Progress {
  loops: number;
  endings: Ending[];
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

export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [game, setGame] = useState<GameState>(newGame);
  /** 育てるパート（リビングの画面）の進み具合 */
  const [raise, setRaise] = useState<RaiseState>(newRaise);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [end, setEnd] = useState<Ending>('bad');
  /** いま何時間目か（調査の画面を出しているあいだは変えない） */
  const [hour, setHour] = useState(0);
  /** 法廷パロ: 探索1・2の結果、討論1の結果、討論2で決まった真の探偵 */
  const [x1, setX1] = useState<ExploreState | null>(null);
  const [x2, setX2] = useState<ExploreState | null>(null);
  const [d1, setD1] = useState<GState | null>(null);
  const [grown, setGrown] = useState<Det[]>([]);

  const startNight = (withPrologue: boolean) => {
    setGame(newGame());
    setRaise(newRaise());
    setHour(0);
    setX1(null);
    setX2(null);
    setD1(null);
    setGrown([]);
    setScreen(withPrologue ? 'prologue' : 'night');
  };
  /**
   * 真実をまかせる相手をえらんだ（または、だれもいないまま朝になった）。新しい形のエンディング（midplot の第三幕）を流す。
   * 前半戦の時間切れも、ここ（バッドエンド）に来る
   */
  const finishRaise = (t: Truth) => {
    const e: Ending = t === 'all' ? 'true' : t;
    setEnd(e);
    const p = { loops: progress.loops + 1, endings: [...new Set([...progress.endings, e])] };
    setProgress(p);
    saveProgress(p);
    setScreen('ending2');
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
      game: () => game,
    };
  }, [game]);

  if (screen === 'prologue') return <Kamishibai key="prologue" pages={PROLOGUE} onDone={() => setScreen(CHAPTER1.length ? 'chapter1' : 'titledrop')} />;
  if (screen === 'chapter1') return <Kamishibai key="chapter1" pages={CHAPTER1} onDone={() => setScreen('titledrop')} />;
  if (screen === 'titledrop') return <TitleDrop onDone={() => setScreen(CAFE.length ? 'cafe' : 'x1in')} />;
  if (screen === 'cafe') return <Kamishibai key="cafe" pages={CAFE} onDone={() => setScreen('x1in')} />;
  // ---- 法廷パロ: 探索1 → 討論1
  if (screen === 'x1in') return <Kamishibai key="x1in" pages={exploreScene('探索1 入り')} onDone={() => setScreen('x1')} />;
  if (screen === 'x1')
    return (
      <Explore
        key="x1"
        x="x1"
        onEnd={(s) => {
          setX1(s);
          setScreen('d1');
        }}
      />
    );
  if (screen === 'd1')
    return (
      <Debate
        key="d1"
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
  if (screen === 'x2in') return <Kamishibai key="x2in" pages={exploreScene('探索2 入り')} onDone={() => setScreen('x2')} />;
  if (screen === 'x2')
    return (
      <Explore
        key="x2"
        x="x2"
        onEnd={(s) => {
          setX2(s);
          setScreen('d2');
        }}
      />
    );
  if (screen === 'd2')
    return (
      <Debate
        key="d2"
        debate="d2"
        lack={lackFor(DEBATES.d2.held, x1, x2)}
        out={[...new Set([...(d1 ? toldDets(d1) : []), ...missingEnding(x1, x2)])]}
        onEnd={(g) => {
          if (g.result !== 'win' || !g.grown?.length) return finishRaise('bad');
          if (g.grown.length === 3) return finishRaise('all');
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
        <Panel title="だれに、真実をまかせる？" sub="討論のあと">
          <p className="hub-item-text">自分の目で気づいた人に、まかせる。</p>
          <div className="hub-actions">
            {grown.map((g) => (
              <button key={g} className="hub-btn primary" onClick={() => finishRaise(g)}>
                {DET_NAME[g]}
              </button>
            ))}
          </div>
        </Panel>
      </div>
    );
  // ログは、読んだところまで。ミッドポイントのあとは、その話も足す
  if (screen === 'hub') return <Hub log={raise.mid ? [...HUB_LOG, { name: '2章（つづき）', pages: [...MIDPOINT, ...AFTER_MID] }] : HUB_LOG} raise={raise} setRaise={setRaise} onMidpoint={() => setScreen('midpoint')} onEnding={finishRaise} />;
  // ミッドポイントの話。最後に、選択肢「自供する／なにもしない」が、画面のまん中に出る（12/7 本人）
  // 法廷パロ: 討論1のあと。ボタンの頭とページ22は、直す案（story/court-fix.txt）で差しかえてある。前の流れ（リビングの画面から来たとき）は MIDPOINT
  if (screen === 'midpoint') return <Kamishibai key="midpoint" pages={raise.turn > 0 ? MIDPOINT : COURT_MIDPOINT} onDone={() => setScreen('aftermid')} onChoice={(c) => setScreen(c === '自供する' ? 'madend' : 'aftermid')} />;
  // 自供する → 狂人END → タイトルへ
  if (screen === 'madend') return <Kamishibai key="madend" pages={MAD_END} onDone={() => setScreen('title')} />;
  // なにもしない → 確定 → 回想2 → リビングにもどる（ここから後半戦。決定的な手がかりを渡して、「真実を、まかせる」→ エンディング）
  if (screen === 'aftermid')
    return (
      <Kamishibai
        key="aftermid"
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
  if (screen === 'ending2') return <Kamishibai key={`e2${end}`} pages={NEW_ENDINGS[end]} onDone={() => setScreen('title')} />;
  if (screen === 'ending') return <Kamishibai key={`e${end}`} pages={ENDINGS[ENDING_CHAPTER[end] - 1]} onDone={() => setScreen('title')} />;

  return (
    <div className="title">
      <div className="title-bg" />
      <div className="title-box">
        <div className="title-sub">犯人が、探偵を育てる</div>
        <h1>
          <TitleText />
        </h1>
        <div className="title-btns">
          <button onClick={() => startNight(true)}>はじめから</button>
          {progress.loops > 0 && <button onClick={() => startNight(false)}>あの夜へ（プロローグをとばす）</button>}
        </div>
        {progress.loops > 0 && (
          <div className="title-rec">
            <div>{progress.loops}回、あの夜をくり返した</div>
            <div>
              見たエンディング:{' '}
              {(['kamishiro', 'kiryu', 'tsukishiro', 'true', 'bad'] as Ending[]).map((e) => (
                <span key={e} className={progress.endings.includes(e) ? 'got' : 'not'}>
                  {progress.endings.includes(e) ? ENDING_NAME[e] : '？？？'}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
