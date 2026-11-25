# BGM（Suno）の頼み方

## 話ごとに用意する曲（名前は public/bgm/<名前>.mp3）
| 名前 | 使う場所 | 長さ |
|---|---|---|
| epN-main | その話のマップ（メインテーマ） | 2〜3分・ループしやすく |
| epN-tension | 紙芝居の緊張する場面 | 1〜2分 |
| epN-ending | 話の終わりの紙芝居 | 1〜2分 |
| epN-battle-1 / epN-battle-2 | 戦闘の前半（歌なし）/ 敵HP50%以下（歌あり・アップテンポ） | 2分 |
| epN-boss | ボス戦 | 2分 |
| credits | エンドロール（歌詞あり。歌詞を画面に出すなら秒も控える） | 1〜3分 |

無い曲は、前の話の同じ役の曲で代わりに流す（ゲーム側の FALLBACK）。

## プロンプトの書き方
- スタイルは英語で、楽器・テンポ・空気を並べる。例:
  - マップ: `melancholic ambient, soft piano, airy synth pads, distant choir, slow tempo, post-apocalyptic serenity, instrumental`
  - 戦闘前半: `cinematic orchestral battle, driving strings, taiko drums, dark synth, 140bpm, instrumental, no vocals`
  - 戦闘後半: 前半と同じ楽器・同じキーで「歌あり・テンポ上げ」にする（前半から自然につながる）
  - 神秘的な街: `mystical ambient, music box, glass harmonica, whispering choir, slow, instrumental`
- 声（コーラス）は「控えめ」「多め」「低め」など、ほしい量を書く
- 似せたい有名作品の名前は書かない（「〜風」は雰囲気の言葉に言い換える）

## 入れるとき
1. もらった mp3 を `ffmpeg -i in.mp3 -af loudnorm=I=-18:TP=-1.5:LRA=11 -b:a 160k public/bgm/<名前>.mp3` で音量をそろえる
2. 再生の音量はゲーム側で **0.2**（声と効果音にかぶらないように控えめ）。曲ごとに音量を上げない
3. 戦闘の前半→後半は、前半の再生位置から後半を始めると自然につながる
4. 場面が変わるときは、前の曲を必ず止める（曲が重なるバグが出やすい）
