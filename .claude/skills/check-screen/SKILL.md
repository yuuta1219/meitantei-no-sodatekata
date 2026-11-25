---
name: check-screen
description: 作った画面を実際に開いてスクショで確かめるとき（見た目の確認・レイアウト崩れ・横スクロール・演出）。
---

# 画面を確かめる

1. 開発サーバーを裏で起動（`npm run dev`、run_in_background）
2. `scripts/chrome.sh` でヘッドレス Chrome（ポート 9333）
3. `node scripts/shot.mjs <URL> <保存先.png> 1440 900 [待つms] [JS]` → 保存先を Read で見る
   - スマホ幅も見る（390×844）。「横幅」がページの幅より大きければ横スクロールが出ている
   - 戦闘や特定の場面へ直接飛べる開発用フックを、ゲーム側に用意しておくと楽（例: `window.__fight(話, チャプター)`、`window.__endroll()`、`window.__share(i)`。`import.meta.env.DEV` のときだけ）
   - JS は待ち時間のあとに1回だけ実行される。`setTimeout` を入れると、撮る前に実行されないことがある
4. 時間で進む処理（戦闘の攻撃・演出）はスクショで撮りにくい。**テストで状態を確かめる**方が確実。撮れなかったときは「画面ではまだ見ていない」と本人に言う
5. 確認用の画像は scratchpad に置く。必要なら sips で縮小・切り抜き
