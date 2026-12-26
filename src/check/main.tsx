/**
 * 台本・絵・声の確認ページ（作る人用）。開発サーバーの /check/ で開く（本番には出ない。vite.config.ts の入力に入れていない）。
 * 上の帯は、ゲームの流れの順（12/21 本人「完全バージョン」）: 紙芝居（ep1.txt。2章は直す案 story/court-fix.txt を当てた、ゲームと同じ文）の章のあいだに、
 * 探索（story/explore.txt。紙芝居と同じく絵つき。場所ごとの見出しと、当たりの選択肢のしるし）と、討論（文字だけ。parts.ts）を入れて並べる。
 * 紙芝居は、全ページを上から並べて、絵と声をまとめて確かめる。
 *   - 左: ゲームと同じ見た目の画面（絵・立ち絵・色）。ゲームの CSS（.ks-*）をそのまま使う
 *   - 右: ページの一覧。行をクリックすると、その行の声が鳴る。「続けて再生」で、選んだ行から最後まで順番に鳴る
 * どの行でどの絵を出すかは、紙芝居と同じ stageAt（src/story/script.ts）で決める。
 * 台本と声の一覧（voices.json）は、変わるとすぐ読みなおす（開発サーバーの機能）。
 */
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import ep1 from '../../story/ep1.txt?raw';
import opening from '../../story/opening.txt?raw';
import { VOICE_CAST, hasVoice } from '../../harness.config.mts';
import { SFX_VOLUME, pageSfx, parseScript, sfxFor, splitComments, stageAt, type StoryLine, type StoryPage } from '../story/script';
import { VOICE_CREDIT } from '../story/credit';
import { BaseEmblem, EdgeBlur, GameFrame, IconLog, IconSkip, IconSound } from '../ui/Frame';
import { voiceKey } from '../story/voiceKey';
import { splitKanji, toKanji } from '../story/kanji';
import voiceList from '../story/voices.json';
import '../ui/styles.css';
import './check.css';
import { TEXT_SECTIONS, type TextLine, type TextSection } from './parts';
import { CHAPTER1_DEBATE, CHAPTER1_SEARCH_BEFORE, ENDING_SPLIT, DINNER_DEBATE_AT, PROLOGUE_BEFORE, PROLOGUE_NIGHT_AT, courtPages, exploreScene, type EndingSplit } from '../story';
import { EXPLORE_NAME, ITEM_NAME, MOVES, SPOTS, type ExploreId } from '../game/explore';

/** このページは /check/ にあるので、public/ はひとつ上（ゲームの /play/ と同じ） */
const IMG = '../story/';
const SPRITE = '../sprite/';
const VOICE = '../voice/';
const SFX = '../sfx/';
const COMMENT = 'コメント';
const NARRATOR = 'ナレーション';
/** 続けて再生するとき、声が終わってから次の行までの間 */
const GAP_MS = 250;
/** 声のない行（効果音など）で待つ時間。コメントはゲームと同じ 900 */
const NO_VOICE_MS = 700;
const COMMENT_MS = 900;
const RATES = [1, 1.5, 2];
const FLAG_KEY = 'check.flags';

const VOICES = new Set<string>(voiceList as string[]);
const SPEAKERS: Record<string, string> = Object.fromEntries(Object.values(VOICE_CAST).map((v) => [v.speaker, v.name]));
/** ElevenLabs の声の名前（harness.config.mts の ELEVEN の voiceId） */
const ELEVEN_NAME: Record<string, string> = {
  '5I5dvUIAoHkJi5p41hL1': 'ElevenLabs: Honoka',
  A4AyGcPAjb1pHgflyZZp: 'ElevenLabs: Ritsuto',
  QPtBgsg1dxKTQHNpHrHt: 'ElevenLabs: odanobuVT',
  CtUbzbpXB2NakSL8sYID: 'ElevenLabs: Akira',
  T7yYq3WpB94yAuOXraRi: 'ElevenLabs: Konoha',
  UiDW9qKjB9LaJDdoINsZ: 'ElevenLabs: Kurumin',
};

/** 全部の行を上から順に（p = ページ、l = ページの中の行） */
interface Row {
  p: number;
  l: number;
}
/** 確認ページの1ページ。探索のページには、見出し（場所）と説明、当たりの選択肢をつける */
type CheckPage = StoryPage & { label?: string; note?: string; ok?: number };
/** 紙芝居（絵と声つき）。探索も、この形で出す */
interface StorySection {
  kind: 'story';
  part: string;
  name: string;
  pages: CheckPage[];
  rows: Row[];
  /** 紙芝居のどの章のすぐあとに入れるか */
  after?: string;
  /** 一覧のいちばん上に出す説明 */
  about?: string;
}
/** 探索・討論（文字だけ。parts.ts） */
type TextSec = TextSection & { rows: Row[] };
type Section = StorySection | TextSec;
const withRows = <T extends { pages: { lines: unknown[] }[] }>(s: T): T & { rows: Row[] } => ({ ...s, rows: s.pages.flatMap((pg, p) => pg.lines.map((_, l) => ({ p, l }))) });
const SC = parseScript(ep1);
// 2章は、直す案（story/court-fix.txt）を当てた、ゲームと同じ文
// 1章 ページ42〜58 は、ゲームでは紙芝居ではなく、練習の討論「やにかわの推理」で遊ぶ（12/22）。ページの番号は ep1.txt のままにして、しるしだけつける
/** エンディングの討論（真エンド・雨宮・月城。12/23）: 紙芝居のどこからどこまでを、ゲームでは討論で遊ぶか */
const ENDING_MARK: Record<string, { split: EndingSplit; name: string }> = {
  'エンディング 三人の答え': { split: ENDING_SPLIT.true!, name: '三人の答え' },
  'エンディング 雨宮の答え': { split: ENDING_SPLIT.kamishiro!, name: '雨宮の答え' },
  'エンディング 月城の答え': { split: ENDING_SPLIT.tsukishiro!, name: '月城の答え' },
};
const markD0 = (name: string, pages: CheckPage[]): CheckPage[] =>
  ENDING_MARK[name]
    ? pages.map((pg, i) => {
        const { split, name: n } = ENDING_MARK[name];
        const back = pages[split.resume]?.lines[split.resumeLine]?.text ?? '';
        return i === split.head
          ? { ...pg, label: 'ゲームでは、ここから討論', note: `紙芝居ではなく、最後の討論「${n}」（このすぐあとの帯）で遊ぶ` }
          : i === split.resume
            ? { ...pg, label: 'ゲームでは、ここで紙芝居にもどる', note: `最後の討論「${n}」のあと。このページの「${back}」から` }
            : pg;
      })
    : name !== '1章'
    ? pages
    : pages.map((pg, i) =>
        i === CHAPTER1_DEBATE.from
          ? { ...pg, label: `ゲームでは、ここからページ${CHAPTER1_DEBATE.to}まで討論`, note: '紙芝居ではなく、練習の討論「やにかわの推理」（1章のすぐあとの帯）で遊ぶ。ゲームは、ページ' + (CHAPTER1_DEBATE.to + 1) + 'から紙芝居にもどる' }
          : i === CHAPTER1_DEBATE.to
            ? { ...pg, label: 'ゲームでは、ここから紙芝居にもどる', note: '練習の討論「やにかわの推理」のあと' }
            : pg,
      );
// 12/23: 1章（ep1 のプロローグ）は金庫のあとに探索「自由行動」、2章（ep1 の1章）は離れのあとに探索「ミナトさがし」をはさむ。ページの番号は ep1.txt のままにして、しるしだけつける
const markExplore = (name: string, pages: CheckPage[]): CheckPage[] => {
  // 12/23: 1章は、20:30 にリビングを出たあとにも探索（控室で合鍵 → 離れ → 殺す場面）。ページ31 のあと
  const marks: [number, string][] =
    name === 'プロローグ'
      ? [
          [PROLOGUE_BEFORE.length - 1, '自由行動'],
          [PROLOGUE_BEFORE.length + DINNER_DEBATE_AT - 1, '小さな討論「にんじん消失事件」'],
          [PROLOGUE_BEFORE.length + PROLOGUE_NIGHT_AT - 1, '1章 20:30'],
        ]
      : name === '1章'
        ? [[CHAPTER1_SEARCH_BEFORE.length - 1, 'ミナトさがし']]
        : [];
  return pages.map((pg, i) => {
    const x = marks.find(([at]) => at === i)?.[1];
    const kind = x?.startsWith('小さな討論') ? x : `探索「${x}」`;
    return x ? { ...pg, label: pg.label ?? `ゲームでは、このあと${kind}`, note: pg.note ?? `このページのあと、${kind}（すぐあとの帯）。そのあと、次のページから紙芝居にもどる` } : pg;
  });
};
const STORY: Section[] = [{ name: '開幕', pages: parseScript(opening).prologue }, { name: 'プロローグ', pages: markExplore('プロローグ', SC.prologue) }, ...SC.chapters.map((c) => ({ name: c.title, pages: markExplore(c.title, markD0(c.title, courtPages(c.title, [...c.before, ...c.after]))) }))]
  .filter((s) => s.pages.length > 0)
  .map((s) => withRows({ kind: 'story' as const, part: '紙芝居', ...s }));

/** 探索（story/explore.txt）を、紙芝居と同じ形で。入り → 場所ごとに「会話と3択」→「当たり」「はずれ」「はずれ」 */
const DNAME: Record<string, string> = { kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' };
function exploreSection(x: ExploreId, after: string): StorySection {
  const name = EXPLORE_NAME[x];
  const pages: CheckPage[] = [];
  const add = (title: string, label: string, note?: string, ok?: number) =>
    exploreScene(title).forEach((pg, i) => pages.push({ ...pg, label: i === 0 ? label : undefined, note: i === 0 ? note : undefined, ok: pg.choices ? ok : undefined }));
  add(`${name} 入り`, '入り');
  const spots = SPOTS.filter((sp) => sp.x === x);
  for (const sp of spots) {
    const t = `${name} ${sp.place}`;
    // 自由行動・ミナトさがし（12/23）: 話すだけの場所・まだ行けない場所・当てると探索がおわる場所
    if (sp.sealed) continue;
    const who = (sp.people ?? []).map((p) => PNAME[p] ?? p).join('・');
    const open = sp.opens ? `。話すと、${sp.opens.map((id) => SPOTS.find((p) => p.id === id)?.place).join('と')}が地図に出る` : '';
    add(
      t,
      sp.place,
      sp.talk && sp.ends
        ? '選ぶと、この紙芝居のあと、探索がおわって、1章 ページ32「20:50 わたしは、リビングにもどった」へ'
        : sp.talk && !who
        ? `ひとりで行く（${sp.tag ?? ''}）。選択肢なし${sp.after ? `。${sp.after.map((id) => SPOTS.find((p) => p.id === id)?.place).join('・')}で全員と話すと、地図に出る` : ''}${open}`
        : sp.talk
        ? `${who}がいる。話すだけ（選択肢なし）${open}`
        : sp.ends
          ? `${who}が集まる。当たりで、そのまま紙芝居（1章 ページ30）へ`
          : sp.with
            ? `${DNAME[sp.with]}がついてくる。当たりなら、${DNAME[sp.with]}が「${ITEM_NAME[sp.item]}」を持つ`
            : sp.ok !== undefined
              ? `ひとりで行く。当たりで「${ITEM_NAME[sp.item]}」を持ち、${(sp.opens ?? []).map((id) => SPOTS.find((p) => p.id === id)?.place).join('と')}が地図に出る（はずれは選びなおせる）`
            : `ひとりで行く。選択肢なしで「${ITEM_NAME[sp.item]}」がわたしの手もとに入る`,
      sp.ok,
    );
    if (sp.talk || (!sp.with && !sp.ends && sp.ok === undefined)) continue;
    const choices = exploreScene(t).at(-1)?.choices ?? [];
    const wrong = [0, 1, 2].filter((i) => i !== sp.ok);
    if (!sp.ends) add(`${t} 気づいた`, `${sp.place}　当たり`, `「${choices[sp.ok!]}」を選んだとき`);
    add(`${t} だめ1`, `${sp.place}　はずれ`, `「${choices[wrong[0]]}」を選んだとき（手に入らない。回数が残れば、もう一度行ける）`);
    add(`${t} だめ2`, `${sp.place}　はずれ`, `「${choices[wrong[1]]}」を選んだとき（手に入らない。回数が残れば、もう一度行ける）`);
  }
  return withRows({
    kind: 'story' as const,
    part: '探索',
    name: x === 'kill' ? '1章 20:30' : name,
    pages,
    after,
    about:
      x === 'kill'
        ? `1章で、20:30 にリビングを出たあと（12/23 本人「行き先は自分の部屋 → 部屋で鍵を取る選択肢 → マップに離れへ行くが出てきて、選ぶとプロローグのシーン」「プロローグと途中で2回やる」。プロローグは探索なし）。回数の制限なし。2階の自分の控室で、持っていくものの3択（はずれても選びなおせる）。当たりで、1階に「離れ」が出る。離れを選ぶと、殺す場面（プロローグの場面から回想・選択肢をのぞいたもの。離れのドアはそのまま開けて入る）→ 1章 ページ32 へ`
        : x === 'free'
        ? `1章で、金庫にスマホを入れたあと、夕食（18時）までの自由な時間（12/23 本人「金庫開けた後は自由行動」）。地図で場所を選ぶと、そこにいる人と話す。選択肢なし・回数の制限なし。全員と話すと、厨房が出る（12/25 本人「全部回った後に料理作る」）。厨房で夕食の支度（皿に銀のふた）→ 地図の食堂の前に、やにかわが立つ（見るだけ。「どうしたんだろう」）→ 夕食へ（ep1 プロローグの夕食のページから。にんじん消失事件）。地下は出さない。場所: ${spots.map((sp) => sp.place).join('・')}`
        : x === 'search'
          ? `2章で、離れにミナトさんがいなかったあと（12/23 本人「そこも探索パートにして」）。回数の制限なし。玄関ホールのやにかわと話すと、厨房と地下が地図に出る。厨房で、入り口の3択（はずれても選びなおせる）。当たりで、そのまま紙芝居（1章 ページ30「厨房のすみの床に、四角いふたがあった」）。場所: ${spots.filter((sp) => !sp.sealed).map((sp) => sp.place).join('・')}`
          : `地図で場所を選ぶと、探偵がついてくる。紙芝居のあと、画面のまん中に、わたしが言うヒントの3択が出る。相手が自分で気づけるヒントなら、その探偵が手がかりを持つ（次の討論で、その人が気づける）。動ける回数は${MOVES[x]}回。場所: ${spots.map((sp) => sp.place).join('・')}`,
  });
}
const PNAME: Record<string, string> = { ...DNAME, yanikawa: 'やにかわ', kuroda: '黒田' };

/** ゲームの流れの順: 紙芝居の章のすぐあとに、その章を after にした探索・討論を入れる */
const EXTRA: Section[] = [exploreSection('free', 'プロローグ'), exploreSection('kill', 'プロローグ'), exploreSection('search', '1章'), exploreSection('x1', '2章 カフェ'), ...TEXT_SECTIONS.filter((t) => t.after === '2章 カフェ').map(withRows), exploreSection('x2', '2章 ケーキの箱'), ...TEXT_SECTIONS.filter((t) => t.after !== '2章 カフェ').map(withRows)];
const SECTIONS: Section[] = STORY.flatMap((st) => [st, ...EXTRA.filter((x) => x.after === st.name)]);

/** その行の声のファイル名。声をつけない行（コメント・効果音）は null。決め方は scripts/voice.mts と同じ */
function voiceOf(line: StoryLine): string | null {
  const who = line.who === undefined ? NARRATOR : line.who;
  return hasVoice(who) ? voiceKey(who, line.text) : null;
}
/** 声の作り方（story/spoken.json の1つぶん）を、読める形にする */
function howOf(how: string | undefined): { engine: string; sent: string } | null {
  if (!how) return null;
  try {
    const a = JSON.parse(how) as (string | number)[];
    if (a[0] === 'eleven') return { engine: `${ELEVEN_NAME[String(a[1])] ?? 'ElevenLabs'}（${a[2]}）`, sent: String(a[3]) };
    return { engine: `VOICEVOX: ${SPEAKERS[String(a[0])] ?? `話者${a[0]}`}`, sent: String(a[4]) };
  } catch {
    return null;
  }
}
/** 声が鳴らせるか。spoken は作った声の記録（まだ読めていないあいだは、一覧だけで決める） */
function voiceReady(key: string, spoken: Record<string, string> | null): boolean {
  return VOICES.has(key) && (!spoken || spoken[key] !== undefined);
}
/** 文字だけの行の、種類の名前 */
const KIND_NAME: Record<string, string> = { sys: '地の文', record: '記録', crack: 'くずれた', fx: '演出', item: '手がかり', inner: '心の声', cutin: 'カットイン' };
const textLabel = (l: TextLine) => (l.who && l.kind !== 'item' ? `${l.who}${l.kind === 'inner' ? '（心の声）' : ''}「${l.text}」` : `【${KIND_NAME[l.kind] ?? ''}${l.kind === 'item' ? ` ${l.who}` : ''}】${l.text}`);
/** その行の声のファイル名（声をつけない行は null） */
function keyAt(sec: Section, r: Row): string | null {
  return sec.kind === 'story' ? voiceOf(sec.pages[r.p].lines[r.l]) : sec.pages[r.p].lines[r.l].voice;
}
/** しるしをコピーするときの1行 */
function flagText(sec: Section, r: Row): string {
  if (sec.kind === 'text') return `${sec.name} ${sec.pages[r.p].label} ${textLabel(sec.pages[r.p].lines[r.l])}`;
  const page = sec.pages[r.p];
  return `${sec.name} ページ${r.p + 1}（${picLabel(page)}） ${lineLabel(page.lines[r.l])}`;
}
const picLabel = (p: StoryPage) => (p.img ? `絵 ${p.img}` : p.bg ? `背景 ${p.bg}` : p.tone === 'black' ? '黒い画面' : '絵の指定なし');
const lineLabel = (l: StoryLine) => (l.who === undefined ? `【中央】${l.text}` : l.who === '' ? `【効果音】${l.text}` : l.who === NARRATOR ? l.text : `${l.who}「${l.text}」`);
const flagId = (sec: string, p: number, l: number) => `${sec}:${p + 1}:${l + 1}`;
const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v));

function loadFlags(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(FLAG_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
/** URL の「#1章-13」から、開く場所を決める */
function fromHash(): { sec: number; cur: number } {
  const m = decodeURIComponent(location.hash.slice(1)).match(/^(.*)-(\d+)$/);
  const sec = m ? SECTIONS.findIndex((s) => s.name === m[1]) : -1;
  if (!m || sec < 0) return { sec: 0, cur: 0 };
  const cur = SECTIONS[sec].rows.findIndex((r) => r.p === Number(m[2]) - 1);
  return { sec, cur: Math.max(0, cur) };
}

/** ゲームと同じ見た目の画面。決まった大きさ（横 1280×720 / たて 390×844）で作って、枠に合わせて縮める */
function Screen({ page, lineIdx, tall }: { page: StoryPage; lineIdx: number; tall: boolean }) {
  const W = tall ? 390 : 1280;
  const H = tall ? 844 : 720;
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);
  const line = page.lines[lineIdx];
  const st = stageAt(page, lineIdx);
  const isComment = line.who === COMMENT;
  // コメントの行のあいだは、直前のセリフを出したままにする（ゲームと同じ）
  const shown = isComment ? [...page.lines.slice(0, lineIdx)].reverse().find((l) => l.who !== COMMENT) : line;
  const missing = [st.img, st.bg, ...st.sprites.map((sp) => `sprite/${sp.id}`)].filter((n): n is string => !!n && broken[n]);
  const someoneSpeaks = st.sprites.some((sp) => sp.speaking);
  const bad = (name: string) => () => setBroken((b) => ({ ...b, [name]: true }));
  // ゲームの文字の大きさは画面の幅で決まる（clamp と vw）。ここでは、作った大きさ（W）で計算しなおす
  const vw = W / 100;
  const style = {
    width: W,
    height: H,
    transform: `scale(${scale})`,
    '--ck-text': `${clamp(16.8, 2.4 * vw, 21.6)}px`,
    '--ck-big': `${clamp(25.6, 5 * vw, 48)}px`,
    '--ck-flow': `${clamp(16, 2.4 * vw, 24)}px`,
    '--ck-box-bottom': `${H * 0.05}px`,
  } as CSSProperties;
  return (
    <div ref={ref} className={`ck-screen ${tall ? 'tall' : ''}`} style={{ aspectRatio: `${W} / ${H}` }}>
      <div className={`ks ks-${page.tone ?? 'plain'}${page.title ? ' ks-titlepage' : ''}`} style={style}>
        {/* ゲーム（src/story/Kamishibai.tsx）と同じ形: 絵の場所 → 台座 → 会話の箱 → ふちの枠 */}
        <div className="ks-stage">
          <div className="ks-canvas">
            {st.img && !broken[st.img] && <img key={st.img} className="ks-img" src={`${IMG}${st.img}.jpg`} alt="" onError={bad(st.img)} />}
            {st.bg && !broken[st.bg] && <img key={st.bg} className="ks-img ks-bg" src={`${IMG}${st.bg}.jpg`} alt="" onError={bad(st.bg)} />}
            <div className="ks-sprites">
              {st.sprites
                .filter((sp) => !broken[`sprite/${sp.id}`])
                .map((sp) => (
                  <img key={sp.id.split('-')[0]} className={`ks-sprite ks-sprite-${sp.id} ks-sprite-${sp.id.split('-')[0]} pos-${sp.pos}${someoneSpeaks && !sp.speaking ? ' dim' : ''}${sp.speaking ? ' speaking' : ''}`} src={`${SPRITE}${sp.id}.webp`} alt="" onError={bad(`sprite/${sp.id}`)} />
                ))}
            </div>
            <div className="ks-tint" />
            {page.tone === 'live' && <div className="ks-live-badge">● LIVE</div>}
            {isComment && (
              <div className="ck-flows">
                {splitComments(line.text).map((t, i) => (
                  <div key={i} className="ck-flow" style={{ top: `${14 + i * 9}%`, right: `${4 + (i % 3) * 12}%` }}>
                    {toKanji(t)}
                  </div>
                ))}
              </div>
            )}
          </div>
          <EdgeBlur />
          {page.title && (
            <div className="ks-title">
              {page.lines.slice(0, lineIdx + 1).map((l, i) => (
                <div key={i} className={i === 0 ? 'big' : 'small'}>{toKanji(l.text)}</div>
              ))}
            </div>
          )}
        </div>
        <div className="ks-base">
          <div className="ks-bar">
            <span className="ks-hint">クリック / Enter で次へ</span>
            <span className="ks-credit">{VOICE_CREDIT}</span>
          </div>
        </div>
        {!page.title && shown ? (
          <div className={`ks-box ${shown.who === undefined || shown.who === NARRATOR ? 'narr' : ''}`}>
            {shown.who && shown.who !== NARRATOR ? <div className="ks-who">{shown.who}</div> : null}
            <span className="ks-tools">
              <span className="ks-tool"><IconLog /><span>ログ</span></span>
              <span className="ks-tool icon"><IconSound on /></span>
              <span className="ks-tool"><IconSkip /><span>スキップ</span></span>
            </span>
            <div className={`ks-text ${shown.who === '' ? 'sfx' : ''}`}>{toKanji(shown.text)}</div>
          </div>
        ) : null}
        <GameFrame />
        <BaseEmblem />
      </div>
      {missing.length > 0 && <div className="ck-miss">絵のファイルがない: {missing.join('、')}</div>}
    </div>
  );
}

/** 一覧の小さい絵。ゲームと同じ色（夜・回想など）をかける。下を暗くする影（.ks-tint）は、小さいと絵が見えなくなるので、かけない */
function Thumb({ page, same }: { page: StoryPage; same: boolean }) {
  const name = page.img ?? page.bg;
  const [bad, setBad] = useState(false);
  return (
    <div className={`ks ks-${page.tone ?? 'plain'} ck-thumb ${same ? 'same' : ''}`}>
      {name && !bad && <img className={`ks-img ${page.img ? '' : 'ks-bg'}`} loading="lazy" src={`${IMG}${name}.jpg`} alt="" onError={() => setBad(true)} />}
      {bad ? <span className="ck-thumb-note miss">絵がない</span> : !name ? <span className={`ck-thumb-note ${page.tone === 'black' ? '' : 'miss'}`}>{page.tone === 'black' ? '黒い画面' : '絵の指定なし'}</span> : null}
    </div>
  );
}

interface PageProps {
  sec: StorySection;
  p: number;
  /** このページの最初の行が、全体の何行目か */
  first: number;
  /** いま選んでいる行（このページに無ければ -1） */
  curL: number;
  flags: Record<string, string>;
  spoken: Record<string, string> | null;
  onPick: (cur: number) => void;
}
/** 一覧の1ページぶん。選んでいる行が変わったページだけ描きなおす */
const PageCard = memo(function PageCard({ sec, p, first, curL, flags, spoken, onPick }: PageProps) {
  const page = sec.pages[p];
  const prev = sec.pages[p - 1];
  const same = !!prev && (prev.img ?? prev.bg) === (page.img ?? page.bg) && prev.tone === page.tone;
  return (
    <section className={`ck-page ${curL >= 0 ? 'cur' : ''}`}>
      <Thumb page={page} same={same} />
      <div className="ck-body">
        {page.label && (
          <div className="ck-plabel">
            <b>{page.label}</b>
            {page.note && <small>{page.note}</small>}
          </div>
        )}
        <div className="ck-pid">
          ページ{p + 1}
          <span>
            {picLabel(page)}
            {page.stream ? ` ／ 配信 ${page.stream}` : ''}
            {page.tone ? ` ／ 色 ${page.tone}` : ''}
            {page.fx ? ` ／ 演出 ${page.fx}` : ''}
          </span>
        </div>
        {page.lines.map((l, i) => {
          const key = voiceOf(l);
          const todo = key !== null && !voiceReady(key, spoken);
          const kind = l.who === undefined ? 'center' : l.who === '' ? 'sfx' : l.who === NARRATOR ? 'narr' : l.who === COMMENT ? 'comment' : 'say';
          return (
            <button key={i} id={`r${first + i}`} className={`ck-line ${kind} ${i === curL ? 'cur' : ''} ${todo ? 'todo' : ''}`} onClick={() => onPick(first + i)}>
              {kind === 'say' || kind === 'comment' ? <span className="who">{l.who}</span> : kind === 'center' ? <span className="tag">中央</span> : kind === 'sfx' ? <span className="tag">効果音</span> : null}
              {/* 出すのは、ゲームと同じ漢字の文。もとの台本の文（声の名前になる文）は、マウスをのせると出る（12/22） */}
              <span className="tx" title={l.text}>{kind === 'say' || kind === 'comment' ? `「${toKanji(l.text)}」` : toKanji(l.text)}</span>
              {todo && <span className="badge">声がまだ無い</span>}
              {flags[flagId(sec.name, p, i)] !== undefined && <span className="flag">⚑</span>}
            </button>
          );
        })}
        {page.choices && (
          <div className="ck-choices">
            選択肢（画面のまん中に出る）:{' '}
            {page.choices.map((c, i) => (
              <span key={c} className={page.ok === i ? 'ok' : ''} title={c}>
                {i > 0 && ' ／ '}
                {page.ok === i ? `【当たり】${toKanji(c)}` : toKanji(c)}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
});

/** 赤い言葉（討論の会話）を、文の中で色づけする */
function RedText({ line }: { line: TextLine }) {
  if (!line.red || !line.text.includes(line.red.phrase)) return <span title={line.text}>{toKanji(line.text)}</span>;
  const [a, m, b] = splitKanji(line.text, line.red.phrase);
  return (
    <span title={line.text}>
      {a}
      <mark className={line.red.ok ? 'ok' : ''}>{m}</mark>
      {b}
    </span>
  );
}

/** 文字だけの行の、横につける札（種類・赤い言葉・立ち絵の差分） */
function Tags({ line }: { line: TextLine }) {
  return (
    <>
      {line.kind === 'inner' && <span className="tag">心の声</span>}
      {line.kind === 'cutin' && <span className="tag cut">カットイン</span>}
      {line.red && <span className={`tag red ${line.red.ok ? 'ok' : ''}`}>{line.red.ok ? '赤い言葉: 正解' : '赤い言葉: はずれ'}</span>}
      {line.face && <span className="tag face">立ち絵: {line.face}</span>}
    </>
  );
}

interface TextPageProps {
  sec: TextSec;
  p: number;
  first: number;
  curL: number;
  flags: Record<string, string>;
  spoken: Record<string, string> | null;
  onPick: (cur: number) => void;
}
/** 文字だけの一覧の1ページぶん（探索・討論） */
const TextPageCard = memo(function TextPageCard({ sec, p, first, curL, flags, spoken, onPick }: TextPageProps) {
  const page = sec.pages[p];
  return (
    <section className={`ck-page ck-tpage ${page.tone ?? ''} ${curL >= 0 ? 'cur' : ''}`}>
      <div className="ck-body">
        <div className="ck-pid">
          {page.tone && <b className={`ck-tone ${page.tone}`}>{page.tone === 'now' ? 'いまの文' : '案'}</b>}
          {page.label}
          {page.note && <span>{page.note}</span>}
        </div>
        {page.lines.map((l, i) => {
          const todo = l.voice !== null && !voiceReady(l.voice, spoken);
          const kind = l.kind === 'say' || l.kind === 'cutin' ? 'say' : l.kind === 'inner' ? 'say inner' : l.kind === 'item' ? 'item' : 'narr';
          return (
            <button key={i} id={`r${first + i}`} className={`ck-line ${kind} ${l.kind === 'fx' ? 'fx' : ''} ${i === curL ? 'cur' : ''} ${todo ? 'todo' : ''}`} onClick={() => onPick(first + i)}>
              {l.who && l.kind !== 'item' ? <span className="who">{l.who}</span> : <span className="tag">{KIND_NAME[l.kind] ?? '地の文'}</span>}
              <span className="tx">
                {l.kind === 'item' && <b className="item-name">{l.who}　</b>}
                {l.who && l.kind !== 'item' ? '「' : ''}
                <RedText line={l} />
                {l.who && l.kind !== 'item' ? '」' : ''}
                <Tags line={l} />
              </span>
              {todo && <span className="badge">声がまだ無い</span>}
              {flags[flagId(sec.name, p, i)] !== undefined && <span className="flag">⚑</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
});

/** 文字だけの部分の、左の大きい表示（いま選んでいる行） */
function TextScreen({ sec, p, l }: { sec: TextSec; p: number; l: number }) {
  const page = sec.pages[p];
  const line = page.lines[l];
  return (
    <div className="ck-tscreen">
      <div className="ck-tscreen-where">
        {sec.name} ／ {page.label}
      </div>
      <div className={`ck-tscreen-body k-${line.kind}`}>
        {line.who && line.kind !== 'item' ? <div className="ck-tscreen-who">{line.who}{line.kind === 'inner' ? '（心の声）' : ''}</div> : <div className="ck-tscreen-kind">{KIND_NAME[line.kind] ?? '地の文'}{line.kind === 'item' ? `　${line.who}` : ''}</div>}
        <div className="ck-tscreen-text">
          <RedText line={line} />
        </div>
        <div className="ck-tscreen-tags">
          <Tags line={line} />
        </div>
        {line.comments && line.comments.length > 0 && <div className="ck-tscreen-cm">コメント: {line.comments.join('　／　')}</div>}
      </div>
    </div>
  );
}

function App() {
  const [pos, setPos] = useState(() => ({ ...fromHash(), sound: false, tick: 0 }));
  const [auto, setAutoState] = useState(false);
  const [rate, setRate] = useState(1);
  const [tall, setTall] = useState(false);
  const [spoken, setSpoken] = useState<Record<string, string> | null>(null);
  const [flags, setFlags] = useState<Record<string, string>>(loadFlags);
  const [copied, setCopied] = useState(false);
  const autoRef = useRef(false);
  const rateRef = useRef(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastPage = useRef('');
  // 上の帯の高さ（左の画面を、帯のすぐ下に止めるため。帯は、組によって1〜2段になる）
  const topRef = useRef<HTMLElement>(null);
  const [topH, setTopH] = useState(62);
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTopH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const setAuto = (v: boolean) => {
    autoRef.current = v;
    setAutoState(v);
  };

  const sec = SECTIONS[pos.sec];
  const row = sec.rows[pos.cur];
  // 紙芝居のときだけ（絵・効果音・会話の箱があるのは、紙芝居だけ）
  const story = sec.kind === 'story' ? { page: sec.pages[row.p], line: sec.pages[row.p].lines[row.l] } : null;

  // 声の作り方の記録（どの声で、どんな文を読ませたか）
  useEffect(() => {
    fetch('/story/spoken.json', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: Record<string, string>) => setSpoken(d))
      .catch(() => setSpoken(null));
  }, []);

  // 選んだ行の声を鳴らす。続けて再生のときは、終わったら次の行へ
  useEffect(() => {
    history.replaceState(null, '', `#${encodeURIComponent(sec.name)}-${row.p + 1}`);
    if (!pos.sound) return;
    let alive = true;
    let timer = 0;
    const sounds: HTMLAudioElement[] = [];
    const play = (src: string, volume: number) => {
      const a = new Audio(src);
      a.volume = volume;
      a.play().catch(() => {});
      sounds.push(a);
      return a;
    };
    const next = (ms: number) => {
      if (!autoRef.current) return;
      timer = window.setTimeout(() => {
        if (!alive) return;
        if (pos.cur + 1 < sec.rows.length) setPos((x) => ({ ...x, cur: x.cur + 1, sound: true, tick: x.tick + 1 }));
        else setAuto(false);
      }, ms / rateRef.current);
    };
    // ページに入ったときの音と、【効果音】の行の音（ゲームと同じ）
    const pageKey = `${pos.sec}:${row.p}`;
    if (story && lastPage.current !== pageKey) for (const k of pageSfx(story.page)) play(`${SFX}${k}.mp3`, SFX_VOLUME);
    lastPage.current = pageKey;
    // 【音】の行（文は出さずに、次の行といっしょに鳴らす）も、ゲームと同じに鳴らす
    if (story && (story.line.who === '' || story.line.sfx)) {
      const k = sfxFor(story.line.sfx ?? story.line.text);
      if (k) play(`${SFX}${k}.mp3`, SFX_VOLUME);
    }
    const key = keyAt(sec, row);
    if (key && VOICES.has(key)) {
      const a = play(`${VOICE}${key}.mp3`, 1);
      a.playbackRate = rateRef.current;
      a.onended = () => next(GAP_MS);
      a.onerror = () => next(NO_VOICE_MS);
      audioRef.current = a;
    } else next(story?.line.who === COMMENT ? COMMENT_MS : NO_VOICE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
      for (const a of sounds) a.pause();
    };
  }, [pos]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    rateRef.current = rate;
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate]);

  // 選んだ行が見えるところまで、一覧を動かす
  useEffect(() => {
    // 開いたときと、続けて再生のときは、まん中に。クリックや ↑↓ のときは、見えていれば動かさない
    document.getElementById(`r${pos.cur}`)?.scrollIntoView({ block: auto || pos.tick === 0 ? 'center' : 'nearest', behavior: pos.tick === 0 ? 'auto' : 'smooth' });
  }, [pos.sec, pos.cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (cur: number) => setPos((x) => ({ ...x, cur, sound: true, tick: x.tick + 1 }));
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const onPick = useRef((cur: number) => pickRef.current(cur)).current;
  const step = (d: number) => setPos((x) => ({ ...x, cur: clamp(0, x.cur + d, SECTIONS[x.sec].rows.length - 1), sound: true, tick: x.tick + 1 }));
  const toggleAuto = () => {
    const v = !autoRef.current;
    setAuto(v);
    // 止めるときは、鳴っている声も止める
    setPos((x) => ({ ...x, sound: v, tick: x.tick + 1 }));
  };
  const openSection = (i: number) => {
    setAuto(false);
    setPos((x) => ({ sec: i, cur: 0, sound: false, tick: x.tick + 1 }));
    window.scrollTo({ top: 0 });
  };

  // ---- しるし（気になる行。あとでまとめてコピーして、直す人に渡す）
  const curFlag = flagId(sec.name, row.p, row.l);
  const saveFlags = (f: Record<string, string>) => {
    setFlags(f);
    try {
      localStorage.setItem(FLAG_KEY, JSON.stringify(f));
    } catch {
      /* 保存できなくてもよい */
    }
  };
  const toggleFlag = () => {
    const f = { ...flags };
    if (f[curFlag] !== undefined) delete f[curFlag];
    else f[curFlag] = flagText(sec, row);
    saveFlags(f);
  };
  const flagCount = Object.keys(flags).length;
  const copyFlags = () => {
    // 台本の順にならべる（台本が変わって場所が無くなったしるしは、うしろに足す）
    const inOrder = SECTIONS.flatMap((s: Section) => s.rows.map((r) => flagId(s.name, r.p, r.l))).filter((id) => flags[id] !== undefined);
    const rest = Object.keys(flags).filter((id) => !inOrder.includes(id));
    void navigator.clipboard.writeText([...inOrder, ...rest].map((id) => flags[id]).join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  // ---- キーボード: Space = 続けて再生／止める、↑↓ = 前後の行、F = しるし
  const keyRef = useRef({ toggleAuto, step, toggleFlag });
  keyRef.current = { toggleAuto, step, toggleFlag };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = keyRef.current;
      const act = e.key === ' ' ? k.toggleAuto : e.key === 'ArrowDown' ? () => k.step(1) : e.key === 'ArrowUp' ? () => k.step(-1) : e.key === 'f' || e.key === 'F' ? k.toggleFlag : null;
      if (!act) return;
      e.preventDefault();
      // ボタンにフォーカスが残っていると、Space でそのボタンも押されてしまう
      (document.activeElement as HTMLElement | null)?.blur?.();
      act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 声がまだ無い行（台本を直したあと、声を作っていないとき）
  const todos = useMemo(() => sec.rows.map((r, i) => ({ i, key: keyAt(sec, r) })).filter((x) => x.key !== null && !voiceReady(x.key, spoken)).map((x) => x.i), [sec, spoken]);
  const firsts = useMemo(() => {
    let n = 0;
    return (sec.pages as { lines: unknown[] }[]).map((pg) => {
      const f = n;
      n += pg.lines.length;
      return f;
    });
  }, [sec]);

  const key = keyAt(sec, row);
  const how = key ? howOf(spoken?.[key]) : null;
  const sfxName = story?.line.who === '' || story?.line.sfx ? sfxFor(story.line.sfx ?? story.line.text) : undefined;
  return (
    <div className="ck" style={{ ['--top' as string]: `${topH}px` }}>
      <header className="ck-top" ref={topRef}>
        <h1>台本・絵・声の確認</h1>
        <span className="ck-legend">
          <i className="p-紙芝居">紙芝居</i>
          <i className="p-探索">探索</i>
          <i className="p-討論">討論</i>
        </span>
        {todos.length > 0 && (
          <button className="ck-todo" onClick={() => pick(todos.find((i) => i > pos.cur) ?? todos[0])}>
            声がまだ無い行 {todos.length} ▶
          </button>
        )}
        {/* ゲームの流れの順に、全部ならべる */}
        <nav className="ck-flow-nav">
          {SECTIONS.map((s, i) => (
            <button key={s.name} className={`p-${s.part} ${i === pos.sec ? 'on' : ''}`} onClick={() => openSection(i)} title={s.kind === 'text' ? s.about : undefined}>
              {s.name}
              <small>{s.pages.length}</small>
            </button>
          ))}
        </nav>
      </header>

      <main className="ck-main">
        <aside className="ck-stage">
          {story ? <Screen page={story.page} lineIdx={row.l} tall={tall} /> : sec.kind === 'text' && <TextScreen sec={sec} p={row.p} l={row.l} />}
          <div className="ck-ctl">
            <button className={`ck-play ${auto ? 'on' : ''}`} onClick={toggleAuto}>
              {auto ? '■ 止める' : '▶ 続けて再生'}
            </button>
            <button onClick={() => step(-1)}>↑ 前</button>
            <button onClick={() => step(1)}>↓ 次</button>
            <button onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}>速さ ×{rate}</button>
            {story && (
              <button className={tall ? 'on' : ''} onClick={() => setTall(!tall)}>
                スマホのたて画面
              </button>
            )}
            <button className={flags[curFlag] !== undefined ? 'on' : ''} onClick={toggleFlag}>
              ⚑ しるし
            </button>
          </div>
          <dl className="ck-info">
            <dt>場所</dt>
            <dd>
              {story ? (
                <>
                  {sec.name} ページ{row.p + 1} ／ {picLabel(story.page)}
                  {story.page.tone ? ` ／ 色 ${story.page.tone}` : ''}
                  {story.page.fx ? ` ／ 演出 ${story.page.fx}` : ''}
                </>
              ) : (
                `${sec.name} ／ ${sec.kind === 'text' ? sec.pages[row.p].label : ''}`
              )}
            </dd>
            <dt>声</dt>
            <dd className={key && !voiceReady(key, spoken) ? 'miss' : ''}>
              {key === null
                ? story?.line.who === COMMENT
                  ? 'なし（コメントは、画面を流れるだけ）'
                  : sfxName
                    ? `なし（効果音 ${sfxName}.mp3 が鳴る）`
                    : 'なし'
                : !voiceReady(key, spoken)
                  ? 'まだ作っていない（scripts/voice.mts を動かすと作る）'
                  : (how?.engine ?? '（作り方の記録を読みこみ中）')}
            </dd>
            {key && how && (
              <>
                <dt>読ませた文</dt>
                <dd>{how.sent}</dd>
              </>
            )}
          </dl>
          <p className="ck-hint">行をクリックすると、その行の声が鳴る。Space = 続けて再生／止める、↑↓ = 前後の行、F = しるし。</p>
        </aside>

        <div className="ck-list">
          {sec.about && <p className="ck-about">{sec.about}</p>}
          {sec.kind === 'story'
            ? sec.pages.map((_, p) => <PageCard key={`${sec.name}-${p}`} sec={sec} p={p} first={firsts[p]} curL={row.p === p ? row.l : -1} flags={flags} spoken={spoken} onPick={onPick} />)
            : sec.pages.map((_, p) => <TextPageCard key={`${sec.name}-${p}`} sec={sec} p={p} first={firsts[p]} curL={row.p === p ? row.l : -1} flags={flags} spoken={spoken} onPick={onPick} />)}
        </div>
      </main>

      {flagCount > 0 && (
        <div className="ck-flags">
          ⚑ しるし {flagCount}件
          <button onClick={copyFlags}>{copied ? 'コピーした' : 'まとめてコピー'}</button>
          <button
            onClick={() => {
              if (window.confirm(`しるし ${flagCount}件を、全部はずす？`)) saveFlags({});
            }}
          >
            全部はずす
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
