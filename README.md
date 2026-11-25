# game-harness-template

紙芝居＋フルボイス＋戦闘のブラウザゲームを、Claude Code で作るためのハーネス（ゲームのコードは入っていない）。

## 新しいゲームを始める
1. テンプレートから新しいリポジトリを作って、workspace にクローンする（`<名前>` はゲームの名前）
   ```
   cd /Users/sakiyamayuuta/workspace
   gh repo create <名前> --template yuuta1219/game-harness-template --private --clone
   ```
   - `git clone` ではなく `--template` で作る（このテンプレートの履歴とつながらない、新しいリポジトリになる）
2. そのフォルダで Claude Code を開き直す（CLAUDE.md とスキルが読みこまれた状態で始まる）
   ```
   cd <名前> && claude
   ```
3. 「〇〇みたいなゲームを作りたい。企画から壁打ちしたい」と話しかける → game-plan スキルの流れで進む
4. 企画が決まったら `harness.config.mts`（ゲーム名・URL・台本・声の配役）を書き換える

### メモ
- 壁打ち（企画の相談）も、新しいリポジトリの中でやる。決めたことは `story/PLOT.md`・`story/TIMELINE.md` に残る
- 好きな作品の「型」（遊び方・ジャンル）は借りてよいが、キャラ・名前・決めゼリフ・見た目は使わず、オリジナルにする
- ハーネス自体を直したくなったら（スキルの手順を足すなど）、このリポジトリを直して push する。作りかけのゲームには手で反映する

## 中身
- `CLAUDE.md` … 作る流れとルール
- `.claude/skills/` … 企画・台本・絵・ボイス・BGM・バランス・画面確認・OGP/シェア・デプロイの手順
- `scripts/` … ボイス作成、読みの確認、シーン一覧、OGP、Codex で絵、スクショ、デプロイ
- `templates/` … 台本・絵の指示書・OGP の型、BGM の頼み方
- `story/ep1.txt` … 台本の書き方の見本

## いるもの
- Node.js 22 以上（`--experimental-strip-types`）、ffmpeg、Google Chrome
- VOICEVOX エンジン、Codex CLI、Vercel CLI、gh
