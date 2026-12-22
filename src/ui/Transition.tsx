/**
 * 場面がかわるときの演出の絵（どれを使うかは src/story/transitions.ts）。紙芝居（Kamishibai.tsx）と討論（Debate.tsx）で使う。
 * cover = 隠していくところ（隠しきったら、うしろでページを切りかえる）、reveal = あらわしていくところ。
 * 動きは styles.css の .tx-*（.tr は枠の右上の角 gf-corner tr とかぶるので使わない）。
 * 赤い糸（thread）だけは canvas（ThreadWeave.tsx。赤い糸が集まって画面をうめる → その糸が切り刻まれて、かけらがはじけ飛ぶ）。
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
/** 開発用: window.__txSlow = 8 で、演出を8倍ゆっくりにする（スクショで1コマずつ見るため）。本番では効かない */
const slow = (): number => (import.meta.env.DEV && typeof window !== 'undefined' ? Number((window as unknown as { __txSlow?: number }).__txSlow) || 1 : 1);
const kindOf = (k: TransKind): TransKind => (reducedMotion() && k !== 'cut' ? 'fade' : k);
export const coverMs = (k: TransKind): number => COVER_MS[kindOf(k)] * slow();
export const revealMs = (k: TransKind): number => REVEAL_MS[kindOf(k)] * slow();

export function TransitionLayer({ t }: { t: TransState | null }) {
  if (!t || t.kind === 'cut') return null;
  const kind = kindOf(t.kind);
  const style = { '--cover': `${coverMs(kind)}ms`, '--reveal': `${revealMs(kind)}ms` } as CSSProperties;
  if (kind === 'thread') {
    // 赤い糸が集まって画面をうめる（cover。前のまま）→ その糸が切り刻まれて、かけらがはじけ飛ぶ（reveal）。12/22・12/23 本人
    // cover と reveal で同じ層を使いつづける（key をつけない。うめた画面のまま、切りはじめるため）
    return (
      <div className={`tx tx-thread ${t.phase}`} style={style} aria-hidden="true">
        <ThreadWeave phase={t.phase} id={t.id} coverMs={coverMs(kind)} revealMs={revealMs(kind)} />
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
