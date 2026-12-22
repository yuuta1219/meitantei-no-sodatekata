/**
 * 場面がかわるときの演出（12/22 本人「映画みたいに、右から左に黒くなって移動とか、アイリスアウトとか、場面に合わせて。基本はざざざっ！て変わる感じ。
 * YouTube 関係は、画面の中央に、パチンコとかでよくある消える演出（ブラックアウト）」）。
 *
 * - zaza  : ふつうの場所・絵の切りかえ。黒い帯が何本も、右から左へ「ざざざっ」と走って、かわる（基本）
 * - wipe  : 時間がとぶ（「21:56」「朝 7:00」などの時刻の札で始まるページ）。黒が右から左へ1枚で通りすぎる
 * - iris  : 章の始まりと終わり。黒い丸が、まん中へしぼんで（アイリスアウト）、ひらく（アイリスイン）
 * - crt   : 配信（YouTube）に入る・配信から出る（配信が切れる）・昔の動画（ひなのの3年前の動画）に入る・出る。ブラウン管を消すように、上下からつぶれて横線 → 点になって消える。出るときは逆
 * - thread: 妹（ひなの）の回想に入る・出る。画面の外から赤い糸がたくさん飛んできて、まん中に集まり、渦をまいて画面ぜんぶを塗りかためる（前のまま）→
 *           その赤い糸を、糸が何本もシュッと走って切り刻み、かけらが回りながらはじけ飛ぶ（12/22 本人「討論シーンみたいにバッラバラに切り刻まれる感じ」、
 *           12/23「糸がばらばらに切られるって話であって、糸が集まるのは前のでおk」）。絵は src/ui/ThreadWeave.tsx
 * - flash : そのほかの回想（2章 ボタンの、黒田の話の回想）に入る・出る。白く光って、かわる
 * - fade  : 黒いページ（「画面が、まっ黒になった」など）・回想の中の写真どうし。黒く溶けて、かわる
 * - cut   : 演出なし（同じ場面・ゆれる衝撃のページ・配信の中の切りかえ）
 * 画面は src/ui/Transition.tsx。どのページで何になるかは tests/transitions.test.ts
 */
import type { StoryPage } from './script';

export type TransKind = 'zaza' | 'wipe' | 'iris' | 'crt' | 'thread' | 'flash' | 'fade' | 'cut';

/** 隠すまでの時間・あらわすまでの時間（ミリ秒）。隠しきったところで、ページを切りかえる */
export const COVER_MS: Record<TransKind, number> = { zaza: 300, wipe: 360, iris: 560, crt: 460, thread: 1150, flash: 160, fade: 320, cut: 0 };
export const REVEAL_MS: Record<TransKind, number> = { zaza: 340, wipe: 380, iris: 600, crt: 420, thread: 1100, flash: 480, fade: 360, cut: 0 };

/** 昔の動画の絵（回想の色にして、札は「回想」ではなく「動画」。探索1のリビングの機械・エンディングの3年前の映像）。12/22 本人 */
export const VIDEO_IMGS = new Set(['x/cg-clip', 'end/cg-footage']);
export const isVideo = (p: StoryPage): boolean => !!p.img && VIDEO_IMGS.has(p.img);

const live = (p: StoryPage) => p.tone === 'live' || !!p.stream;
const memory = (p: StoryPage) => p.tone === 'memory' && !isVideo(p);
/** 赤い糸にしない回想（2章 ボタンの、黒田の話の回想。離れのスタジオ・黒田が砂を見ている絵／開幕の、企画会議の思い出） */
const otherMemory = (p: StoryPage) => p.bg === 'bg/studio' || p.img === 'c2/cg-kuroda-sand' || p.img === 'op/cg-meeting';
/** ページの頭が時刻の札（【中央】21:56 ／ 朝 7:00 など） */
const timeCard = (p: StoryPage) => {
  const l = p.lines[0];
  return !!l && l.who === undefined && /^(朝|夜|昼)?\s*\d{1,2}:\d{2}$/.test(l.text.trim());
};

/** ページ a から b へ進むときの演出 */
export function transFor(a: StoryPage, b: StoryPage): TransKind {
  if (live(a) !== live(b)) return 'crt';
  if (live(a) && live(b)) return 'cut';
  if (isVideo(a) !== isVideo(b)) return 'crt';
  if (b.title) return 'fade';
  // 黒いページ（回想の途中の「ゴッ」など）は、回想の出入りに数えない
  if (a.tone === 'black' && !a.title) return 'fade';
  if (b.tone === 'black') return 'fade';
  if (memory(a) !== memory(b)) return otherMemory(memory(a) ? a : b) ? 'flash' : 'thread';
  if (b.fx === 'shake') return 'cut';
  const moved = a.bg !== b.bg || a.img !== b.img;
  if (!moved) return 'cut';
  if (timeCard(b)) return 'wipe';
  if (memory(a) && memory(b)) return 'fade';
  return 'zaza';
}
