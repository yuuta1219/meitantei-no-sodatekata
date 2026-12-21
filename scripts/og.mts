/**
 * OGP 画像・話ごとのクリア画像・シェア用ページを作る（先に scripts/chrome.sh）。
 *   node --experimental-strip-types scripts/og.mts
 * 作るもの:
 *   public/ogp.jpg                 … トップの OGP（og.cover の絵に、タイトルを重ねる）
 *   public/share/epN.jpg           … 第N話クリアの画像（og.episodes[N-1] の絵）
 *   public/share/epN/index.html    … シェア用ページ。SNS はここの OGP を読み、人が開くとトップへ飛ぶ
 * HTML の head には CONFIG.siteUrl を使った**絶対 URL**で og:image を書くこと（相対だと SNS で出ない）。
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from '../harness.config.mts';
import { parseScript } from './lib/story.mts';

const ROOT = new URL('..', import.meta.url).pathname;
const tmp = join(process.env.TMPDIR ?? '/tmp', 'harness-og');
mkdirSync(tmp, { recursive: true });

/** ここを書き換える: 使う絵（public/story/ の下、拡張子なし）と文字 */
const og = {
  // 12/21: 嵐のテラスの氷室とやにかわ（いまの見た目の2人。ネタバレの絵は使わない）
  cover: 'ep1/cg-terrace-two',
  kick: '犯人が、探偵を育てる。',
  sub: '自称名探偵の迷推理を、崩させろ。',
  tag: 'ブラウザで遊べるミステリーADV・フルボイス',
  episodes: [] as string[],
  /** 話ごとのクリア画像とシェア用ページを作るか（このゲームは1本の話なので、作らない） */
  share: false,
};

const img = (p: string) => `file://${join(ROOT, CONFIG.storyImageDir, p)}.jpg`;
function render(template: string, params: Record<string, string>, outJpg: string) {
  const url = `file://${join(ROOT, 'templates/og', template)}?${new URLSearchParams(params)}`;
  const png = join(tmp, 'shot.png');
  execFileSync('node', [join(ROOT, 'scripts/shot.mjs'), url, png, '1200', '630', '2500'], { stdio: 'ignore' });
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '86', png, '--out', outJpg], { stdio: 'ignore' });
  console.log('作った:', outJpg);
}

render('ogp.html', { bg: img(og.cover), kick: og.kick, title: '名探偵の 育てかた', sub: og.sub, tag: og.tag }, join(ROOT, 'public/ogp.jpg'));

if (og.share) mkdirSync(join(ROOT, 'public/share'), { recursive: true });
if (og.share) CONFIG.scripts.forEach((f, i) => {
  const n = i + 1;
  const sc = parseScript(readFileSync(join(ROOT, f), 'utf8'));
  const last = n === CONFIG.scripts.length;
  const badge = last ? '全話クリア！' : `第${n}話 クリア！`;
  render('share.html', { bg: img(og.episodes[i] ?? og.cover), badge, ep: `${sc.title}「${sc.subtitle}」`, logo: CONFIG.title }, join(ROOT, `public/share/ep${n}.jpg`));
  const title = `${CONFIG.title} ${sc.title}「${sc.subtitle}」クリア！`;
  mkdirSync(join(ROOT, `public/share/ep${n}`), { recursive: true });
  writeFileSync(join(ROOT, `public/share/ep${n}/index.html`), `<!doctype html>
<html lang="ja"><head><meta charset="UTF-8" />
<title>${title}</title>
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${CONFIG.title}" />
<meta property="og:title" content="${title}" />
<meta property="og:url" content="${CONFIG.siteUrl}/share/ep${n}/" />
<meta property="og:image" content="${CONFIG.siteUrl}/share/ep${n}.jpg" />
<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${CONFIG.siteUrl}/share/ep${n}.jpg" />
<meta http-equiv="refresh" content="0; url=/" />
</head><body><p><a href="/">${CONFIG.title} へ</a></p></body></html>
`);
});

/** シェアの投稿リンク（ゲーム側にも同じものを置く）: https://x.com/intent/post?text=..&url=<siteUrl>/share/epN/&hashtags=<hashtag> */
console.log(`ポストのリンクの例: https://x.com/intent/post?${new URLSearchParams({ text: `${CONFIG.title} 第1話をクリアした！`, url: `${CONFIG.siteUrl}/share/ep1/`, hashtags: CONFIG.hashtag })}`);
