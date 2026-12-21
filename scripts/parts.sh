#!/bin/zsh
# 部品ごとに動かす一枚絵の部品（Codex が分けた PNG）を、紙芝居用にする。
#   zsh scripts/parts.sh
#   art/parts/<dir>-<name>.<部品>.png → public/story/<dir>/<name>.<部品>.webp（奥 bg と、部品を抜いた絵ぜんたい base は .jpg。長辺1440）
#   使わなくなった部品は art/parts/old/ へ（ここは見ない）
#   部品が透明でなく、マゼンタ（#ff00ff）の地なら、マゼンタをぬいて透明にする
# どの部品をどう動かすかは src/story/cgParts.ts。回す軸を決めやすいように、部品が絵のどこにあるか（%）も出す
set -u
cd ${0:A:h}/..
for f in art/parts/*.*.png(N); do
  n=${f:t:r}                # 例: ep1-cg-carrot.ear-l
  part=${n##*.}; base=${n%.*}
  [[ $base == src-* ]] && continue
  dir=${base%%-*}; name=${base#*-}
  mkdir -p public/story/$dir
  if [ $part = bg ] || [ $part = base ]; then
    sips -Z 1440 -s format jpeg -s formatOptions 84 $f --out public/story/$dir/$name.$part.jpg >/dev/null
  else
    src=$f
    if ! sips -g hasAlpha $f | grep -q "hasAlpha: yes"; then
      src=$(mktemp -t part).png
      ffmpeg -loglevel error -y -i $f -vf "colorkey=0xff00ff:0.28:0.08,format=rgba" $src
    fi
    cwebp -quiet -q 86 -alpha_q 100 -resize 1440 0 $src -o public/story/$dir/$name.$part.webp
    bb=$(ffmpeg -loglevel info -i $src -vf "alphaextract,bbox=min_val=40" -f null - 2>&1 | grep -o "x1:[0-9]* x2:[0-9]* y1:[0-9]* y2:[0-9]*" | tail -1)
    [ $src != $f ] && rm -f $src
    echo "$dir/$name.$part  ${bb}（1536×1024 の中）"
  fi
done
