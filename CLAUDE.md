# このリポジトリについて

紙芝居（ストーリー）＋フルボイス＋戦闘のブラウザゲームを、Claude Code で作るためのハーネス。
PROMPT MAGIC（声で唱える魔法バトル）を作ったときのやり方をまとめたもの。ゲームのコードは入っていない。

やることの一覧（告知・β版の感想から直すこと・残りの BGM など）は `TODO.md`。終わったら `[x]` にする。

## 作る流れ
1. **企画・プロット**（game-plan スキル）: 世界・年表・全話のプロット・ボスのギミック
2. **台本**（story-script スキル）: `story/epN.txt`。本人が直す → 反映
3. **絵**（images スキル）: Codex で1枚ずつ並列に描く → 目で確かめる → JPEG に
4. **ボイス**（voice スキル）: VOICEVOX。読みまちがいを毎回確かめる
5. **BGM**（bgm スキル）: Suno で本人が作る → 音量をそろえて入れる
6. **ゲーム**: 戦闘などの中身。テストを書く。開発用フック（`window.__fight` など）を用意
7. **バランス**（balance スキル）: ボットのシミュで「ふつう＝ギリギリ、うまい＝余裕」
8. **画面確認**（check-screen スキル）: スクショで見る
9. **公開**（og-share・deploy スキル）: OGP・ファビコン・シェア → 本人が言ったらデプロイ

最初に `harness.config.mts`（ゲーム名・URL・台本の一覧・声の配役・読みの直し）を書き換える。

## ルール
- 返事は日本語。進み具合の報告も日本語
- **デプロイは本人が「デプロイして」と言ったときだけ**（費用がかかる）。コミットと push は作業ごとにしてよい
- 本人が直した台本の文は、そのまま使う
- 数字や設定を変えたら、全部の話を grep してそろえる。年表（story/TIMELINE.md）も直す
- できた絵・画面は必ず目で見てから「できた」と言う。見ていないものは「まだ見ていない」と言う
- 動画の書き出し・スクショを並列にしない（PC が重くなる）。Codex の絵の生成は並列でよい
- 本人の言い方があいまい（「pl」「いいよ」だけ等）で、取り返しのつかない操作（デプロイ・削除）にかかわるときは確かめる
- 大きい作業の途中で本人から新しい指示が来たら、今の作業と合わせて片づける。方向が変わったら（例: 「ハーネスだけ」）作りかけを捨ててよいか判断して、捨てたことを伝える

## スクリプト（node --experimental-strip-types で動く。npm install 不要）
| スクリプト | すること |
|---|---|
| `scripts/midplot-to-ep1.py` | midplot の本文（プロローグ・1章・2章）を `story/ep1.txt` に書き出す（python3。どのページにどの絵を出すかは、この中の目印で決める） |
| `scripts/voice.mts` | 台本のセリフを VOICEVOX で mp3 に（変わったものだけ）。氷室・ミナト・黒田・雨宮・霧生は ElevenLabs（`harness.config.mts` の ELEVEN）。地の文は声なし。`SKIP_ELEVEN=1` で VOICEVOX のぶんだけ作る |
| `scripts/debate-lines.ts` | 討論の試作（/debate/）で鳴る可能性のあるセリフを全部たどって `story/debate.txt` に書き出す（`npx vite-node scripts/debate-lines.ts`）。このファイルは `harness.config.mts` の `voice.extraScripts`（声だけ作る台本。ゲームの話・紹介画像・シーン一覧には入らない）。書き出したら `scripts/voice.mts` で声を作る |
| `scripts/beta-guide.ts` | β版のテストの人に配る攻略メモ（探索の当たり・討論の正解・エンディングの分かれかた）を、ゲームの決まりから `public/beta/index.html` に書き出す（`npx vite-node scripts/beta-guide.ts`）。本番は https://meitantei-no-sodatekata.vercel.app/beta/ 。LP・ゲームからはリンクしない・noindex。探索や討論を直したら動かしなおす |
| `scripts/check-reading.mts` | セリフの読みがなを確かめる（`--new` で未作成のものを全部） |
| `scripts/scenes.mts` | 紙芝居の一覧ページ `art/scenes.html`（絵のないページは赤） |
| `scripts/og.mts` | OGP・話ごとのクリア画像・シェア用ページ |
| `scripts/codex-images.sh` | Codex で絵を並列に描く（モデルは GPT-6.3-Astra。`CODEX_MODEL=` で変えられる。Codex は `codex update` で最新に） |
| `scripts/parts.sh` | 一枚絵を部品ごとに動かすための部品（`art/parts/<dir>-<name>.<部品>.png`。Codex に `art/parts/PROMPT.md` で分けてもらう）を `public/story/<dir>/<name>.<部品>.webp`（奥は `.bg.jpg`）にして、部品が絵のどこにあるか（回す軸を決める目安）を出す。部品を抜いた絵ぜんたいは `<名前>.base.png`（→ `.base.jpg`）。どの部品をどう動かすか（耳ぴこぴこ・指さす・手がふるえる・フォークで行ったり来たり など）は `src/story/cgParts.ts`、動きは `src/ui/styles.css` の `.ks-a-*`。髪は網の目で曲げて風になびかせる（`src/story/HairWind.tsx`。エンディングMVの髪と同じしくみ。部品に `bend` を書く）。**絵ぜんたいや人をまるごとすべらせる動きは使わない**（12/21 本人「地面を滑ってるみたい」）。部品を分けなくても使える重ねる動き（ろうそく・映像のノイズ・ほこり・雲の影・画面のちらつき・いなずま・海のきらめき・木もれ日・タバコの煙・雨・きらっと光る点）も `cgParts.ts` の `fx`。紙芝居と /cg/ は同じ `src/story/CgPicture.tsx` で出す |
| 開発サーバーの `/cg/`（`src/cg/`） | 一枚絵の一覧。台本で使う一枚絵を出てくる順に、動くまま見られる。押すと大きく、動く・止める・もとの絵（2枚の絵は奥だけ・手前だけも）。本番には出ない |
| `scripts/layers.sh` | 一枚絵のレイヤー（`art/layers/<dir>-<name>-bg.png`＝人物を消した奥、`-fg.png`＝人物などだけの手前）を、`public/story/<dir>/<name>.bg.jpg`・`.fg.webp` にして、`src/story/layers.json` を書きなおす。2枚に分けて使うのは、`layers.sh` の `MODE` に書いた絵だけ（手前の雨が流れる・浮き輪が水にうく）。ほかの絵のレイヤーは、部品を分けるときの材料として `art/layers` に残す。レイヤー分けは Codex に頼む（`art/layers/PROMPT.md`） |
| `scripts/chibi.sh` | 探索の地図に立たせるちびキャラ（`art/chibi/chibi-<id>.png`。頼み方は `art/chibi/PROMPT.md`）を、まわりを切りおとして `public/chibi/<id>.webp` に（絵の下のはし＝足もと） |
| `scripts/to-jpg.sh` | PNG を紙芝居用 JPEG（長辺1440）に |
| 開発サーバーの `/check/`（`src/check/`） | 台本・絵・声の確認ページ（ゲームで流れる形の完全版）。上の帯に、ゲームの流れの順で全部ならぶ（色: 紙芝居・探索・討論）。紙芝居は ep1.txt を絵つきで（2章は、直す案 `story/court-fix.txt` を当てた、ゲームと同じ文）。探索1・2は `story/explore.txt` を絵つきで（場所ごとの見出し、当たりの選択肢に【当たり】）。討論1・2は文字だけ（`src/check/parts.ts`。rounds.ts を動かして流れる順に。正解の道・3回まちがえた道・渡しまちがい・結末）。どれも、行をクリックで声を聞く・続けて再生・しるしをつけてコピー。本番には出ない |
| 開発サーバーの `/live/`（`src/live/`） | 育てるパートの試作（12/7）。配信の画面で、時間がとまらずに進む。遊び方を3つ切りかえられる（`?v=a` 配信の卓／`b` 名なしのコメント／`c` 言いかけて、やめる）。本番には出ない。いまのリビングの画面（Hub）とは別 |
| 開発サーバーの `/debate/`（`src/debate/`） | 討論パートの試作（12/21）。討論は2つ＋練習: `?d=0` で練習の討論「やにかわの推理」（`debate0.ts`。12/22 本人が文を直して「本編に入れて」。ゲームの1章は、ページ44〜60 を紙芝居ではなく、この討論で遊ぶ＝1章（ページ1〜43）→ 練習の討論 → 1章（ページ61〜）。App.tsx の `chapter1` → `d0` → `chapter1b`、ページの分け目は `src/story/index.ts` の `CHAPTER1_BEFORE`・`CHAPTER1_AFTER`。プレイヤーは本編と同じ氷室。論点1・2は氷室の論点と同じ形（正しい言葉 → やにかわ「氷室さん、録画あるかな？」→ 手持ちの記録 4つ（`data.ts` の Y1〜Y4。テラスで一服するやにかわの記録はネタ）から見せる。論点ごとの渡すときのひとこと・見せる絵・まちがえたときの返事は Round の `giveLine`・`given`・`wrong`）、論点3は押すだけでやにかわが気づく。カットインはやにかわの決め台詞（論点ごと。本人が決めた名探偵のもじり）。氷室の心の声は、様子見 → この人なら正しく解いてくれるかも → 消去法で黒田を犯人にして絶望。BGM は yanikawa-theory のまま。ゲームオーバーなし（まちがいの上限・時間切れなし。まちがえてよい回数も出さない。1周したら、やにかわの窓「わからないな……もう一度、話させよう」）。円卓に黒田も立つ（`Stage3D` の cast）。コメントは `chat.ts` の `PRACTICE_POOL`（「これドッキリ？」「ミナト死んだって聞いて来た」など。はじめは「やにかわってなんだよ」のようなアンチっぽい人が多く、ファンは「かわいい」が少し。当てるたびにファンがふえる＝練習の討論では evidence のグループを「やにかわをうたがう人」に使う。当てた瞬間は、太字のほめコメント20個と赤スパ5個＝`PRACTICE_PRAISE`）。画面の文でヒント（やにかわの手がかり）は出さない（12/22 本人）。立ち絵の差分は黒田も `faces.ts` の表にある。カットインの絵は `yanikawa-cutin.webp`。記録の絵（2階の廊下・4台目のスマホ）は、出たらタイトルの「記録」の CG に入る（`gallery.ts`）。文の見くらべは `story/yanikawa-practice/`（`scripts/yanikawa-compare.ts`）。/check/ では 1章のすぐあとの帯）、`?d=1` で討論1「地下の密室」（`debate1.ts`。22:45〜23:15、論点2つ）、なしで討論2「やにかわの説を崩す」（0:00〜2:00、論点5つ）。画面は `Debate.tsx`（ゲームの /play/ からも呼べる。`main.tsx` は開発用の入口）。決まりは `rounds.ts` の `DEBATES`。真の探偵＝討論1・2で自分の論点を全部自分で気づけた探偵（`?out=kiryu` で、討論1で言われた・探索で渡せていない扱い）。PC だけ。配信の画面を全画面で（外枠はシナリオ編と同じ）。右のコメントは `chat.ts`（元の文は約450個。1回流した文は、その討論のあいだ二度と流さない。ときどきスパチャ。いつも出す）。流れるセリフは、出るときだけふわっと出て動かない・ひとつ前だけうすく残す。流れるセリフは右のコメント欄にかからないところだけに出す（`.dg-flow`・`.dg-pin` は右を320px あける。12/22）。折り返しは文節ごと（`word-break: auto-phrase`）。左上の枠は LIVE・時刻・論点の番号とまちがえてよい回数だけ（「〜の配信まで」・残り時間・論点の見出しは出さない。見出しは正解の言葉と同じ文で答えになるため。12/21 本人）。three.js で夜のリビングの広い円卓を4人が立ってかこみ、話す人へカメラが回りこむ（`Stage3D.tsx`。床・円卓の素材は Codex で描いた `public/debate/*.jpg`、もとは `art/debate-tex/`）。討論2は、やにかわの黒田犯人説を5つの論点で崩す。セリフは全部、画面に流れる文字（横・縦・ななめ・ズーム）。赤い言葉を押す。論点1だけ氷室がヒント→探偵が詰まる→氷室の手持ちを渡す。論点2〜5は、討論の前のゲーム（まだ無い）で探偵に渡せていた前提で、押すだけで探偵がカットインで気づく（`?lack=E3` で「渡せていない」＝何も起きない）。正解の言葉を押すと、そのセリフがその場に止まって残り、赤い糸が飛んできて赤い言葉に巻きつく（カメラはふだんどおり動く）。ほどけるとセリフが1文字ずつ砕け散り、0.2秒ほどあとにカットイン（`RedThreads.tsx`。糸の描き方はエンディングMVの説明書 `kyozai-video/lessons/meitantei-ed/RED-THREAD.md` のまま）。立ち絵は表情・しぐさの差分つき（`public/sprite/<id>-<face>.webp`、もとは `art/debate-sprite/`。どのセリフでどの差分かは `faces.ts` の表。カットインが出ると、やにかわは動揺・ほかの探偵はおどろく）。カットインはその人の一番かっこいいポーズ（`<id>-cutin.webp`）と決め台詞（`faces.ts` の `KIME`）。名前は出さない。カットインは、決め台詞の声が終わるまで出したまま、終わってから出ていく（12/22 本人。`.dg-cutin.out`）。1周しても解けなければ、氷室のチャットの窓を押してもう一度。まちがいは1つの論点につき3回まで。決まりと会話は `rounds.ts`（テストは `tests/debate.test.ts`）、推理の文とカードは `data.ts`。開発用フック `window.__debate`。本番には出ない |
| `scripts/chrome.sh` / `scripts/shot.mjs` | ヘッドレス Chrome とスクショ |
| `scripts/deploy.sh` | ビルド → Vercel 本番 → 反映を待って確認（本人の指示があるときだけ）。`zsh scripts/deploy.sh https://meitantei-no-sodatekata.vercel.app/play/ play`。Vercel のプロジェクトは `meitantei-no-sodatekata`（CLI だけ。GitHub 連携は切ってある＝push してもデプロイされない）。上げないものは `.vercelignore`（art・.env など）、ビルドの設定は `vercel.json` |

## ゲーム側で用意すると楽なもの（前回うまくいった形）
- 台本は**テキストファイル**にして、ゲームはそれを読む（`scripts/lib/story.mts` の parseScript をそのまま使える）
- 紙芝居の立ち絵の差分: セリフごとの表 `src/story/storyFaces.ts`（だれの・どのセリフで・どの差分か）。ページの中で、その人がいちばん最近言ったセリフの差分を出す（`src/story/script.ts` の `stageAt`）。絵は `public/sprite/<id>-<face>.webp`、絵がある差分の一覧は `src/debate/faces.ts` の `SPRITE_FACES`
- 声は `voiceKey(話す人, セリフ)` の名前で `public/voice/` から鳴らす。`src/story/voices.json` にある key だけ鳴らす
- BGM は `public/bgm/<名前>.mp3`（12/21 本人が Suno で作った19曲。真エンドで氷室が笑いだすところ（52〜61ページ）は himuro-laugh＝本人の「The Laughing Waltz」。loudnorm I=-18・160k）。鳴らすのは `src/story/bgm.ts` の `playBgm`（同じ曲なら続ける・ちがう曲なら0.8秒で重ねて切りかえる・音量は `BGM_VOLUME` 0.2・紙芝居のスピーカーで止まる。12/22「たまに切りかわらない」で、再生を止められても・読みこみに失敗しても、1秒ごとの見張り役と、どこかを押したときに、いまの曲にもどすようにした。曲の入れ物（Audio）は使いまわす。テストは `tests/bgm-player.test.ts`）。紙芝居のどのページから何を流すかは `src/story/bgmCues.ts`（場面ごとに最初の曲と、背景・一枚絵・色・文で切りかえる合図。App.tsx が `<Kamishibai bgm="…">` で場面の名前をわたす）。タイトル・探索の地図・討論（debate-1／debate-2。始めたときから）・「だれに、まかせる？」（choice）はそれぞれの画面で、ED の動画では止める、タイトル回収は前の曲のまま。まだ無い曲（titledrop・live-stream・bad-end・ship-end・mansion-day＝プロローグの館の中の昼）は `FALLBACK` の曲で代わりに鳴る。島の曲（island-day）は桟橋だけ（本人）。answer と true-confession は同じ曲（本人）。曲が来たら `HAVE` に足す。合図が全部見つかるか・ファイルがそろっているかは `tests/bgm.test.ts`
- 場面がかわるときの演出（12/22 本人）: 紙芝居のページの切りかえは `src/story/transitions.ts` の `transFor` が決める（ふつうは黒い帯が右から左へ「ざざざっ」、時刻の札で時間がとぶと黒が1枚通りすぎる、配信と、ひなのの昔の動画に入る・出るはブラウン管を消す演出、妹の回想に入る・出るは赤い糸が集まってほどける（殺した夜の回想も同じだったが、12/22 に開幕へ移して1章の回想は消した）、黒田の話の回想は白く光る、黒いページは黒く溶ける、配信の中・ゆれる衝撃のページは演出なし）。章の始まり・終わりはアイリス（`<Kamishibai enter / exit>`。探索の場所ごとの紙芝居は「ざざざっ」）。討論は入るとき・出るときにブラウン管。絵は `src/ui/Transition.tsx`（赤い糸は討論の `RedThreads` を画面のまん中に向けて使う）、動きは styles.css の `.tx-*`（`.tr` は枠の右上の角 `gf-corner tr` とかぶるので使わない）。どこで何になるかは `tests/transitions.test.ts`。昔の動画（`x/cg-clip`・`end/cg-footage`）は回想の色で、札は「▶ 動画」
- メニュー（12/22。β版の感想から）: 紙芝居は台座の下の段がフッター（ログ・オート・スキップ・セーブ・ロード・メモ・音・設定。`Kamishibai.tsx`）、紙芝居の無い画面は右下のボタン（`SystemBar`）。パネルは全部 `src/ui/SystemHost.tsx`。設定（全体・BGM・声・効果音の音量、音を止める、文字の速さ、オートの間）は `src/ui/settings.ts`（localStorage `smaho.settings`。BGM・効果音・声・ED の動画の音量は、ここをかける）。ログは章ごとに `src/story/history.ts`（`smaho.log`。紙芝居に `chapter="1章"` をわたす。「はじめから」「探索1から」で消す）。セーブは10個 `src/game/saves.ts`（`smaho.saves`。紙芝居はそのページから、探索は地図の状態ごと、討論は討論の頭から。いまの画面が `useSaveWhere` で「どこから」を登録する）。メモは人物（プロローグで出た情報だけ）と、探索で手に入れた手がかり
- 効果音は `public/sfx/`（12/21 に効果音ラボの音へ差しかえ。どの音をどこから取って、どう切ったかは `templates/sfx-sources.md`。ゲームに入れるのは OK・クレジット任意・再配布と AI の学習は禁止）。台本の【効果音】の言葉→音は `src/story/script.ts` の `sfxFor`、鳴らすのは同じファイルの `playSfx`、音量は `SFX_VOLUME` ひとつ。討論（糸・ほどける・カットイン・説がくずれる・まちがい）、探索の○×のはんこ、タイトル回収でも鳴る。全部の【効果音】に音があるかは `tests/sfx.test.ts`
- 画面: ワールドマップ（話を選ぶ）→ すごろくマップ（チャプターを選ぶ）→ 紙芝居 → 戦闘 → 紙芝居。最後の話の最後のマスはエンドロール
- 進み具合は localStorage。Safari は7日開かないと消えることがある（引き継ぎコードを用意するとよい）
- LP（紹介ページ）を `/`、ゲームを `/play/` に分ける
  - このゲームの LP は `index.html`（静的な HTML。あらすじ・遊び方の3つ（画面写真は `public/lp/`）・登場人物・遊ぶまえに・クレジット）。OGP は `public/ogp.jpg`（`scripts/og.mts`）、ファビコンは `public/favicon.svg` ほか。ネタバレの絵は使わない
  - ゲームのタイトル（`src/ui/TitleScreen.tsx`。12/22 本人「ゲームの UI っぽく」）: うしろはテラスの一枚絵（氷室とやにかわ）、右上に題字、左下にメニュー。はじめて開いたときは「クリックして はじめる」（ここで押してもらって BGM を鳴らす）。メニューは「つづきから」（章の頭 `CHECKPOINT` に来るたびに localStorage の `smaho.resume` に残す。エンディングで消す）、「はじめから」、「ロード」（セーブ10個）、1回クリアしたら「探索1から」、「記録」（`src/ui/Records.tsx`。エンディング6つ＝見たものは説明と「もう一度見る」でそのエンディングから。見つけた CG＝出てくる順に一覧、押すと大きく・動くまま・そのときの文つき。CG の一覧と見つけたもの（localStorage `smaho.cg`。紙芝居が一枚絵のページを出すと残す。前に遊んだ人は、見たエンディングから通った章の CG を1回だけうめる）は `src/story/gallery.ts`）、「設定」、紹介ページ。↑↓ と Enter でも選べる。スマホでは PC をすすめる文を出す
  - /cast/（声の候補を聞きくらべる作業用ページ）は本番に出さない（vite.config.ts の入力に入れていない）
  - 真エンドの ED の動画: 真エンドの紙芝居の32ページ目（船の一枚絵）のあと、33ページ目「TRUE END」の前に流す（`src/ui/EdMovie.tsx`・`TRUE_ED_AT`）。開発サーバーの `/play/?go=ed` で、ED の3ページ前（朝 7:00）から見られる。`/play/?go=true` なら真エンドの頭から（本番では、どちらも効かない）。動画は `public/ed/meitantei-ed.mp4`（もとは kyozai-video の meitantei-ed.mp4 を 720p にしたもの）
- **法廷パロの流れ（12/21〜。いまのゲームの流れ）**: 2章 カフェ → 探索1 → 討論1「地下の密室」→ 2章 ボタン → 選択 → 確定 → ケーキの箱 → 探索2 → 討論2 → エンディング（`src/ui/App.tsx`）
  - **画面に出る章の名前**（12/22 本人「開幕をプロローグにして、プロローグを1章みたいにずらして」）: 開幕＝プロローグ、ep1.txt のプロローグ＝1章、ep1.txt の1章＝2章、ep1.txt の2章（カフェ・ボタン・確定…）＝3章。変えたのは画面に出る名前だけ（章の札【中央】、紙芝居の chapter＝ログ、「つづきから」の CHECKPOINT、記録の CG の場所、β版の攻略メモ）。**ep1.txt の見出し（`## チャプター1「1章」` など）と、このファイルや台本のメモの「1章 ページ64」などは、ep1.txt の見出しのまま**（プログラムが見出しの名前でさがしているため）
  - 開幕（ゲームのいちばん最初。`story/opening.txt`。12/22 本人「殺すパートを、プロローグの開幕すぐに」）: 20時30分、氷室がリビングを出る → 歩きながら企画会議を思い出す → 離れでミナトと話す → 殴る（「ゴッ」の黒いページは `演出:blood`＝血しぶきがパッとついて、筋が下へたれていく（12/22 本人「図形の血は安っぽい」で、絵を動かす形に）。`src/story/BloodSplash.tsx`。Codex で描いた血しぶきの絵 `public/story/fx/blood.jpg` を、筋ごとの帯に分けて（`scripts/blood-strips.py`）、帯ごとにちがう速さで上から下へ見せる）→（盾を取ったところで「殴る／なにもしない」。なにもしないは真エンドを見た人だけ。下の「なにもしないEND」）→ 合鍵で閉めて、砂をならしてもどる → 計画（「わたしは、そのために、この島に来た」）→ タイトル回収。App.tsx の `opening` → タイトル回収 → プロローグ。声だけ作る台本（`voice.extraScripts`）に入れてある
  - **なにもしないEND**（12/22 本人「しょうもない END」。`story/nothing.txt`）: 真エンドを見た人だけ、プロローグの選択肢に「なにもしない」が出る（`Kamishibai` の showChoice。真エンドのあと、タイトルで1回だけ「特殊エンディングが、解放されました」＝`SecretNotice`、localStorage `smaho.secretNotice`）。選ぶと確認が4回（`src/ui/NothingConfirm.tsx`。ボタンは「殴る」「なにもしない」。殴るを押したら、そのまま殴る場面へ＝`pickRef`）。4回とも「なにもしない」で、ドッキリが大成功した世界へ（ミナトが配信で、ドッキリの仕こみを話し、引退の前に3年前のことを「ぼくが勝手に、そう見えるように切った。悪いのは、ぜんぶ、ぼく」と罪をかぶって話して「と、いうわけで、ぼくは引退します！」。配信が終わると、氷室が泣きながらミナトに言い、殺すつもりだったことも言う。月城たちが氷室の味方をして、ミナトは悪役のまま出ていく。朝、みんなスマホを見てしまったので、1億円はなぜか氷室に。**ひなのが自分で頼んだことは、真エンドの資料でだけわかるので、ここでは出さない**＝12/22 本人）。入ったとき、エンディングと CG を全部開放する。記録のエンディングは7つ。なぐさめの場面（すわりこむ〜月城の肩で泣く）の絵は `nt/cg-comfort`（Codex。もとは art/nothing/）
  - タイトル回収（開幕のあと。12/22 に1章のあとから移した。`src/ui/TitleDrop.tsx`）: 星の夜空に、題字の1文字ずつがいろんな方向から降ってきて、星座のように線でつながる（12/21 本人）。音は `title`（12/22 本人「きれいな音、星座っぽい」で、効果音ラボのきらきら輝く5（透明感ある輝き）。`templates/sfx-sources.md`）
  - 地の文は、全部、氷室の一人称（わたし。人の名前は「ミナトさん」「雨宮くん」のように、さん・くんをつける）。12/22 にプロローグと1章も一人称にした（ep1.txt を直接直した。midplot の本文はまだ三人称なので、`midplot-to-ep1.py` で書き出しなおすと元にもどる）。氷室がいない場面（2章 ボタン ページ27〜32 の、黒田の話の回想）だけ三人称
  - 探索: 地図で場所を選ぶ → 探偵がついてくる → 紙芝居 → 氷室が言うヒントの3択（紙芝居の選択肢と同じ）→ 当たりなら、その探偵が手がかりを持つ。文は `story/explore.txt`（チャプター名「探索1 <場所>」「… 気づいた／だめ1／だめ2」）、決まりは `src/game/explore.ts`（場所・ついてくる人・当たり・動ける回数。テストは `tests/explore.test.ts`）、画面は `src/ui/Explore.tsx`（地図 `public/map/` はゲームの色＝暗い紫の紙と金の線に Codex で描きなおしたもの。もとは `art/map2/`。背景はリビングの絵をうっすら。大きな地図の上に、ついてくる人のちびキャラ（デフォルメ。Codex で描いた `art/chibi/` → `scripts/chibi.sh` で `public/chibi/<id>.webp`）をコマのように立たせる＝`Spot.at`。結果は○×のはんこ）。開発用 `__dev.go('x1')`、`window.__explore.all()`、`__explore.visit('x2-cam', false)`（当たり／はずれにする）
  - 紙芝居の直す案: `story/court-fix.txt`（チャプター名「<ep1 の章>｜<そのページにある文>」）。ゲームは ep1.txt を読むときに、そのページの行を差しかえる（`src/story/index.ts` の `COURT_MIDPOINT`・`COURT_AFTER_MID`）。ep1.txt と midplot の本文は、本人がチェックしてから直す
  - エンディング: 真の探偵（討論1・2で自分の論点を全部自分で気づき、探索でエンディングの手がかり（雨宮は靴、月城は動機の3つ）も持っている探偵）が3人 → 真エンド、1〜2人 →「真実を、まかせる」、0人・時間切れ → 船
- 前の流れ: リビングの画面（育てるパートの前半戦。いまは流れから外してある。`__dev.go('hub')`）: `src/ui/Hub.tsx`、中身（人を押す場所・雑談・手がかり6つ・渡したあとの会話・地図）は `src/game/hub.ts`、決まり（当たり・外れ・ターン。midplot のビート8）は `src/game/raise.ts`（テストは `tests/raise.test.ts`）。開発サーバーで `__dev.go('hub')`。会話の立ち絵は2人まで（`src/story/script.ts` の `stageAt`）。台本のページ見出しに `立ち絵:氷室=himuro-laugh` と書くと、そのページだけ、その人の立ち絵を別の絵（`public/sprite/<名前>.webp`。表情ちがい）にできる（書き出しは `scripts/midplot-to-ep1.py` の `E_SPRITES`）

## midplot（プロット・本文・伏線の管理）

この小説のプロット・本文・伏線・人物は Web アプリ midplot にある（https://midplot-iota.vercel.app）。
MCP サーバー `midplot` のツールで読み書きする。直した内容は Web の画面にすぐ出る。

- このプロジェクトのプロット: 「名探偵の育てかた」 plot_id=e341bf8d-818d-4407-b7de-ed964032d7ea
- 作業の始めに read_plot で全体（15ビート・章・伏線・人物）を見てから動く

### 構成
- 15ビート（Save the Cat）: update_beat。ビートに出る人物は set_beat_characters
- 本文: 幕（第一幕〜第三幕＋メモ）→ 章 → 話。list_chapters で目次 → read_episode で読む
- 場面カード: add_scene / update_scene / move_scene。作中の日時（day/time）を入れると list_scenes order="time" で時系列になる
- 伏線: add_foreshadow で登録（張る場所・回収する場所を、ビート・カード・章で指定）。回収したら update_foreshadow で status="resolved"
- 人物: add_character / update_character。相関図は create_map / set_relation

### 本文のルール
- 本文は、私がはっきり頼んだときだけ直す。感想や短いひとことを「書きかえて」の意味に取らない
- 直す前に read_episode で今の本文を読んで、控えをとっておく
- 一部を直すときは edit_episode（old_text → new_text）、書き足すときは append_episode。話をまるごと置きかえない
- 書いたら、張った伏線・回収した伏線を list_foreshadows で確かめて、必要なら登録・更新する

### 消すとき
- delete_* は元に戻せない。消す前に何が消えるかを私に伝えて、確かめてから消す
- プロットを消すのは、私が言ったときだけ（confirm_title にプロットの名前が要る）
