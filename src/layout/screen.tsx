/**
 * 紙芝居の1ページ（ふつうは、やにかわの夕食 ep1/cg-carrot）を、絵の出し方を変えて出す試し（/layout/screen.html?mode=…&name=…）。
 * 12/23 本人「画像はどの画面サイズでもちゃんと見えるようにしたい」「それぞれテスト画面を、やにかわの画像で作って欲しい」
 * 中身は本物の Kamishibai。出し方は src/layout/layout.css の html[data-layout]・html[data-name] だけで変える:
 *   now = ゲームの紙芝居のいまの形（12/23 に見くらべて決めた E・ぼかし）／old = 前の形（画面いっぱいの cover・1.12倍まで寄る）
 *   float = 12/23 夜の本人の案「モザイク違和感。全画面で、画面幅に合わせる。文字は下から35%のグラデーションに浮かせる。フッターは文字ぎりぎり」
 *   name = float のときの名前の出し方（a〜f。g = Claude の案「赤い糸」）
 *   font=serif = セリフを明朝体に／fit=all = 絵を切らずに全部見せる（左右・上下は黒）
 *   p・l = 1章（ep1 のプロローグ）の何ページ目・何行目（立ち絵のあるページを見るとき。例 p=4&l=2）
 *   （A〜D・E（黒）も試した。決まったので、ページからは外した）
 * 見くらべるのは /layout/（src/layout/main.tsx）
 */
import { createRoot } from 'react-dom/client';
import { Kamishibai } from '../story/Kamishibai';
import { PROLOGUE } from '../story/index';
import '../ui/styles.css';
import '../ui/mobile.css';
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
document.documentElement.dataset.name = q.get('name') ?? 'a';
document.documentElement.dataset.font = q.get('font') ?? '';
document.documentElement.dataset.fit = q.get('fit') ?? '';

const byNo = q.get('p') ? PROLOGUE[Number(q.get('p')) - 1] : undefined;
const page = byNo ?? PROLOGUE.find((p) => p.img === KEY) ?? PROLOGUE[0];
// やにかわ「きらいじゃないよ。食べないだけだね」の行から（名前と文が箱に出ているところ）
const line = q.get('l') ? Number(q.get('l')) : Math.max(0, page.lines.findIndex((l) => l.who === 'やにかわ'));

createRoot(document.getElementById('root')!).render(
  <>
    <Kamishibai pages={[page]} onDone={() => {}} enter="cut" exit="cut" savable={false} start={{ page: 0, line }} />
  </>,
);
