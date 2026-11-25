#!/bin/zsh
# 本番に出す。**本人が「デプロイして」と言ったときだけ使う**（費用がかかる）。
# ビルド → vercel deploy --prod → 本番の HTML が新しいビルドの JS を指すまで待って確かめる。
#   scripts/deploy.sh https://xxx.vercel.app/play/ play
#   （2つ目は dist/assets/<名前>-xxxx.js の <名前>。ページが1つなら index）
url=$1; entry=${2:-index}
npm run build || exit 1
H=$(ls dist/assets | grep "^$entry-.*\.js$" | head -1)
vercel deploy --prod --yes > /dev/null 2>&1 || { echo "deploy に失敗"; exit 1; }
for i in {1..36}; do
  h=$(curl -s $url | grep -o "$entry-[A-Za-z0-9_-]*\.js" | head -1)
  [ "$h" = "$H" ] && { echo "反映した: $H"; exit 0; }
  sleep 5
done
echo "まだ反映されていない（本番: $h / 今回: $H）。vercel ls で状態を見る"; exit 1
