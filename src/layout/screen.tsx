/**
 * 紙芝居の1ページ（ふつうは、やにかわの夕食 ep1/cg-carrot）を、絵の出し方を変えて出す試し（/layout/screen.html?mode=…）。
 * 12/23 本人「画像はどの画面サイズでもちゃんと見えるようにしたい」「それぞれテスト画面を、やにかわの画像で作って欲しい」
 * 中身は本物の Kamishibai。出し方は src/layout/layout.css の html[data-layout] だけで変える:
 *   now = いま（cover・ゆっくり1.12倍まで寄る）／a = 3:2 の画面ごと拡大縮小／b = 絵だけ全部見せる／c = いまのまま見せたい場所へ寄せる／d = 文字の箱を絵に重ねない
 * 見くらべるのは /layout/（src/layout/main.tsx）
 */
import { createRoot } from 'react-dom/client';
import { Kamishibai } from '../story/Kamishibai';
import { PROLOGUE } from '../story/index';
import '../ui/styles.css';
import './layout.css';

// 試しの画面では、声・効果音・BGM を鳴らさない（12/23 本人「テスト画面で音声出さないで」。見くらべでは画面がいくつも同時に開くので）。
// 設定（localStorage）はゲームと同じものなので、さわらずに、ここだけ再生を止める
HTMLMediaElement.prototype.play = function () {
  return Promise.resolve();
};

const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'now';
const KEY = q.get('k') ?? 'ep1/cg-carrot';
document.documentElement.dataset.layout = mode;

// A: 3:2 の画面（1350×900）を、ウインドウに入る大きさにする
const W = 1350;
const H = 900;
const fit = () => document.documentElement.style.setProperty('--fit', String(Math.min(innerWidth / W, innerHeight / H)));
fit();
addEventListener('resize', fit);

const page = PROLOGUE.find((p) => p.img === KEY) ?? PROLOGUE[0];
// やにかわ「きらいじゃないよ。食べないだけだね」の行から（名前と文が箱に出ているところ）
const line = Math.max(0, page.lines.findIndex((l) => l.who === 'やにかわ'));

createRoot(document.getElementById('root')!).render(
  <>
    {/* あまったところに出す、ぼかした絵（いま・C では出さない） */}
    <div className="lt-fill" style={{ backgroundImage: `url(../story/${KEY}.jpg)` }} />
    <Kamishibai pages={[page]} onDone={() => {}} enter="cut" exit="cut" savable={false} start={{ page: 0, line }} />
  </>,
);
