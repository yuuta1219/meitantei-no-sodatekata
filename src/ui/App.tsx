/**
 * 画面の流れ:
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
import { AFTER_MID, CAFE, CHAPTER1, ENDINGS, HOWTO, MAD_END, MIDPOINT, NEW_ENDINGS, NIGHT, PROLOGUE } from '../story';
import { ENDING_CHAPTER, ending, newGame, type Ending, type GameState } from '../game/mystery';
import { newRaise, type RaiseState, type Truth } from '../game/raise';
import { Hub } from './Hub';
import { Investigate } from './Investigate';
import { TitleDrop, TitleText } from './TitleDrop';

type Screen = 'title' | 'prologue' | 'chapter1' | 'titledrop' | 'cafe' | 'hub' | 'midpoint' | 'madend' | 'aftermid' | 'ending2' | 'howto' | 'night' | 'turn' | 'ending';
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

  const startNight = (withPrologue: boolean) => {
    setGame(newGame());
    setRaise(newRaise());
    setHour(0);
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
  if (screen === 'titledrop') return <TitleDrop onDone={() => setScreen(CAFE.length ? 'cafe' : 'hub')} />;
  if (screen === 'cafe') return <Kamishibai key="cafe" pages={CAFE} onDone={() => setScreen('hub')} />;
  // ログは、読んだところまで。ミッドポイントのあとは、その話も足す
  if (screen === 'hub') return <Hub log={raise.mid ? [...HUB_LOG, { name: '2章（つづき）', pages: [...MIDPOINT, ...AFTER_MID] }] : HUB_LOG} raise={raise} setRaise={setRaise} onMidpoint={() => setScreen('midpoint')} onEnding={finishRaise} />;
  // ミッドポイントの話。最後に、選択肢「自供する／なにもしない」が、画面のまん中に出る（12/7 本人）
  if (screen === 'midpoint') return <Kamishibai key="midpoint" pages={MIDPOINT} onDone={() => setScreen('aftermid')} onChoice={(c) => setScreen(c === '自供する' ? 'madend' : 'aftermid')} />;
  // 自供する → 狂人END → タイトルへ
  if (screen === 'madend') return <Kamishibai key="madend" pages={MAD_END} onDone={() => setScreen('title')} />;
  // なにもしない → 確定 → 回想2 → リビングにもどる（ここから後半戦。決定的な手がかりを渡して、「真実を、まかせる」→ エンディング）
  if (screen === 'aftermid')
    return (
      <Kamishibai
        key="aftermid"
        pages={AFTER_MID}
        onDone={() => {
          setRaise({ ...raise, mid: true });
          setScreen('hub');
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
