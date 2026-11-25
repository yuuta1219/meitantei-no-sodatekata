---
name: voice
description: 台本のセリフに VOICEVOX で声をつける・配役を変える・読みまちがいを直すとき。
---

# ボイス（VOICEVOX）

## 準備
- エンジン: `harness.config.mts` の `voice.engineDir`。裏で起動する:
  `cd <engineDir> && ./run --host 127.0.0.1 --port 50021`（run_in_background で）
- 起動確認: `curl -s http://127.0.0.1:50021/version`
- 声の一覧: `curl -s http://127.0.0.1:50021/speakers`（キャラ名とスタイルの id）

## 作る
- `node --experimental-strip-types scripts/voice.mts`
  - ファイル名は「話す人＋セリフ」のハッシュ。**変わったセリフだけ**作り直し、消えたセリフの音声は消す
  - 配役（VOICE_CAST）や読み（READINGS）を変えると、そのセリフは作り直される

## 読みまちがいを直す（毎回やる）
1. `node --experimental-strip-types scripts/check-reading.mts --new` で、新しいセリフのカタカナの読みを見る
2. まちがいを見つけたら `harness.config.mts` の READINGS に1行足す（なぜ足したかもコメントで）
3. よくあるまちがい: 唱え→うたえ、十分→じゅうぶん、一行→いっこう、右腕→うわん、神じゃ→じんじゃ、〜者→しゃ、体の→たいの、英字（AI・TODO・M&A）、カタカナ送りがなのロボ語（robotKana で直る）
4. 本人が「この人の声、変えて」と言ったら、候補を2〜3人あげて選んでもらう

## 守ること
- クレジットに「VOICEVOX:キャラ名」を必ず出す（エンドロール・紙芝居の端）
- ページを送った瞬間に声が鳴ると早すぎる。0.2秒くらい待ってから鳴らす
