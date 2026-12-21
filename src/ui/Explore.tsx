/**
 * 探索の画面（法廷パロ。12/21 本人「マップを見て移動して、そこに誰かがついてきて、紙芝居で少し話して、相手が気づけるようなヒントを言えたらアイテムゲット。3択」）。
 * - 地図（2階・1階・地下）で場所を選ぶ → その場所に、決まった探偵がついてくる（氷室ひとりの場所もある）
 * - 紙芝居（story/explore.txt）→ 画面のまん中に、氷室が言うヒントの3択（紙芝居の「選択肢」と同じ出し方）
 * - 当たり → 「気づいた」の紙芝居。その探偵が手がかりを持つ／はずれ → 「だめ」の紙芝居。手に入らない（動ける回数が残れば、もう一度行ける）
 * - 動ける回数がなくなるか、全部手に入れたら、やにかわが話しはじめる（onEnd → 討論へ）
 * 決まりは src/game/explore.ts
 */
import { useEffect, useState } from 'react';
import { EXPLORE_NAME, EXPLORE_TIME, ITEM_NAME, MOVES, canGo, finished, left, missNo, newExplore, spotsOf, visit, type ExploreId, type ExploreState, type Floor, type Spot } from '../game/explore';
import { exploreScene } from '../story';
import { Kamishibai } from '../story/Kamishibai';
import { EdgeBlur, GameFrame, Panel } from './Frame';

const PUB = '../';
const FLOORS: { id: Floor; name: string }[] = [
  { id: 'f2', name: '2階' },
  { id: 'f1', name: '1階' },
  { id: 'b1', name: '地下' },
];
const NAME: Record<string, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城', himuro: 'わたし' };
const title = (sp: Spot) => `${EXPLORE_NAME[sp.x]} ${sp.place}`;

type Scene = { spot: Spot; step: 'talk' } | { spot: Spot; step: 'result'; title: string } | null;

export function Explore({ x, onEnd }: { x: ExploreId; onEnd: (s: ExploreState) => void }) {
  const [st, setSt] = useState<ExploreState>(() => newExplore(x));
  const [floor, setFloor] = useState<Floor>(x === 'x1' ? 'b1' : 'f1');
  const [scene, setScene] = useState<Scene>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const spots = spotsOf(x);

  // 開発用: 探索をとばす（例: __explore.all() で全部当たり、__explore.end()）
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __explore: object }).__explore = {
      state: () => st,
      all: () => {
        let s = st;
        for (const sp of spots) s = visit(s, sp, sp.ok).state;
        setSt(s);
      },
      end: () => onEnd(st),
    };
  }, [st, spots, onEnd]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 3200);
    return () => clearTimeout(t);
  }, [note]);

  // ---- その場所の紙芝居
  if (scene) {
    const sp = scene.spot;
    if (scene.step === 'talk') {
      const pages = exploreScene(title(sp));
      const choices = pages.at(-1)?.choices ?? [];
      return (
        <Kamishibai
          key={`talk-${sp.id}-${st.used}`}
          pages={pages}
          onDone={() => {
            // 氷室ひとりの場所（選択肢なし）: そのまま、わたしの手もとに入る
            const r = visit(st, sp);
            setSt(r.state);
            setScene(null);
            setNote({ text: `「${ITEM_NAME[sp.item]}」を、わたしが持っておく`, ok: true });
          }}
          onChoice={(c) => {
            const i = choices.indexOf(c);
            const r = visit(st, sp, i);
            setSt(r.state);
            setScene({ spot: sp, step: 'result', title: `${title(sp)} ${r.ok ? '気づいた' : `だめ${missNo(sp, i)}`}` });
            setNote(r.ok ? { text: `${NAME[sp.with!]}が「${ITEM_NAME[sp.item]}」を持った`, ok: true } : { text: '何も、残らなかった', ok: false });
          }}
        />
      );
    }
    return <Kamishibai key={`res-${sp.id}-${st.used}`} pages={exploreScene(scene.title)} onDone={() => setScene(null)} />;
  }

  // ---- 地図
  const done = finished(st);
  const got = Object.entries(st.got);
  const onFloor = spots.filter((sp) => sp.floor === floor);
  return (
    <div className="xp">
      <img className="xp-bg" src={`${PUB}story/bg/living-night.jpg`} alt="" />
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

      <main className="xp-main">
        <section className="xp-map">
          <nav className="hub-tabs">
            {FLOORS.map((f) => (
              <button key={f.id} className={floor === f.id ? 'on' : ''} onClick={() => setFloor(f.id)}>
                {f.name}
                {spots.some((sp) => sp.floor === f.id && canGo(st, sp)) && <em className="xp-dot" />}
              </button>
            ))}
          </nav>
          <div className="xp-map-img">
            <img key={floor} src={`${PUB}map/${floor}.jpg`} alt={`${FLOORS.find((f) => f.id === floor)?.name}の地図`} />
          </div>
        </section>

        <section className="xp-spots">
          <h3>行く場所を、えらぶ</h3>
          {onFloor.length === 0 && <p className="xp-none">この階には、行く場所がない</p>}
          {onFloor.map((sp) => {
            const holder = st.got[sp.item];
            const misses = st.misses[sp.id] ?? 0;
            return (
              <button key={sp.id} className={`xp-spot${holder ? ' got' : ''}`} disabled={!canGo(st, sp)} onClick={() => setScene({ spot: sp, step: 'talk' })}>
                <b>{sp.place}</b>
                <small>{sp.with ? `${NAME[sp.with]}が、ついてくる` : 'ひとりで行く'}</small>
                {holder ? <em className="ok">手に入れた（{NAME[holder]}）</em> : misses > 0 ? <em className="ng">はずれ {misses}</em> : null}
              </button>
            );
          })}
          <div className="xp-got">
            <h3>持っているもの</h3>
            {got.length === 0 ? (
              <p className="xp-none">まだ、何もない</p>
            ) : (
              <ul>
                {got.map(([item, who]) => (
                  <li key={item}>
                    <span>{ITEM_NAME[item]}</span>
                    <small>{NAME[who]}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <button className="hub-option xp-back" onClick={() => (done ? onEnd(st) : setLeaving(true))}>
        {done ? 'やにかわさんのところへ（討論へ）' : 'リビングにもどる'}
      </button>
      {note && <div className={`xp-note${note.ok ? ' ok' : ''}`}>{note.text}</div>}
      <GameFrame />

      {done && !leaving && left(st) <= 0 && (
        <Panel title="時間です" sub={EXPLORE_NAME[x]}>
          <p className="hub-item-text">やにかわさんが、話しはじめる。</p>
          <div className="hub-actions">
            <button className="hub-btn primary" onClick={() => onEnd(st)}>
              リビングへ
            </button>
          </div>
        </Panel>
      )}
      {leaving && (
        <Panel title="リビングにもどる？" sub="確かめる" onClose={() => setLeaving(false)}>
          <p className="hub-item-text">まだ、あと{left(st)}回、動けます。もどると、やにかわさんが話しはじめます（討論へ）。</p>
          <div className="hub-actions">
            <button className="hub-btn" onClick={() => setLeaving(false)}>
              まだ歩く
            </button>
            <button className="hub-btn primary" onClick={() => onEnd(st)}>
              もどる
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
