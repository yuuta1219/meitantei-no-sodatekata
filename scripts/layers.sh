#!/bin/zsh
# 一枚絵のレイヤー（Codex が分けた PNG）を、紙芝居用にして、src/story/layers.json を書きなおす。
#   zsh scripts/layers.sh
# 12/21 本人「一枚絵は Live2D みたいにレイヤー分けして、基本的に少し動くように」
#   art/layers/<dir>-<name>-bg.png（奥。人物を消して、背景を描きたしたもの）→ public/story/<dir>/<name>.bg.jpg（長辺1440・画質84）
#   art/layers/<dir>-<name>-fg.png（手前。人物などだけ、まわりは透明）    → public/story/<dir>/<name>.fg.webp（長辺1440）
#   fg が透明でなく、マゼンタ（#ff00ff）の地なら、マゼンタをぬいて透明にする
# 12/21 本人「動くだけのやつ、違和感すごい。地面を滑ってるみたい。パーツを動かす方針に」:
#   奥と手前を逆にただよわせる動きはやめた。2枚に分けて使うのは、下の MODE に書いた絵だけ（rain = 手前の雨が流れる、bob = 手前の浮き輪が水にうく）。
#   ほかの絵のレイヤー（art/layers）は、部品を分けるときの材料として残す（public には出さない）
#   人や手を動かすときは、部品（scripts/parts.sh・src/story/cgParts.ts）にする
set -u
cd ${0:A:h}/..
typeset -A MODE
MODE=(c1/cg-red-rain rain c2/cg-photo-sea bob)
json="{"
sep=""
for key in ${(k)MODE}; do
  dir=${key%%/*}; name=${key#*/}            # c1 / cg-red-rain
  base=$dir-$name
  bg=art/layers/$base-bg.png; fg=art/layers/$base-fg.png
  [ -f $bg ] && [ -f $fg ] || { echo "レイヤーがまだ: $base"; continue; }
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
print -- "$json\n}" > src/story/layers.json
echo "src/story/layers.json: $(grep -c '":' src/story/layers.json) 枚"
