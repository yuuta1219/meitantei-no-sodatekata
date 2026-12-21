/**
 * 一枚絵を出す（紙芝居 Kamishibai.tsx と、一枚絵の一覧 /cg/ で共通）。
 * 12/21 本人「一枚絵は Live2D みたいにレイヤー分けして、基本的に少し動くように」
 *            「cg-true-end なら髪の毛がゆれる、cg-carrot なら耳がぴこぴこして、フォークでニンジンを動かす動作を続ける感じ」
 *
 * 出し方は3とおり（上ほど優先）:
 *   1. 部品ごとに動かす（cgParts.ts の CG_PARTS）… public/story/<絵>.<部品>.webp（奥は .bg.jpg）を重ねて、部品ごとに動き（ゆれる・ぴこぴこ・行ったり来たり）をつける
 *   2. 奥と手前の2枚（layers.json）… 奥はただよい、手前は逆に少し動いて、息をする
 *   3. 1枚の絵
 * 動きは src/ui/styles.css の .ks-a-*（部品）・.ks-scene-*（絵ぜんたい）・.ks-fx-*（光などの重ね）
 */
import layers from './layers.json';
import { CG_PARTS, type Fx } from './cgParts';
import { HairWind, type HairDef } from './HairWind';
import trueEndHair from './hair/true-end.json';

/** 風になびく髪のデータ（cgParts.ts の hair） */
const HAIR: Record<string, HairDef> = { 'true-end': trueEndHair as HairDef };

const LAYERS = layers as Record<string, string>;

/** その絵が、どの出し方になるか */
export const cgKind = (key: string): 'parts' | 'layers' | 'flat' => (CG_PARTS[key]?.parts ? 'parts' : LAYERS[key] !== undefined ? 'layers' : 'flat');
/** 動くか（部品・レイヤー・重ねる動きのどれかがある） */
export const cgMoves = (key: string): boolean => cgKind(key) !== 'flat' || !!CG_PARTS[key]?.fx?.length;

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
        {def!.parts!.map((p, i) => (
          <img
            key={p.id}
            className={`ks-l ks-p${p.anim ? ` ks-a-${p.anim}` : ''}`}
            style={p.origin ? { transformOrigin: p.origin } : undefined}
            src={`${base}${k}.${p.id}.${p.ext ?? (p.id === 'bg' ? 'jpg' : 'webp')}`}
            alt=""
            onError={i === 0 ? onError : undefined}
          />
        ))}
        {def!.hair && HAIR[def!.hair] && <HairWind dir={`${base}${k}-hair/`} def={HAIR[def!.hair]} still={mode === 'still'} />}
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
