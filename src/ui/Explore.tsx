/**
 * 探索の画面（法廷パロ。12/21 本人「マップを見て移動して、そこに誰かがついてきて、紙芝居で少し話して、相手が気づけるようなヒントを言えたらアイテムゲット。3択」）。
 * - 地図（2階・1階・地下）で場所を選ぶ → その場所に、決まった探偵がついてくる（氷室ひとりの場所もある）
 * - 紙芝居（story/explore.txt）→ 画面のまん中に、氷室が言うヒントの3択（紙芝居の「選択肢」と同じ出し方）
 * - 当たり → 「気づいた」の紙芝居。その探偵が手がかりを持つ／はずれ → 「だめ」の紙芝居。手に入らない（動ける回数が残れば、もう一度行ける）
 * - 動ける回数がなくなるか、全部手に入れたら、やにかわが話しはじめる（onEnd → 討論へ）
 * 12/21 本人「もうちょっと豪華に。背景はアイテムを渡す画面（リビング）のをうっすら。地図を広げて、右に『はずれ』と出すのではなく、
 *   2D キャラをマップの上に配置して、まるばつでわかる感じに」:
 *   地図を大きく出し、行ける場所に、ついてくる人（ひとりの場所は氷室）のちびキャラ（デフォルメ。Codex で描いた）をコマのように立たせる（場所は Spot.at）。
 *   手に入れたら「○」、だめだったら「×」のはんこ（さっき行ったところは、はんこを押す動き）。階は右の見出しで切りかえる
 * 12/23 本人: 1章の「自由行動」・2章の「ミナトさがし」も、この画面（回数の制限なし。場所に行くと、そこにいる人と話すだけ。ミナトさがしは、話すと厨房と地下が地図に出て、
 *   厨房で入り口の3択。当てたら、そのまま紙芝居へ）。どの探索も、入ったときに遊び方のモーダル（EXPLORE_HELP）
 * 決まりは src/game/explore.ts
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { toKanji } from '../story/kanji';
import { EXPLORE_BGM, EXPLORE_HELP, EXPLORE_NAME, EXPLORE_TIME, ITEM_NAME, MOVES, canGo, done as doneAt, finished, floorsOf, left, missNo, newExplore, shown, spotsOf, unlimited, visit, type ExploreId, type ExploreState, type Floor, type Spot } from '../game/explore';
import { exploreScene } from '../story';
import { Kamishibai } from '../story/Kamishibai';
import { playSfx } from '../story/script';
import { playBgm } from '../story/bgm';
import { useSaveWhere } from '../game/saves';
import { EdgeBlur, GameFrame, Panel } from './Frame';

const PUB = '../';
const FLOORS: { id: Floor; name: string }[] = [
  { id: 'f2', name: '2階' },
  { id: 'f1', name: '1階' },
  { id: 'b1', name: '地下' },
];
const NAME: Record<string, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城', yanikawa: 'やにかわ', kuroda: '黒田', himuro: '私' };
/** 地図に立たせる、ちびキャラ（デフォルメ。public/chibi/<id>.webp。scripts/chibi.sh）。12/21 本人「小さくしただけじゃなくて、デフォルメした画像」。そこにいる人（people）が何人かいれば、ならべる（3人まで） */
const FIGS = (sp: Spot) => (sp.people ?? [sp.with ?? 'himuro']).slice(0, 3);
const title = (sp: Spot) => `${EXPLORE_NAME[sp.x]} ${sp.place}`;

/** retry = はずれたあと、選択肢のところから、もう一度（回数の制限がない探索） */
type Scene = { spot: Spot; step: 'talk'; retry?: boolean } | { spot: Spot; step: 'result'; title: string } | null;

/** initial: ロードしたとき、行った場所・手に入れたものを、その状態から始める */
export function Explore({ x, onEnd, initial }: { x: ExploreId; onEnd: (s: ExploreState) => void; initial?: ExploreState }) {
  const [st, setSt] = useState<ExploreState>(() => (initial?.x === x ? initial : newExplore(x)));
  // セーブは、地図から（行った場所・手に入れたものごと）。場所ごとの紙芝居の途中でセーブしても、その場所に行く前の地図から
  useSaveWhere(() => ({ where: unlimited(x) ? `${EXPLORE_NAME[x]}の地図` : `${EXPLORE_NAME[x]}の地図（あと${left(st)}回動ける）`, explore: st }));
  // 開幕（opn）は、自分の控室がある2階から
  const [floor, setFloor] = useState<Floor>(x === 'x1' ? 'b1' : x === 'opn' ? 'f2' : 'f1');
  /** 入ったときの遊び方のモーダル（12/23 本人「討論みたいにモーダルで探索方法の説明」。全部の探索で） */
  const [help, setHelp] = useState(true);
  /** 地図に新しい場所が出たときの知らせ（ミナトさがしで、やにかわと話したあと） */
  const [notice, setNotice] = useState<string | null>(null);
  const [scene, setScene] = useState<Scene>(null);
  /** さっき行ったところ（地図にもどったとき、そこだけ、はんこを押す動きをする） */
  const [last, setLast] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const spots = spotsOf(x);

  // 開発用: 探索をとばす（例: __explore.all() で全部当たり、__explore.end()）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __explore: object }).__explore = {
      state: () => st,
      all: () => {
        let s = st;
        for (let k = 0; k < 3; k++) for (const sp of spots) if (!sp.ends) s = visit(s, sp, sp.ok).state;
        setSt(s);
      },
      end: () => onEnd(st),
      // その場所に行ったことにする（ok = 当たり／はずれ。ひとりの場所は、いつも手に入る）。例: __explore.visit('x2-cam', false)
      visit: (id: string, ok = true) => {
        const sp = spots.find((p) => p.id === id);
        if (!sp) return;
        setSt((s) => visit(s, sp, sp.with ? (ok ? sp.ok : ((sp.ok ?? 0) + 1) % 3) : undefined).state);
        setLast(id);
      },
      floor: (f: Floor) => setFloor(f),
    };
  }, [st, spots, onEnd]);

  // 地図の曲（入りの紙芝居から続いている。場所ごとの紙芝居でも、そのまま流す）。自由行動は昼の館、ミナトさがしは夜にさがす曲
  // 場所に曲があれば、その紙芝居のあいだだけ（自由行動のテラス）。地図にもどったら、地図の曲（同じ曲なら、そのまま続く）
  const sceneBgm = scene?.spot.bgm;
  useEffect(() => {
    playBgm(sceneBgm ?? EXPLORE_BGM[x]);
  }, [x, sceneBgm]);

  // 地図にもどったら、さっき行ったところに、はんこ（○×）を押す音。はんこの動き（styles.css の xp-stamp。0.3秒待って0.5秒）の、紙につくところで鳴らす
  useEffect(() => {
    if (scene || !last) return;
    const t = window.setTimeout(() => playSfx('stamp'), 560);
    return () => window.clearTimeout(t);
  }, [scene, last]);

  // ---- その場所の紙芝居
  if (scene) {
    const sp = scene.spot;
    if (scene.step === 'talk') {
      const pages = exploreScene(title(sp));
      const choices = pages.at(-1)?.choices ?? [];
      // はずれたあと（回数の制限がない探索）は、選択肢のところから
      const start = scene.retry ? { page: pages.length - 1, line: Math.max(0, (pages.at(-1)?.lines.length ?? 1) - 1) } : undefined;
      return (
        <Kamishibai
          key={`talk-${sp.id}-${st.used}-${scene.retry ? 'r' : ''}`}
          chapter={EXPLORE_NAME[x]}
          savable={false}
          enter="zaza"
          exit={sp.ends ? undefined : 'zaza'}
          start={start}
          pages={pages}
          onDone={() => {
            // 氷室ひとりの場所・話すだけの場所（選択肢なし）: 手もとに入る／話したことになる。地図に新しい場所が出たら、知らせる
            const r = visit(st, sp);
            const opened = spots.filter((p) => !(st.open ?? []).includes(p.id) && (r.state.open ?? []).includes(p.id));
            setSt(r.state);
            setScene(null);
            setLast(sp.id);
            if (opened.length) setNotice(`${opened.map((p) => p.place).join('と')}が、地図に出た。`);
          }}
          onChoice={(c) => {
            const i = choices.indexOf(c);
            const r = visit(st, sp, i);
            const opened = spots.filter((p) => !(st.open ?? []).includes(p.id) && (r.state.open ?? []).includes(p.id));
            setSt(r.state);
            setLast(sp.id);
            // 当てて地図に新しい場所が出たら（開幕の控室で合鍵を取る → 離れ）、知らせて、その階を見せる
            if (opened.length) {
              setNotice(`${opened.map((p) => p.place).join('と')}が、地図に出た。`);
              setFloor(opened[0].floor);
            }
            // 当たりで探索がおわる場所（ミナトさがしの厨房）: そのまま紙芝居へ（12/23 本人「見つけるとそのまま紙芝居始まる」）
            if (r.ok && sp.ends) return onEnd(r.state);
            setScene({ spot: sp, step: 'result', title: `${title(sp)} ${r.ok ? '気づいた' : `だめ${missNo(sp, i)}`}` });
          }}
        />
      );
    }
    const back = unlimited(x) && !doneAt(st, sp) && sp.ok !== undefined;
    return (
      <Kamishibai
        key={`res-${sp.id}-${st.used}`}
        chapter={EXPLORE_NAME[x]}
        savable={false}
        enter="zaza"
        exit="zaza"
        pages={exploreScene(scene.title)}
        onDone={() => setScene(back ? { spot: sp, step: 'talk', retry: true } : null)}
      />
    );
  }

  // ---- 地図
  const done = finished(st);
  const got = Object.entries(st.got);
  const floors = floorsOf(st);
  const onFloor = spots.filter((sp) => sp.floor === floor && shown(st, sp));
  const free = unlimited(x);
  const talked = spots.filter((sp) => sp.talk && doneAt(st, sp));
  return (
    <div className="xp">
      {/* 背景は、リビング（前のアイテムを渡す画面の絵）を、うっすら */}
      <img className="xp-bg" src={`${PUB}hub/living.jpg`} alt="" />
      <EdgeBlur />
      <header className="hub-head">
        <div className="hub-place">
          <i />
          <span>
            {EXPLORE_NAME[x]}　{EXPLORE_TIME[x]}
          </span>
          <i />
        </div>
      </header>

      {!free && (
        <div className="xp-left" aria-label={`あと${left(st)}回、動ける`}>
          <small>あと</small>
          <b>{left(st)}</b>
          <small>回、動ける</small>
          <div className="xp-pips">
            {Array.from({ length: MOVES[x] }, (_, i) => (
              <i key={i} className={i < left(st) ? 'on' : ''} />
            ))}
          </div>
        </div>
      )}

      <main className="xp-stage">
        <div className="xp-board">
          <img key={floor} className="xp-board-map" src={`${PUB}map/${floor}.jpg`} alt={`${FLOORS.find((f) => f.id === floor)?.name}の地図`} />
          {onFloor.length === 0 && <p className="xp-board-none">この階には、行く場所がない</p>}
          {onFloor.map((sp) => {
            const holder = st.got[sp.item];
            const misses = st.misses[sp.id] ?? 0;
            const go = canGo(st, sp);
            const fin = doneAt(st, sp);
            const mark = fin ? 'ok' : misses > 0 ? 'ng' : '';
            const who = (sp.people ?? []).map((p) => NAME[p]);
            const tag = sp.sealed
              ? sp.sealed
              : sp.tag && !fin
                ? sp.tag
              : sp.talk
                ? fin
                  ? '話した'
                  : `${who.join('と')}がいる`
                : sp.people
                  ? 'みんなが集まっている'
                  : holder
                    ? `${ITEM_NAME[sp.item]}（${NAME[holder]}）`
                    : sp.with
                      ? `${NAME[sp.with]}が、ついてくる`
                      : 'ひとりで行く';
            const figs = sp.sealed ? [] : FIGS(sp);
            return (
              <button
                key={sp.id}
                className={`xp-pin${go ? ' go' : ''}${mark ? ` ${mark}` : ''}${last === sp.id ? ' new' : ''}${sp.sealed ? ' sealed' : ''}`}
                style={{ left: `${sp.at[0]}%`, top: `${sp.at[1]}%`, zIndex: Math.round(sp.at[1]) } as CSSProperties}
                disabled={!go}
                onClick={() => {
                  // 紙芝居のない「おわりの場所」（開幕の離れ）: 選ぶと、そのまま次の紙芝居へ
                  if (sp.ends && sp.talk && exploreScene(title(sp)).length === 0) return onEnd(visit(st, sp).state);
                  setScene({ spot: sp, step: 'talk' });
                }}
              >
                <span className="xp-pin-ring" />
                {figs.map((f, k) => (
                  <img
                    key={f}
                    className="xp-pin-fig"
                    src={`${PUB}chibi/${f}.webp`}
                    alt=""
                    draggable={false}
                    style={figs.length > 1 ? ({ marginLeft: `${(k - (figs.length - 1) / 2) * 3.2}cqw` } as CSSProperties) : undefined}
                  />
                ))}
                <span className="xp-pin-tag">
                  <b>{toKanji(sp.place)}</b>
                  <small>{toKanji(tag)}</small>
                </span>
                {mark && <span className={`xp-stamp ${mark}`} aria-label={mark === 'ok' ? '手に入れた' : 'だめだった'} />}
                {mark === 'ng' && misses > 1 && <span className="xp-stamp-n">{misses}</span>}
              </button>
            );
          })}
        </div>
        <nav className="xp-floors">
          {FLOORS.filter((f) => floors.includes(f.id)).map((f) => (
            <button key={f.id} className={floor === f.id ? 'on' : ''} data-sfx="toggle" onClick={() => setFloor(f.id)}>
              {f.name}
              {spots.some((sp) => sp.floor === f.id && canGo(st, sp)) && <em className="xp-dot" />}
            </button>
          ))}
        </nav>
      </main>

      {free && x !== 'opn' ? (
        <div className="xp-got">
          <h3>話した</h3>
          {talked.length === 0 ? (
            <p className="xp-none">まだ、だれとも話していない</p>
          ) : (
            <ul>
              {talked.map((sp) => (
                <li key={sp.id}>
                  <i />
                  <span>{toKanji(sp.place)}</span>
                  <small>{toKanji((sp.people ?? []).map((p) => NAME[p]).join('・'))}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
      <div className="xp-got">
        <h3>{x === 'opn' ? '持ちもの' : '手がかり'}</h3>
        {got.length === 0 ? (
          <p className="xp-none">まだ、何もない</p>
        ) : (
          <ul>
            {got.map(([item, who]) => (
              <li key={item}>
                <i />
                <span>{toKanji(ITEM_NAME[item])}</span>
                {who !== 'himuro' && <small>{NAME[who]}</small>}
              </li>
            ))}
          </ul>
        )}
      </div>
      )}

      {/* 自由行動は、全員と話したら夕食へ。ミナトさがしは、入り口を見つけたら、そのまま紙芝居へ（ボタンなし） */}
      {!free && (
        <button className="hub-option xp-back" onClick={() => (done ? onEnd(st) : setLeaving(true))}>
          {done ? 'やにかわさんのところへ（討論へ）' : 'リビングに戻る'}
        </button>
      )}
      {x === 'free' && done && (
        <button className="hub-option xp-back" onClick={() => onEnd(st)}>
          夕食へ（18:00）
        </button>
      )}
      <GameFrame />

      {help && (
        <Panel title={EXPLORE_HELP[x].heading} sub={EXPLORE_NAME[x]}>
          <ul className="xp-help">
            {EXPLORE_HELP[x].rules.map(([b, t]) => (
              <li key={b}>
                <b>{toKanji(b)}</b>
                {t && <span>{toKanji(t)}</span>}
              </li>
            ))}
          </ul>
          <p className="xp-help-goal">{toKanji(EXPLORE_HELP[x].goal)}</p>
          <div className="hub-actions">
            <button className="hub-btn primary" data-sfx="start" onClick={() => setHelp(false)}>
              始める
            </button>
          </div>
        </Panel>
      )}
      {notice && (
        <Panel title="地図が、ひろがった" sub={EXPLORE_NAME[x]} onClose={() => setNotice(null)}>
          <p className="hub-item-text">{toKanji(notice)}</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => setNotice(null)}>
              OK
            </button>
          </div>
        </Panel>
      )}
      {x === 'free' && done && !help && !scene && (
        <Panel title="夕食の時間" sub="18:00">
          <p className="hub-item-text">{toKanji('全員と話した。そろそろ、夕食の支度をしないと。')}</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => onEnd(st)}>
              食堂へ
            </button>
          </div>
        </Panel>
      )}

      {!free && done && !leaving && left(st) <= 0 && (
        <Panel title="時間です" sub={EXPLORE_NAME[x]}>
          <p className="hub-item-text">やにかわさんが、話し始める。</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => onEnd(st)}>
              リビングへ
            </button>
          </div>
        </Panel>
      )}
      {leaving && (
        <Panel title="リビングに戻る？" sub="確かめる" onClose={() => setLeaving(false)}>
          <p className="hub-item-text">まだ、あと{left(st)}回、動けます。戻ると、やにかわさんが話し始めます（討論へ）。</p>
          <div className="hub-actions">
            <button className="hub-btn" data-sfx="back" onClick={() => setLeaving(false)}>
              まだ歩く
            </button>
            <button className="hub-btn primary" onClick={() => onEnd(st)}>
              戻る
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
