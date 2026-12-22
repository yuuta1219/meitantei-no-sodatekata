/**
 * 場面がかわるときの演出の絵（どれを使うかは src/story/transitions.ts）。紙芝居（Kamishibai.tsx）と討論（Debate.tsx）で使う。
 * cover = 隠していくところ（隠しきったら、うしろでページを切りかえる）、reveal = あらわしていくところ。
 * 動きは styles.css の .tx-*（.tr は枠の右上の角 gf-corner tr とかぶるので使わない）。赤い糸（thread）だけは canvas（ThreadWeave.tsx）。
 */
import type { CSSProperties } from 'react';
import { ThreadWeave } from './ThreadWeave';
import { COVER_MS, REVEAL_MS, type TransKind } from '../story/transitions';

export interface TransState {
  kind: TransKind;
  phase: 'cover' | 'reveal';
  id: number;
}

/** 動きを減らす設定（OS の「視差効果を減らす」）のときは、黒く溶けるだけにする */
export const reducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const coverMs = (k: TransKind): number => COVER_MS[reducedMotion() && k !== 'cut' ? 'fade' : k];
export const revealMs = (k: TransKind): number => REVEAL_MS[reducedMotion() && k !== 'cut' ? 'fade' : k];

export function TransitionLayer({ t }: { t: TransState | null }) {
  if (!t || t.kind === 'cut') return null;
  const kind: TransKind = reducedMotion() ? 'fade' : t.kind;
  const style = { '--cover': `${COVER_MS[kind]}ms`, '--reveal': `${REVEAL_MS[kind]}ms` } as CSSProperties;
  if (kind === 'thread') {
    // 赤い糸が、まん中からぐるぐる渦をまいて広がり、画面ぜんぶを塗りかためる（cover）→ 白く光って、ほどける（reveal）。12/22 本人
    return (
      <div className={`tx tx-thread ${t.phase}`} style={style} aria-hidden="true">
        <ThreadWeave phase={t.phase} id={t.id} coverMs={COVER_MS.thread} revealMs={REVEAL_MS.thread} />
        {t.phase === 'reveal' && <i className="tx-thread-flash" />}
      </div>
    );
  }
  return (
    <div key={`${t.id}-${t.phase}`} className={`tx tx-${kind} ${t.phase}`} style={style} aria-hidden="true">
      {kind === 'zaza' && Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--i': i, '--d': (i * 5) % 8 } as CSSProperties} />)}
      {kind === 'crt' && (
        <>
          <i className="tx-crt-top" />
          <i className="tx-crt-bottom" />
          <i className="tx-crt-line" />
        </>
      )}
    </div>
  );
}
