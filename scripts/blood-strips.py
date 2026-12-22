#!/usr/bin/env python3
"""
血しぶきの絵（演出:blood）を、たれる筋ごとの縦の帯に分ける（12/22）。
  python3 scripts/blood-strips.py public/story/fx/blood.jpg
→ src/story/bloodStrips.json（絵の大きさ・帯ごとの [x の左, x の右, 筋がたれはじめる高さ]）
帯の切れ目は、筋のない黒いすきま（上から TOP より下で、赤い点が無い列）のまん中に置く。
ゲーム（src/story/BloodSplash.tsx）は、帯ごとに、上から下へちがう速さで見せていく。
ピクセルは ffmpeg で取り出す（PIL がなくても動く）。
"""
import json
import subprocess
import sys

TOP = 0.45  # しぶきのかたまりは、これより上（絵の頼み方 art/opening/PROMPT.md の 4番）
SW, SH = 384, 256  # 調べるときの大きさ（列ごとに見るだけなので小さくてよい）

src = sys.argv[1]
probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], capture_output=True, text=True, check=True)
W, H = (int(x) for x in probe.stdout.strip().split(','))
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={SW}:{SH}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout


def red(x: int, y: int) -> bool:
    i = (y * SW + x) * 3
    r, g, b = raw[i], raw[i + 1], raw[i + 2]
    return r > 45 and r > g * 1.6 and r > b * 1.4


y0 = int(SH * TOP)
wet = [any(red(x, y) for y in range(y0, SH)) for x in range(SW)]
# 赤い列のまとまり（2列までのすきまは、同じまとまり）
runs: list[list[int]] = []
for x, w in enumerate(wet):
    if not w:
        continue
    if runs and x - runs[-1][1] <= 2:
        runs[-1][1] = x
    else:
        runs.append([x, x])
cuts = [0] + [(a[1] + b[0]) / 2 for a, b in zip(runs, runs[1:])] + [SW]


def body_bottom(c0: float, c1: float) -> int:
    """帯の中で、しぶきのかたまり（横に広い赤）がある、いちばん下の行。その下は細い筋だけ。筋はそこからたれはじめる"""
    xs = range(int(c0), max(int(c0) + 1, int(c1)))
    last = 0
    for y in range(int(SH * 0.6)):
        n = sum(1 for x in xs if red(x, y))
        if n >= 5:  # 筋は 2〜3 列の幅。それより広い赤は、かたまり
            last = y
    return last


strips = []
for c0, c1 in zip(cuts, cuts[1:]):
    start = min(body_bottom(c0, c1) + 3, int(SH * 0.6))
    strips.append([round(c0 * W / SW), round(c1 * W / SW), round(start * H / SH)])
out = {'w': W, 'h': H, 'top': TOP, 'strips': strips}
with open('src/story/bloodStrips.json', 'w', encoding='utf8') as f:
    json.dump(out, f, ensure_ascii=False)
print(f'{W}x{H} / 筋のまとまり {len(runs)} / 帯 {len(strips)}: {strips}')
