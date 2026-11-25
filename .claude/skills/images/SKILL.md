---
name: images
description: 紙芝居の絵・キャラの立ち絵・背景を Codex で描くとき。足りない絵を足す、絵を描き直す、場面に合う絵に差し替えるとき。
---

# 絵（Codex で描く）

## 手順
1. 絵のフォルダ（例: `art/ep5b/`）を作り、`templates/images/PROMPT.template.md` から `PROMPT.md` を書く
   - 主人公は**固定プロンプトを一字も変えずに**毎回入れる（見た目がぶれないように）
   - 参考画像を置く: `ref-hero.png`（主人公）、`ref-world.png`（画風）、`ref-buddy.png`（相棒）、場所ごとの `ref-<場所>.png`（同じ場所を描くときは前の絵を渡す）
   - **設定とずれやすい点を書く**（例: この話ではタバコを吸わない、相棒は抱えている）
2. 同時に描く: `scripts/codex-images.sh art/ep5b 1:22-guard-meet:ref-guard.png 2:23-carry:ref-guard.png ...`
   - 本人が上限を上げていれば5〜6枚同時でよい。上限エラー（usage limit）が出たら止めて本人に言う
3. **できた絵は全部、目で見る**（Read で開く）。キャラの見た目、場所、設定とのずれ、文字が入っていないか
   - ずれていたら、そのファイルを `old-` に改名して、PROMPT.md に注意を足して描き直す
4. `scripts/to-jpg.sh art/ep5b public/story/ep5 22-guard-meet ...` で紙芝居用の JPEG にする
5. 台本の `絵:` を差し替え、`scripts/scenes.mts` で一覧を更新して本人に見せる

## 守ること
- 絵の中に文字・ロゴ・吹き出しを入れない
- 動画の書き出しやスクショを並列にすると PC が重くなる。絵の生成（Codex）は並列でよい
- 終わったら残っている codex のプロセスがないか確かめる（`pgrep -fl "codex exec"`）
- art/ は .gitignore。元の PNG はリポジトリに入らない（公開するのは public/ の JPEG）
