#!/usr/bin/env python3
"""
midplot（プロット・本文の管理アプリ）のプロローグと1章の本文を、story/ep1.txt に書き出す。
  python3 scripts/midplot-to-ep1.py            ← story/ep1.txt に書く
  python3 scripts/midplot-to-ep1.py /tmp/a.txt ← ほかの場所に書く（ちがいを見たいとき）

- 本文の行は一字も変えない。ページの見出しに「背景」「絵」「色」「演出」をつけるだけ。
- どのページにどの絵を出すかは、下の BG / CG の「目印」（ページの中の文）で決める。
  本文を直して目印の文が消えたら「目印が見つからなかったもの」に出るので、目印を直す。
- midplot のトークンは、Claude Code に登録した MCP（~/.claude.json の midplot）から読む。このファイルには書かない。
- 書き出したあとは: 読みの確認（scripts/check-reading.mts --new）→ 声（scripts/voice.mts）→ テスト（npm test）。
"""
import json, os, re, sys, urllib.request

URL = os.environ.get('MIDPLOT_URL', 'https://midplot-iota.vercel.app/api/mcp')
PLOT = 'e341bf8d-818d-4407-b7de-ed964032d7ea'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'story/ep1.txt')
NAMES = {'氷室', 'やにかわ', 'ミナト', '黒田', '月城', '雨宮', '霧生', 'コメント'}

# ---------- midplot の MCP を直接よぶ
def _token():
    s = json.load(open(os.path.expanduser('~/.claude.json'))).get('mcpServers', {}).get('midplot', {})
    if s.get('url') != URL:
        sys.exit(f'~/.claude.json の midplot が {URL} を向いていない（claude mcp で登録しなおす）')
    return s['headers']['Authorization'].split(' ', 1)[1].strip()

_tok, _sid, _id = _token(), None, 0
def rpc(method, params=None, notify=False):
    global _sid, _id
    body = {'jsonrpc': '2.0', 'method': method}
    if params is not None: body['params'] = params
    if not notify:
        _id += 1; body['id'] = _id
    h = {'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'Authorization': 'Bearer ' + _tok}
    if _sid: h['Mcp-Session-Id'] = _sid
    with urllib.request.urlopen(urllib.request.Request(URL, data=json.dumps(body).encode(), headers=h), timeout=60) as r:
        _sid = r.headers.get('Mcp-Session-Id') or _sid
        raw = r.read().decode()
    if notify or not raw.strip(): return None
    if raw.lstrip().startswith('{'): return json.loads(raw)
    for line in raw.splitlines():
        if line.startswith('data:'):
            d = json.loads(line[5:].strip())
            if 'id' in d: return d
def call(name, args):
    res = rpc('tools/call', {'name': name, 'arguments': args})['result']
    txt = '\n'.join(c.get('text', '') for c in res.get('content', []))
    if res.get('isError'): sys.exit(f'{name}: {txt}')
    return txt

# ---------- 本文を読む
def load(chapter_key):
    """目次から、章の名前が chapter_key で始まる章の話を、順番に全部読む"""
    toc = call('list_chapters', {'plot_id': PLOT})
    m = re.search(r'^- 章\d+「' + re.escape(chapter_key) + r'[^\n]*\n((?:  - [^\n]*\n?)*)', toc, flags=re.M)
    if not m: sys.exit(f'章が見つからない: {chapter_key}')
    pages = []
    for title, eid in re.findall(r'第\d+話「([^」]+)」.*?episode_id=([0-9a-f-]+)', m.group(1)):
        r = call('read_episode', {'episode_id': eid}); body = r[r.index('--- ページ'):]
        for blk in re.split(r'^--- ページ[^\n]*\n', body, flags=re.M)[1:]:
            pages.append([l for l in blk.strip('\n').split('\n') if l.strip()])
    return pages

def check(pages, label):
    """セリフの人の名前と、地の文がセリフと読まれないかを確かめる"""
    for i, p in enumerate(pages, 1):
        for l in p:
            if l.startswith('【'):
                assert l.startswith('【中央】') or l.startswith('【効果音】'), (label, i, l)
            elif '「' in l and l.index('「') > 0 and l.rfind('」') > l.index('「'):
                if not l.rstrip().endswith('」'): print(f'★地の文の中にカギかっこ（セリフと読まれる）: {label} ページ{i}: {l}')
                elif l[:l.index('「')] not in NAMES: print(f'★知らない名前: {label} ページ{i}: {l}')

def render(pages, BG, CG, SCENE_CG, SPECIAL, label):
    used = set(); bg = tone = scene_cg = None; out = []
    for i, p in enumerate(pages, 1):
        txt = '\n'.join(p); meta = []
        for key, b, t in BG:  # 場面が変わるページ。次の目印まで、同じ背景と色が続く
            if key in txt: bg, tone = b, t; used.add(key); scene_cg = SCENE_CG.get(key)
        cg = fx = None
        for key, c, f in CG:  # そのページだけ、一枚絵や演出を出す
            if key in txt: cg, fx = c, f; used.add(key)
        sp = [v for k, v in SPECIAL.items() if k in txt]
        used.update(k for k in SPECIAL if k in txt)
        if sp: meta = list(sp[0])
        else:
            if bg: meta.append(f'背景:{bg}')
            if tone == 'live' and bg: meta.append('配信:bg/stream')
            if cg or scene_cg: meta.append(f'絵:{cg or scene_cg}')
            if tone: meta.append(f'色:{tone}')
            if fx: meta.append(f'演出:{fx}')
        out.append(f'--- ページ{i}' + (f'（{" / ".join(meta)}）' if meta else '')); out += p; out.append('')
    miss = [k for k in [x[0] for x in BG + CG] + list(SPECIAL) if k not in used]
    print(f'{label}: {len(pages)}ページ／目印が見つからなかったもの: {miss}')
    return out

# ---------- プロローグ: （目印, 背景, 色）
P_BG = [('島の桟橋に', 'bg/pier', None), ('館の玄関を入ると', 'bg/hall', None), ('リビングで待ってて', 'bg/living', None),
        ('僕は夜の配信の準備', 'bg/living', None), ('玄関ホールにもどる', 'bg/hall', None), ('2階には、同じドア', 'bg/corridor2f', None),
        ('1階の廊下を、東へ', 'bg/courtyard', None), ('廊下をもどって、食堂の前', 'bg/corridor1f', None), ('氷室がテラスに出ると', 'bg/terrace', 'dusk'),
        ('【中央】18:00', 'bg/dining', 'warm'), ('【中央】20:10', 'bg/living-night', 'night'), ('【中央】21:00', 'bg/living-night', 'live')]
# （目印, 一枚絵, 演出）
P_CG = [('島の桟橋に', 'ep1/cg-island', None), ('皿のにんじんをよけていた', 'ep1/cg-carrot', None), ('氷室は、テラスを出た', 'ep1/cg-terrace', None),
        ('雨宮さんの、えりの中です', 'ep1/cg-card', None), ('つきあたりに、ガラスの扉があった', 'ep1/cg-courtyard', None),
        ('ミナトのうしろに、人が立っていた', 'ep1/cg-masked', None), ('覆面の人が、うでをふりあげた', 'ep1/cg-hit', 'shake'), ('ミナトが、画面の下にしずんだ', 'ep1/cg-fall', None)]
P_SCENE_CG = {'氷室がテラスに出ると': 'ep1/cg-terrace-two'}  # 場面まるごと一枚絵にするところ
P_SP = {'【中央】プロローグ': ['色:black'], '画面が、まっ黒になった': ['色:black']}

# ---------- 1章
C_BG = [('【中央】21:40', 'bg/living-night', 'night'), ('【中央】21:56', 'bg/corridor1f', 'night'),
        ('つきあたりのガラスの扉の前で', 'bg/courtyard-red', 'night'), ('離れのドアの前に着く', 'bg/annex-door', 'night'),
        ('氷室は、赤い砂の上を、ひとりでもどった', 'bg/corridor2f', 'night'), ('氷室「……ありません。合鍵が、なくなっています」', 'bg/annex-door', 'night'),
        ('カメラと照明が、部屋のまん中を向いている', 'bg/studio', None), ('厨房のすみの床に', 'bg/kitchen', 'night'), ('ハシゴをおりると', 'bg/basement', None),
        ('リビングにもどっても', 'bg/living-night', 'night'), ('話は、コメントの速さで決まっていった', 'bg/storage', 'night'),
        # ここから 20:30 の話（プロローグで飛ばした20分）。色:memory でセピアにする
        ('【中央】20:30', 'bg/corridor1f', 'memory'), ('ガラスの扉を開ける。', 'bg/courtyard', 'memory'), ('盾を、そばに置いた', 'bg/annex-door', 'memory'),
        ('【中央】20:50', 'bg/living-night', 'memory'), ('【中央】21:00', 'bg/living-night', 'live'), ('物置のほうから、まだ、ドアをたたく音', 'bg/living-night', 'night')]
C_CG = [('黒田「……なんだ。早く歩け、スタッフ」', 'c1/cg-kuroda-wall', None), ('つきあたりのガラスの扉の前で', 'c1/cg-red-rain', None), ('白い砂が、みるみる赤くそまっていく', 'c1/cg-red-rain', None),
        ('【効果音】ドン。ドン。', None, 'shake'), ('雨宮「あそこ。床に、何かあります」', 'c1/cg-bloodstain', None),
        ('雨宮が、窓をのぞく。', 'c1/cg-window-minato', None), ('氷室は、みんなのうしろから、窓を見た', 'c1/cg-window-minato', None), ('やにかわ「……死んでるね」', 'c1/cg-window-minato', None),
        ('早送りのミナトが', 'bg/stream', None), ('すぐに、ドアが2つ開いた', 'c1/cg-cctv', None), ('霧生の手が、黒田の上着の内がわに入った', 'c1/cg-phone', None),
        ('離れのドアに、鍵はかかっていなかった', 'c1/cg-minato-back', None), ('壁の盾を、1つ取った', 'c1/cg-minato-back', None),
        # 最後の場面: 頭を抱える氷室と、奥のソファでドヤ顔のやにかわ（本人の指定。前の台本と同じ見せ方）
        ('あの人を殴ったのは、わたしだ', 'c1/cg-himuro-head', None), ('いま名乗り出ても、だれも信じない', 'c1/cg-himuro-head', None),
        ('3人とも、さっき、何かを言いかけた', 'c1/cg-himuro-head', None), ('氷室「このままだと……違う人が捕まってしまう」', 'c1/cg-himuro-head', None)]
C_SP = {'【中央】1章': ['色:black'], 'ミナトさんは、声も出さずに、その場に倒れた': ['色:black']}

pro, c1 = load('プロローグ'), load('1章')
check(pro, 'プロローグ'); check(c1, '1章')
out = ['# プロローグ「スマホ断ちの島」', '', '## プロローグ'] + render(pro, P_BG, P_CG, P_SCENE_CG, P_SP, 'プロローグ')
out += ['## チャプター1「1章」'] + render(c1, C_BG, C_CG, {}, C_SP, '1章')
open(OUT, 'w', encoding='utf-8').write('\n'.join(out).rstrip('\n') + '\n')
print('書いた:', OUT)
