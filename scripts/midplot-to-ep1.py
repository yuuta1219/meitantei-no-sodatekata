#!/usr/bin/env python3
"""
midplot（プロット・本文の管理アプリ）のプロローグ・1章・2章・エンディングの本文を、story/ep1.txt に書き出す。
（2章は、いまは回想・ミッドポイント・分岐だけ。ゲームのパートは、まだ本文が無い。ゲームからは、まだ呼んでいない）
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
NAMES = {'氷室', 'やにかわ', 'ミナト', '黒田', '月城', '雨宮', '霧生', 'ひなの', 'コメント'}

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
STARTS = {}
def load(chapter_key):
    """目次から、章の名前が chapter_key で始まる章の話を、順番に全部読む"""
    toc = call('list_chapters', {'plot_id': PLOT})
    m = re.search(r'^- 章\d+「' + re.escape(chapter_key) + r'[^\n]*\n((?:  - [^\n]*\n?)*)', toc, flags=re.M)
    if not m: sys.exit(f'章が見つからない: {chapter_key}')
    pages = []
    for title, eid in re.findall(r'第\d+話「([^」]+)」.*?episode_id=([0-9a-f-]+)', m.group(1)):
        STARTS.setdefault(chapter_key, {})[len(pages)] = title  # この話が、何ページ目から始まるか
        r = call('read_episode', {'episode_id': eid}); body = r[r.index('--- ページ'):]
        for blk in re.split(r'^--- ページ[^\n]*\n', body, flags=re.M)[1:]:
            pages.append([l for l in blk.strip('\n').split('\n') if l.strip()])
    return pages

def check(pages, label):
    """セリフの人の名前と、地の文がセリフと読まれないかを確かめる"""
    for i, p in enumerate(pages, 1):
        for l in p:
            if l.startswith('【'):
                # 【選択】は、選択肢（書き方は仮。ゲームでは、まだ地の文として出るだけ）
                assert l.startswith('【中央】') or l.startswith('【効果音】') or l.startswith('【選択】') or l.startswith('【音】'), (label, i, l)
            elif '「' in l and l.index('「') > 0 and l.rfind('」') > l.index('「'):
                if not l.rstrip().endswith('」'): print(f'★地の文の中にカギかっこ（セリフと読まれる）: {label} ページ{i}: {l}')
                elif l[:l.index('「')] not in NAMES: print(f'★知らない名前: {label} ページ{i}: {l}')

def render(pages, BG, CG, SCENE_CG, SPECIAL, label, heads=None, sprites=None):
    """heads = {何ページ目（0から）: 見出しの行}。そのページの前に、チャプターの見出しを入れる（2章を話ごとに分けるため）
    sprites = {目印: '氷室=himuro-laugh'}。そのページだけ、立ち絵を別の絵（表情ちがい）にする"""
    used = set(); bg = tone = scene_cg = None; out = []
    for i, p in enumerate(pages, 1):
        if heads and (i - 1) in heads: out += [heads[i - 1]]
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
            for key, v in (sprites or {}).items():
                if key in txt: meta.append(f'立ち絵:{v}'); used.add(key)
        out.append(f'--- ページ{i}' + (f'（{" / ".join(meta)}）' if meta else '')); out += [('【音】' + l) if l in SOUND_ONLY else l for l in p]; out.append('')
    miss = [k for k in [x[0] for x in BG + CG] + list(SPECIAL) + list(sprites or {}) if k not in used]
    print(f'{label}: {len(pages)}ページ／目印が見つからなかったもの: {miss}')
    return out

# 文は出さずに、音だけ鳴らす行（12/7 本人: 金庫の「ガチャン。」は、音は鳴らしたいが、文には出さない）
SOUND_ONLY = {'ガチャン。'}

# ---------- プロローグ: （目印, 背景, 色）
P_BG = [('島の桟橋に', 'bg/pier', None), ('館の玄関を入ると', 'bg/hall', None), ('リビングで待ってて', 'bg/living', None),
        ('僕は夜の配信の準備', 'bg/living', None), ('玄関ホールにもどる', 'bg/hall', None), ('2階には、同じドア', 'bg/corridor2f', None),
        ('1階の廊下を、東へ', 'bg/courtyard', None), ('廊下をもどって、食堂の前', 'bg/corridor1f', None), ('氷室がテラスに出ると', 'bg/terrace', 'dusk'),
        ('【中央】18:00', 'bg/dining', 'warm'), ('【中央】20:10', 'bg/living-night', 'night'), ('【中央】21:00', 'bg/living-night', 'live')]
# （目印, 一枚絵, 演出）
P_CG = [('島の桟橋に', 'ep1/cg-island', None), ('皿のにんじんをよけていた', 'ep1/cg-carrot', None), ('氷室は、テラスを出た', 'ep1/cg-terrace', None),
        # （カードの手品の場面は、12/7 に本人が消した。絵 ep1/cg-card は使わなくなった）
        ('つきあたりに、ガラスの扉があった', 'ep1/cg-courtyard', None),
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
        ('3人とも、さっき、何かを言いかけた', 'c1/cg-himuro-head', None), ('氷室「このままだと……違う人が捕まってしまう」', 'c1/cg-himuro-head', None),
        # 12/21 本人「ここ一枚絵あると盛りあがる、を足して」: ソファの上に立って、黒田を指さすやにかわ
        ('やにかわが、ソファの上に立った', 'c1/cg-accuse', None)]
C_SP = {'【中央】1章': ['色:black'], 'ミナトさんは、声も出さずに、その場に倒れた': ['色:black']}

# ---------- 2章（12/6。回想1 → ミッドポイント → 選択 → 【分岐】自供する → 確定 → 回想2）
# 回想は 色:memory。物置の前の場面は、ドアのむこうの黒田の立ち絵を出さないために、背景の絵を「絵」（一枚絵）として出す
C2_BG = [('小さいひなのが、わたしの手を', None, 'memory'),
         ('リビングの画面には、まだ、コメントが流れていた', 'bg/living-night', 'night'), ('5人で、廊下に出た', 'bg/corridor1f', 'night'),
         ('赤い砂の上を、4人でわたった', 'bg/courtyard-red', 'night'), ('やにかわ「わかったよ。地下の密室の答えだね」', 'bg/studio', None),
         ('階段の下の物置の前に、5人がそろった', 'bg/storage', 'night'), ('【中央】19:00', 'bg/studio', 'memory'), ('【中央】20:00', 'bg/courtyard', 'memory'),
         ('黒田「それだけだ。オレがやったのは、それだけなんだよ」', 'bg/storage', 'night'),
         ('リビングにもどると、やにかわさんは、もうソファにすわっていた', 'bg/living-night', 'night'), ('【中央】朝 7:00', 'bg/pier', None),
         ('わたしは、合鍵から、指をはなした', 'bg/living-night', 'night'), ('写真が、もう1枚ある', None, 'memory')]
C2_CG = [('小さいひなのが、わたしの手を', 'c2/cg-photo-park', None), ('1つの浮き輪に入っている', 'c2/cg-photo-sea', None), ('指でクリームをなめている', 'c2/cg-photo-cake', None),
         ('わたしは、会社にいた', 'c2/cg-office', None), ('ある日、スマホが鳴った', 'c2/cg-office', None),
         ('カフェに来たのは、知らない人だった', 'c2/cg-cafe-wave', None), ('ひなの「うわ、顔色わる', 'c2/cg-cafe-wave', None),
         ('氷室「2つも食べるの」', 'c2/cg-cafe-phone', None), ('ひなの「え、知らないの？」', 'c2/cg-cafe-phone', None),
         ('画面に、廊下が映った', 'c2/cg-cctv-button', None), ('黒田さんの足が、止まった', 'c2/cg-cctv-button', None), ('やにかわ「……もどして」', 'c2/cg-cctv-button', None),
         ('穴のふちで、血のしみが', 'c2/cg-pit', None), ('霧生「落とし穴ですね', 'c2/cg-pit', None), ('雨宮くんは、穴のふちに手をついたまま', 'c2/cg-pit', None),
         ('やにかわ「黒田くん。廊下のボタン、押したね', 'bg/storage', None), ('黒田「押しただけだ。ボタンを、押しただけだ」', 'bg/storage', None), ('黒田「……うそだろ」', 'bg/storage', None),
         ('黒田「それだけだ。オレがやったのは、それだけなんだよ」', 'bg/storage', None), ('だれも、鍵を開けなかった', 'bg/storage', None),
         ('黒田は、覆面をぬいで、離れを出た', 'c2/cg-kuroda-sand', None), ('ガラスの扉の前で、黒田は、砂を見わたした', 'c2/cg-kuroda-sand', None),
         ('机に、パソコンが2台', 'c2/cg-edit-photo', None), ('ひなの「お姉ちゃん、ここ、もっと早く切って', 'c2/cg-edit-photo', None),
         ('ひなのの部屋のドアは、閉まっている', 'c2/cg-closed-door', None), ('ドアのむこうで、スマホが、ふるえつづけている', 'c2/cg-closed-door', None),
         ('いちごのを、2つ買った', 'c2/cg-closed-door', None), ('スマホの音が、止まっていた', 'c2/cg-closed-door', None),
         # ページ55（本人の指定の絵: 半開きのドアの前に氷室の下半身。奥は暗いゴミ部屋。足もとに、割れた皿とつぶれたケーキ）
         ('ケーキが、床に落ちた', 'c2/cg-cake-drop', None)]
C2_SP = {'【中央】2章': ['色:black'], '【中央】狂人END': ['色:black']}

# ---------- エンディング（12/7。第三幕。霧生の答え・雨宮の答え・月城の答え・三人の答え・船）
# 同じ文が、いくつかのエンディングに出る（合鍵・写真・映像・朝7時など）。目印は、出てくるページ全部に当たる
E_BG = [('わたしは、霧生さんのほうを見た', 'bg/living-night', 'night'), ('雨宮くんが、廊下のボタンを押している', 'bg/studio', None),
        ('黒田「だから言っただろうが！', 'bg/storage', 'night'), ('霧生「まだ、終わっていません。', 'bg/living-night', 'night'),
        ('【中央】朝 7:00', 'bg/pier-dawn', None),
        ('わたしは、雨宮くんのほうを見た', 'bg/living-night', 'night'), ('わたしは、月城さんのほうを見た', 'bg/living-night', 'night'),
        ('わたしは、3人を見た', 'bg/living-night', 'night'), ('離れの床が、開いた。', 'bg/studio', None),
        ('氷室「月城さん。金庫に、3年前の映像があります', 'bg/living-night', 'night'),
        ('黒田さんは、物置から出て、リビングの画面の前に立った', 'bg/living-night', 'night'),  # 三人の答え: 地下からもどったあと
        # 三人の答えの地下（12/7 本人: 背景は、寝かされているミナト。ミナトはしゃべらない。雨宮が、金庫から台本と資料を見つけてくる）
        ('ミナトは、毛布をかけられて、床に寝かされていた', 'end/cg-basement-sleep', None),
        ('物置のドアが、開けられる', 'bg/storage', None), ('やにかわ「犯人は、あの人だよ。ぼくが解いたんだ」', 'bg/pier-dawn', None),
        ('地下の部屋には、最後まで、だれも、おりなかった', 'bg/basement', None), ('船が、桟橋をはなれる', 'bg/pier-dawn', None)]
E_CG = [('離れの床が、開いていた', 'c2/cg-pit', None), ('手袋を外した', 'end/cg-pulse', None), ('霧生「脈があります。息も、しています」', 'end/cg-pulse', None),
        ('わたしは、穴のふちに、ひざをついた', 'c2/cg-pit', None), ('画面に、2階の廊下が映った', 'bg/corridor2f', None),
        ('白い手袋の上で、鍵は、小さく光った', 'end/cg-key', None),
        # 12/21 本人「一枚絵を足して」: 船のエンディング。夜明けの物置の前で、声のかれた黒田に手錠
        ('制服の人は、うなずいて、手錠をかけた', 'end/cg-handcuff', None),
        ('わたしは、はじめて、目を閉じた', 'end/cg-true-end', None),
        # 三人の答え（12/7 本人: 氷室は、この話だけ、うれしそうに話す。視聴者とほかの人を罵倒する）。氷室が話す7ページは、はじめて笑う氷室の絵
        ('氷室「すみません。うれしくて」', 'end/cg-himuro-smile', None), ('氷室「ケーキを買って帰った日に', 'end/cg-himuro-smile', None),
        ('氷室「ばかばっかり。', 'end/cg-himuro-smile', None), ('氷室「月城さん。あの子の話で', 'end/cg-himuro-smile', None),
        ('氷室「でも、はじめたのは、ミナトさんです」', 'end/cg-himuro-smile', None), ('氷室「盾は、重いんですよ', 'end/cg-himuro-smile', None),
        ('ミナトは、こうなるべきだったんだよ」', 'end/cg-himuro-smile', None)]
# 写真と映像は、夜の色をかけずに、そのまま見せる
E_SP = {'机に、パソコンが2台。わたしの肩に': ['絵:c2/cg-edit-photo'], '月城「……ひなのさんですね」': ['絵:c2/cg-edit-photo'], 'かばんの中から、写真が1枚、出てきた': ['絵:c2/cg-edit-photo'],
        'ひなの「だいじょうぶ。いっしょに行こ」': ['絵:end/cg-footage'],
        '【中央】霧生の答え': ['色:black'], '【中央】雨宮の答え': ['色:black'], '【中央】月城の答え': ['色:black'], '【中央】TRUE END': ['色:black'], '【中央】BAD END': ['色:black']}

pro, c1, c2, en = load('プロローグ'), load('1章'), load('2章'), load('エンディング')
check(pro, 'プロローグ'); check(c1, '1章'); check(c2, '2章'); check(en, 'エンディング')
out = ['# プロローグ「スマホ断ちの島」', '', '## プロローグ'] + render(pro, P_BG, P_CG, P_SCENE_CG, P_SP, 'プロローグ')
out += ['## チャプター1「1章」'] + render(c1, C_BG, C_CG, {}, C_SP, '1章')
# 2章は、midplot の話ごとに、チャプターを分ける（ゲームが「カフェ」のあとにリビングの画面をはさむため）。ページの番号は、2章の通し
C2_NAME = {'【分岐】自供する（狂人END）': '自供する'}
heads = {at: f'## チャプター{n}「2章 {C2_NAME.get(title, title)}」' for n, (at, title) in enumerate(sorted(STARTS['2章'].items()), 2)}
out += [''] + render(c2, C2_BG, C2_CG, {}, C2_SP, '2章', heads)
# エンディングも、話ごとにチャプターを分ける（「## チャプター8「エンディング 霧生の答え」」など）。ページの番号は、エンディングの通し
n0 = 2 + len(STARTS['2章'])
heads = {at: f'## チャプター{n}「エンディング {title}」' for n, (at, title) in enumerate(sorted(STARTS['エンディング'].items()), n0)}
# 立ち絵の表情ちがい（そのページだけ）。12/7 本人: 「やっと、やっと、おわった」は、一枚絵ではなく、笑いをこらえている立ち絵で
E_SPRITES = {'氷室「……やっと、やっと、おわった」': '氷室=himuro-laugh'}
out += [''] + render(en, E_BG, E_CG, {}, E_SP, 'エンディング', heads, E_SPRITES)
open(OUT, 'w', encoding='utf-8').write('\n'.join(out).rstrip('\n') + '\n')
print('書いた:', OUT)
