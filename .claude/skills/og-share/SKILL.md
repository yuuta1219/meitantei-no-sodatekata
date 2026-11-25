---
name: og-share
description: OGP・ファビコン・SNS のシェア（クリア後のポスト・話ごとの画像）・紹介文を作るとき。
---

# OGP・ファビコン・シェア

1. `scripts/chrome.sh` でヘッドレス Chrome を起動
2. `scripts/og.mts` の `og`（使う絵と文字）を書き換えて、`node --experimental-strip-types scripts/og.mts`
   - `public/ogp.jpg`、`public/share/epN.jpg`、`public/share/epN/index.html` ができる
3. できた画像を目で見る
4. ページの head:
   - og:image / og:url / twitter:image は **絶対 URL**（`CONFIG.siteUrl` から）。相対パスだと SNS で出ない
   - `twitter:card = summary_large_image`
   - ファビコン: `favicon.svg`（タブ用）、`favicon-32.png`、`apple-touch-icon.png`（180px）。SVG を Chrome で描いて切り抜く（sips の切り抜きは位置がずれるので ffmpeg の crop を使う）
5. ゲーム側: 話を**はじめてクリアしたときだけ1回**「ポストしませんか？」のモーダル。あとはマップのクリア済みの話にポストボタン
   - リンク: `https://x.com/intent/post?text=...&url=<siteUrl>/share/epN/&hashtags=<hashtag>`
6. 紹介文を頼まれたら、140字以内の案を3つ＋スレッド案。おすすめを1つ言う
