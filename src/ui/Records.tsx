/**
 * 記録（タイトルの「記録」）。12/22 本人「ED 一覧と、見つけた CG が見れる。そのときの説明。ED はクリックでロードできてもいい」。
 * - エンディング: 6つ。見たものは名前と説明、「もう一度見る」でそのエンディングの紙芝居から（見ていないものは「？？？」）
 * - CG: 出てくる順にならべる。見つけたものは押すと大きく出る（動く絵のまま）。下に、そのときの文。← → で前後、Esc で閉じる
 * データは src/story/gallery.ts
 */
import { useEffect, useState } from 'react';
import { Panel } from './Frame';
import { CgPicture } from '../story/CgPicture';
import { ALL_CG, useFoundCg } from '../story/gallery';
import { uiSound } from './uiSound';
import { toKanji } from '../story/kanji';

const IMG = '../story/';

export interface EndingRecord {
  key: string;
  name: string;
  got: boolean;
  /** 見たあとに出す説明 */
  text: string;
}

export function Records({ endings, onPlay, onClose }: { endings: EndingRecord[]; onPlay: (key: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'ed' | 'cg'>('ed');
  const found = useFoundCg();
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
    <div className="sys-layer">
      <Panel title="記録" sub={tab === 'ed' ? `エンディング ${endings.filter((e) => e.got).length} / ${endings.length}` : `見つけた CG ${got.length} / ${ALL_CG.length}`} wide onClose={view === null ? onClose : undefined}>
        <div className="sys-tabs">
          <button type="button" className={tab === 'ed' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('ed')}>
            エンディング
          </button>
          <button type="button" className={tab === 'cg' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('cg')}>
            CG
          </button>
        </div>
        {tab === 'ed' ? (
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
