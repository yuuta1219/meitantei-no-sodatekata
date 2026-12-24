/**
 * 一枚絵を出す（紙芝居 Kamishibai.tsx と、一枚絵の一覧 /cg/ で共通）。
 * 12/21 本人「一枚絵は Live2D みたいにレイヤー分けして、基本的に少し動くように」
 *            「cg-true-end なら髪の毛がゆれる、cg-carrot なら耳がぴこぴこして、フォークでニンジンを動かす動作を続ける感じ」
 *
 * 12/21 本人「動くだけのやつ、違和感すごい。地面を滑ってるみたい。パーツを動かす方針に」→ 絵ぜんたいや人をまるごとすべらせる動きは使わない
 *
 * 出し方は3とおり（上ほど優先）:
 *   1. 部品ごとに動かす（cgParts.ts の CG_PARTS）… public/story/<絵>.<部品>.webp（部品を抜いた絵ぜんたいは .base.jpg、奥は .bg.jpg）を重ねて、
 *      部品ごとに動き（指さす・手がふるえる・ぴこぴこ・行ったり来たり）をつける。髪は網の目で曲げて、風になびかせる（HairWind.tsx）
 *   2. 奥と手前の2枚（layers.json）… 手前の雨が流れる・浮き輪が水にうく、だけ（scripts/layers.sh の MODE）
 *   3. 1枚の絵（上に、ろうそく・ノイズ・煙などを重ねる）
 * 動きは src/ui/styles.css の .ks-a-*（部品）・.ks-scene-*（絵ぜんたい）・.ks-fx-*（光などの重ね）
 */
import layers from './layers.json';
import { CG_PARTS, type Fx } from './cgParts';
import { HairWind } from './HairWind';

const LAYERS = layers as Record<string, string>;

/**
 * その絵が、どの出し方になるか。
 * 12/21 本人「動くだけのやつ、違和感すごい。地面を滑ってるみたい。パーツを動かす方針に」:
 *   奥と手前を逆にただよわせる動き・人がまるごとふくらむ動きはやめた。奥と手前の2枚は、手前に動きの名前（rain など）があるときだけ使う
 */
export const cgKind = (key: string): 'parts' | 'layers' | 'flat' => (CG_PARTS[key]?.parts ? 'parts' : LAYERS[key] ? 'layers' : 'flat');
/** 動くか（部品・レイヤー・重ねる動きのどれかがある） */
export const cgMoves = (key: string): boolean => cgKind(key) !== 'flat' || !!CG_PARTS[key]?.fx?.length;

/** その絵を出すときに読む画像の URL（先読み用。12/24 本人「そうしよ」＝次のページの一枚絵も先に読む） */
export function cgUrls(base: string, k: string): string[] {
  const kind = cgKind(k);
  if (kind === 'parts')
    return CG_PARTS[k]!.parts!.map((p) => `${base}${k}.${p.id}.${p.bend ? 'webp' : (p.ext ?? (p.id === 'bg' || p.id === 'base' ? 'jpg' : 'webp'))}`);
  if (kind === 'layers') return [`${base}${k}.bg.jpg`, `${base}${k}.fg.webp`];
  return [`${base}${k}.jpg`];
}

/** 上に重ねる動き（ろうそく・ノイズ・ほこり など） */
function Effects({ fx }: { fx?: Fx[] }) {
  return (
    <>
      {fx?.map((f, i) => (
        <div
          key={i}
          className={`ks-fx ks-fx-${f.id}`}
          style={f.x !== undefined ? ({ '--x': `${f.x}%`, '--y': `${f.y ?? 50}%`, '--w': `${f.w ?? 12}%`, '--h': `${f.h ?? f.w ?? 12}%` } as React.CSSProperties) : undefined}
        />
      ))}
    </>
  );
}

/** mode: all = ふつう（動く）／still = 重ねるが動かさない／orig = もとの1枚の絵／bg・fg = 奥だけ・手前だけ（2枚のとき） */
export function CgPicture({ base, k, mode = 'all', onError }: { base: string; k: string; mode?: 'all' | 'still' | 'orig' | 'bg' | 'fg'; onError?: () => void }) {
  const kind = cgKind(k);
  const def = CG_PARTS[k];
  const fx = mode === 'orig' || mode === 'bg' || mode === 'fg' ? undefined : def?.fx;
  const scene = mode !== 'orig' && def?.scene ? ` ks-scene-${def.scene}` : '';
  const still = mode === 'still' ? ' ks-still' : '';
  if (kind === 'flat' || mode === 'orig') {
    if (!fx?.length && !scene) return <img className="ks-img" src={`${base}${k}.jpg`} alt="" onError={onError} />;
    return (
      <div className={`ks-img ks-parts${scene}${still}`}>
        <img className="ks-l" src={`${base}${k}.jpg`} alt="" onError={onError} />
        <Effects fx={fx} />
      </div>
    );
  }
  if (kind === 'parts') {
    return (
      <div className={`ks-img ks-parts${scene}${still}`}>
        {def!.parts!.map((p, i) =>
          p.bend ? (
            <HairWind
              key={p.id}
              dir={`${base}${k}.`}
              def={{ box: [0, 0, 1536, 1024], root: p.bend.root, parts: [{ n: p.id, d0: p.bend.d0, d1: p.bend.d1, amp: p.bend.amp, ph: p.bend.ph ?? 0 }] }}
              still={mode === 'still'}
            />
          ) : (
          <img
            key={p.id}
            className={`ks-l ks-p${p.anim ? ` ks-a-${p.anim}` : ''}`}
            style={p.origin ? { transformOrigin: p.origin } : undefined}
            src={`${base}${k}.${p.id}.${p.ext ?? (p.id === 'bg' || p.id === 'base' ? 'jpg' : 'webp')}`}
            alt=""
            onError={i === 0 ? onError : undefined}
          />
          ),
        )}
        <Effects fx={fx} />
      </div>
    );
  }
  return (
    <div className={`ks-img ks-layered${LAYERS[k] ? ` ks-lay-${LAYERS[k]}` : ''}${scene}${still} cg-mode-${mode}`}>
      {mode !== 'fg' && <img className="ks-l ks-l-bg" src={`${base}${k}.bg.jpg`} alt="" onError={onError} />}
      {mode !== 'bg' && <img className="ks-l ks-l-fg" src={`${base}${k}.fg.webp`} alt="" />}
      <Effects fx={fx} />
    </div>
  );
}
