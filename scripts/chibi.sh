#!/bin/zsh
# 探索の地図に立たせる、ちびキャラ（デフォルメ）を、ゲーム用にする。
#   zsh scripts/chibi.sh
#   art/chibi/chibi-<id>.png（Codex が描いたもの。頼み方は art/chibi/PROMPT.md）→ public/chibi/<id>.webp
#   - 透明でなく、マゼンタ（#ff00ff）の地なら、マゼンタをぬいて透明にする
#   - まわりの透明なところを切りおとす（絵の下のはし = 足もと。地図の上で、足もとをその場所に合わせるため）
#   - 高さ 400px にそろえる
# 画面は src/ui/Explore.tsx（12/21 本人「2D の画像を小さくしただけじゃなくて、デフォルメした画像」）
set -u
cd ${0:A:h}/..
mkdir -p public/chibi
for f in art/chibi/chibi-*.png(N); do
  id=${f:t:r}; id=${id#chibi-}
  src=$f
  tmp=$(mktemp -t chibi).png
  if ! sips -g hasAlpha $f | grep -q "hasAlpha: yes"; then
    ffmpeg -loglevel error -y -i $f -vf "colorkey=0xff00ff:0.3:0.08,format=rgba" $tmp
    src=$tmp
  fi
  bb=$(ffmpeg -loglevel info -i $src -vf "alphaextract,bbox=min_val=24" -f null - 2>&1 | grep -o "x1:[0-9]* x2:[0-9]* y1:[0-9]* y2:[0-9]*" | tail -1)
  x1=${${bb#x1:}%% *}; x2=${${bb#*x2:}%% *}; y1=${${bb#*y1:}%% *}; y2=${bb#*y2:}
  out=$(mktemp -t chibi2).png
  ffmpeg -loglevel error -y -i $src -vf "crop=$((x2-x1+1)):$((y2-y1+1)):$x1:$y1,scale=-2:400:flags=lanczos,format=rgba" $out
  cwebp -quiet -q 88 -alpha_q 100 $out -o public/chibi/$id.webp
  rm -f $tmp $out
  echo "できた: public/chibi/$id.webp（切りぬき $bb）"
done
