#!/bin/zsh
# 一枚絵のレイヤー（Codex が分けた PNG）を、紙芝居用にして、src/story/layers.json を書きなおす。
#   zsh scripts/layers.sh
# 12/21 本人「一枚絵は Live2D みたいにレイヤー分けして、基本的に少し動くように」
#   art/layers/<dir>-<name>-bg.png（奥。人物を消して、背景を描きたしたもの）→ public/story/<dir>/<name>.bg.jpg（長辺1440・画質84）
#   art/layers/<dir>-<name>-fg.png（手前。人物などだけ、まわりは透明）    → public/story/<dir>/<name>.fg.webp（長辺1440）
#   fg が透明でなく、マゼンタ（#ff00ff）の地なら、マゼンタをぬいて透明にする
# 2枚そろった絵だけを layers.json に入れる（紙芝居は、それだけ重ねて動かす。ないものは、いままでどおり1枚の絵）
# 動き方を変えたい絵は、下の MODE に書く（rain = 手前が雨。しずかに流れる）
set -u
cd ${0:A:h}/..
typeset -A MODE
MODE=(c1/cg-red-rain rain)
json="{"
sep=""
for bg in art/layers/*-bg.png(N); do
  base=${bg:t:r}; base=${base%-bg}          # 例: c1-cg-hit
  fg=art/layers/$base-fg.png
  [ -f $fg ] || { echo "手前がまだ: $base"; continue; }
  dir=${base%%-*}; name=${base#*-}          # c1 / cg-hit
  key=$dir/$name
  mkdir -p public/story/$dir
  sips -Z 1440 -s format jpeg -s formatOptions 84 $bg --out public/story/$dir/$name.bg.jpg >/dev/null
  if sips -g hasAlpha $fg | grep -q "hasAlpha: yes"; then
    cwebp -quiet -q 86 -alpha_q 100 -resize 1440 0 $fg -o public/story/$dir/$name.fg.webp
  else
    tmp=$(mktemp -t layer).png
    ffmpeg -loglevel error -y -i $fg -vf "colorkey=0xff00ff:0.28:0.08,format=rgba" $tmp
    cwebp -quiet -q 86 -alpha_q 100 -resize 1440 0 $tmp -o public/story/$dir/$name.fg.webp
    rm -f $tmp
  fi
  json+="$sep\n  \"$key\": \"${MODE[$key]:-}\""
  sep=","
  echo "できた: $key"
done
for fg in art/layers/*-fg.png(N); do base=${fg:t:r}; base=${base%-fg}; [ -f art/layers/$base-bg.png ] || echo "奥がまだ: $base"; done
print -- "$json\n}" > src/story/layers.json
echo "src/story/layers.json: $(grep -c '":' src/story/layers.json) 枚"
