/**
 * 記録（タイトルの「記録」）。12/22 本人「ED 一覧と、見つけた CG が見れる。そのときの説明。ED はクリックでロードできてもいい」。
 * - エンディング: 6つ。見たものは名前と説明、「もう一度見る」でそのエンディングの紙芝居から（見ていないものは「？？？」）
 * - CG: 出てくる順にならべる。見つけたものは押すと大きく出る（動く絵のまま）。下に、そのときの文。← → で前後、Esc で閉じる
 * - BGM（12/23 本人「記録に BGM のランも追加して聞けるようにして欲しい。初期は？？？で、エンドロールも見れるようにして欲しい」）:
 *   ゲームに出てくる順の19曲。聞いた曲だけ題と場面が出て、押すと鳴る（もう一度押すと止まる・「次の曲」）。まだのものは「？？？」。
 *   いちばん下にエンドロール（真エンドの ED の動画。一度流れたら見られる。終わると記録にもどる）。記録を閉じると、タイトルの曲にもどる
 * データは src/story/gallery.ts（CG）と src/story/bgmRoom.ts（BGM・エンドロール）
 */
import { useEffect, useRef, useState } from 'react';
import { Panel } from './Frame';
import { CgPicture } from '../story/CgPicture';
import { ALL_CG, useFoundCg } from '../story/gallery';
import { uiSound } from './uiSound';
import { toKanji } from '../story/kanji';
import { BGM_TRACKS, backfillBgm, useBgmRoom } from '../story/bgmRoom';
import { playBgm, stopBgm } from '../story/bgm';
import { EdMovie } from './EdMovie';

const IMG = '../story/';

export interface EndingRecord {
  key: string;
  name: string;
  got: boolean;
  /** 見たあとに出す説明 */
  text: string;
}

export function Records({ endings, onPlay, onClose }: { endings: EndingRecord[]; onPlay: (key: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'ed' | 'cg' | 'bgm'>('ed');
  const found = useFoundCg();
  // ---- BGM（音楽室）とエンドロール
  const room = useBgmRoom();
  const heardTracks = BGM_TRACKS.filter((t) => room.heard.includes(t.name));
  const [playing, setPlaying] = useState<string | null>(null);
  const [movie, setMovie] = useState(false);
  /** 記録で曲を変えたか（閉じるとき、タイトルの曲にもどす） */
  const changed = useRef(false);
  useEffect(() => {
    // この仕組みを入れる前に遊んだ人: 見たエンディングから、通った場面の曲を開く（1回だけ）
    backfillBgm(endings.filter((e) => e.got).map((e) => e.key));
    return () => {
      if (changed.current) playBgm('title');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const play = (name: string) => {
    changed.current = true;
    stopBgm();
    if (playing === name) {
      setPlaying(null);
      return;
    }
    // 1回だけ流れる曲（事件）も、頭から鳴らしなおせるように、いったん止めてから
    playBgm(name);
    setPlaying(name);
  };
  const playNext = () => {
    if (!heardTracks.length) return;
    const i = heardTracks.findIndex((t) => t.name === playing);
    play(heardTracks[(i + 1) % heardTracks.length].name);
  };
  const got = ALL_CG.filter((c) => found.includes(c.key));
  const [view, setView] = useState<number | null>(null);
  const cur = view === null ? null : got[view];

  useEffect(() => {
    if (view === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        uiSound('back');
        setView(null);
      } else if (e.key === 'ArrowRight') {
        uiSound('hover');
        setView((i) => (i === null ? i : (i + 1) % got.length));
      } else if (e.key === 'ArrowLeft') {
        uiSound('hover');
        setView((i) => (i === null ? i : (i - 1 + got.length) % got.length));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [view, got.length]);

  return (
    // rec-layer: うしろの幕を、ほぼ不透明・ぼかしなしにする（12/23 本人「記録画面でスクロールしてくると、一瞬トップの画像が出てきてバグる」。styles.css）
    <div className="sys-layer rec-layer">
      <Panel
        title="記録"
        sub={
          tab === 'ed'
            ? `エンディング ${endings.filter((e) => e.got).length} / ${endings.length}`
            : tab === 'cg'
              ? `見つけた CG ${got.length} / ${ALL_CG.length}`
              : `聞いた曲 ${heardTracks.length} / ${BGM_TRACKS.length}`
        }
        wide
        onClose={view === null && !movie ? onClose : undefined}
      >
        <div className="sys-tabs">
          <button type="button" className={tab === 'ed' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('ed')}>
            エンディング
          </button>
          <button type="button" className={tab === 'cg' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('cg')}>
            CG
          </button>
          <button type="button" className={tab === 'bgm' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('bgm')}>
            BGM
          </button>
        </div>
        {tab === 'bgm' ? (
          <div className="rec-bgm">
            <div className="rec-bgm-bar">
              <span>{playing ? `♪ ${BGM_TRACKS.find((t) => t.name === playing)?.title ?? ''}` : '曲を押すと、鳴ります（音量は、設定の BGM）'}</span>
              {playing && (
                <button type="button" data-sfx="toggle" onClick={() => play(playing)}>
                  ■ 止める
                </button>
              )}
              <button type="button" data-sfx="toggle" disabled={!heardTracks.length} onClick={playNext}>
                次の曲 ▶▶
              </button>
            </div>
            <ul className="rec-eds rec-tracks">
              {BGM_TRACKS.map((t, i) => {
                const open = room.heard.includes(t.name);
                return (
                  <li key={t.name} className={`${open ? 'got' : ''}${playing === t.name ? ' on' : ''}`}>
                    <em className="rec-no">{String(i + 1).padStart(2, '0')}</em>
                    <div className="rec-ed-body">
                      <b>{open ? toKanji(t.title) : '？？？'}</b>
                      <small>{open ? toKanji(t.scene) : 'まだ聞いていない'}</small>
                    </div>
                    {open && (
                      <button type="button" className="rec-play" data-sfx="none" onClick={() => play(t.name)}>
                        {playing === t.name ? '■ 止める' : '▶ 聞く'}
                      </button>
                    )}
                  </li>
                );
              })}
              <li className={`rec-endroll${room.ed ? ' got' : ''}`}>
                <em className="rec-no">ED</em>
                <div className="rec-ed-body">
                  <b>{room.ed ? 'エンドロール' : '？？？'}</b>
                  <small>{room.ed ? toKanji('真エンドのエンディングの動画（主題歌つき）') : 'まだ見ていない'}</small>
                </div>
                {room.ed && (
                  <button
                    type="button"
                    className="rec-play"
                    data-sfx="start"
                    onClick={() => {
                      changed.current = true;
                      setPlaying(null);
                      setMovie(true);
                    }}
                  >
                    見る ▶
                  </button>
                )}
              </li>
            </ul>
          </div>
        ) : tab === 'ed' ? (
          <ul className="rec-eds">
            {endings.map((e) => (
              <li key={e.key} className={e.got ? 'got' : ''}>
                <i aria-hidden="true" />
                <div className="rec-ed-body">
                  <b>{e.got ? toKanji(e.name) : '？？？'}</b>
                  <small>{e.got ? toKanji(e.text) : 'まだ見ていない'}</small>
                </div>
                {e.got && (
                  <button type="button" className="rec-play" onClick={() => onPlay(e.key)}>
                    もう一度見る ▶
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="rec-cgs">
            {ALL_CG.map((c) => {
              const i = got.findIndex((g) => g.key === c.key);
              return i < 0 ? (
                <div key={c.key} className="rec-cg locked" aria-label="まだ見つけていない">
                  <span>？</span>
                </div>
              ) : (
                <button type="button" key={c.key} className="rec-cg" data-sfx="open" onClick={() => setView(i)} title={c.where}>
                  <img src={`${IMG}${c.key}.jpg`} alt="" loading="lazy" />
                  <small>{toKanji(c.where)}</small>
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {/* エンドロール（真エンドの ED の動画）。終わったら、記録にもどる（TRUE END のページには行かない） */}
      {movie && <EdMovie onDone={() => setMovie(false)} />}

      {cur && (
        <div
          className="rec-view"
          onClick={() => {
            uiSound('back');
            setView(null);
          }}
        >
          <div className="rec-view-pic" onClick={(e) => e.stopPropagation()}>
            <CgPicture key={cur.key} base={IMG} k={cur.key} />
          </div>
          <div className="rec-view-cap" onClick={(e) => e.stopPropagation()}>
            <b>{toKanji(cur.where)}</b>
            {cur.lines.map((l, i) => (
              <p key={i}>
                {l.who ? (
                  <>
                    <em>{l.who}</em>「{toKanji(l.text)}」
                  </>
                ) : (
                  toKanji(l.text)
                )}
              </p>
            ))}
          </div>
          <div className="rec-view-nav" onClick={(e) => e.stopPropagation()}>
            <button type="button" data-sfx="toggle" onClick={() => setView((i) => (i === null ? i : (i - 1 + got.length) % got.length))}>
              ← 前
            </button>
            <span>
              {(view ?? 0) + 1} / {got.length}
            </span>
            <button type="button" data-sfx="toggle" onClick={() => setView((i) => (i === null ? i : (i + 1) % got.length))}>
              次 →
            </button>
            <button type="button" data-sfx="back" onClick={() => setView(null)}>
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
