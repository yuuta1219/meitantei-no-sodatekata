/**
 * どの画面でも使えるパネル（12/22 本人「右下に、どの画面でも常に音量とか BGM 音量とかいじれるやつ」「オートとかセーブとか入れるならフッターを」）。
 * - 設定（全体・BGM・声・効果音の音量、音を止める、文字の速さ、オートの待ち時間）
 * - セーブ／ロード（10個のスロット。src/game/saves.ts）
 * - ログ（章ごと。src/story/history.ts）
 * - メモ（人物と、手に入れた手がかり）
 * 紙芝居の画面は、下のフッター（Kamishibai.tsx）から開く。紙芝居の無い画面（タイトル・探索の地図・討論など）は、右下の SystemBar から開く。
 */
import { useEffect, useRef, useState } from 'react';
import { Panel, LogLine } from './Frame';
import { SPEEDS, TEXT_NAME, openPanel, setSettings, speedLabel, speedNow, useSettings, usePanel, type PanelName, type TextSpeed } from './settings';
import { SpeedButton } from './SpeedButton';
import { SLOTS, currentWhere, useSlots, writeSlot, type SaveBase, type SaveData } from '../game/saves';
import { lastChapter, useLog } from '../story/history';
import { ITEM_NAME, SPOTS, type ExploreState, type Holder } from '../game/explore';
import { uiSound } from './uiSound';
import { toKanji } from '../story/kanji';
import { VOICE_CREDIT } from '../story/credit';

const PUB = '../';

/** 人物メモ（プロローグで本人たちが話したことだけ。ネタバレは書かない） */
const PEOPLE: { id: string; name: string; role: string; text: string }[] = [
  { id: 'himuro', name: '氷室', role: 'わたし／ミナトのスタッフ', text: 'ミナトの会社のスタッフ。カメラも編集も、ひとりでこなす。今回、島に来たスタッフは、わたしだけ。このゲームの「わたし」。' },
  { id: 'minato', name: 'ミナト', role: '大物YouTuber・この企画の主催', text: '「無人島スマホ断ち、1億円チャレンジ」の主催。1週間スマホなしで過ごせたら、1億円。' },
  { id: 'yanikawa', name: 'やにかわ', role: '自称・名探偵', text: '白くて丸い、うさぎのような生き物。ミナトの「ガチアンチ」で、アンチ動画だけ100万再生（ほかの動画は3桁）。タバコが手ばなせない。' },
  { id: 'kuroda', name: '黒田', role: '議員', text: '「若いやつらに顔を売る」ために来た議員。55歳（見た目は若い）。口が悪い。' },
  { id: 'tsukishiro', name: '月城', role: '暴露系インフルエンサー', text: '人の秘密を暴露する配信者。「ネタさがし」で来た。いつも黒い手帳を持っている。' },
  { id: 'kamishiro', name: '雨宮', role: '実験系YouTuber', text: '「仮面の実験お兄さん」。登録者30万人で、見ているのはほとんど小学生（「数字」＝再生数・登録者数）。子ども向けは広告が入りにくく、学費のために来た。仮面は取らない。' },
  { id: 'kiryu', name: '霧生', role: '占い系インフルエンサー', text: 'タロット占いの配信者。視聴者が減ってきたので、話題がほしくて来た。' },
];
const HOLDER: Record<Holder, string> = { himuro: '氷室（わたし）', kiryu: '霧生', kamishiro: '雨宮', tsukishiro: '月城' };

const fmt = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

// ---------------------------------------------------------------- 右下のボタン（紙芝居の無い画面）
export function SystemBar({ save }: { save: boolean }) {
  const b = (p: PanelName, label: string) => (
    <button type="button" className="sys-btn" onClick={() => openPanel(p)}>
      {label}
    </button>
  );
  return (
    <nav className="sys-bar" aria-label="メニュー" onClick={(e) => e.stopPropagation()}>
      {/* 速さ（討論・探索の地図など。12/23 本人） */}
      <SpeedButton className="sys-btn sys-speed" />
      {save && b('memo', 'メモ')}
      {save && b('save', 'セーブ')}
      {b('load', 'ロード')}
      {b('settings', '設定')}
    </nav>
  );
}

// ---------------------------------------------------------------- パネル
export function SystemHost({ base, inGame, onLoad }: { base: () => SaveBase; inGame: boolean; onLoad: (s: SaveData) => void }) {
  const panel = usePanel();
  const close = () => openPanel(null);
  if (!panel) return null;
  return (
    <div className="sys-layer">
      {panel === 'settings' ? (
        <SettingsPanel onClose={close} />
      ) : panel === 'log' ? (
        <LogPanel onClose={close} />
      ) : panel === 'memo' ? (
        <MemoPanel base={base} onClose={close} />
      ) : (
        <SlotPanel mode={panel} base={base} inGame={inGame} onLoad={onLoad} onClose={close} />
      )}
    </div>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="sys-row">
      <span className="sys-label">{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <span className="sys-val">{Math.round(value * 100)}</span>
    </label>
  );
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  void s.speed;
  return (
    <Panel title="設定" sub="音と文字" onClose={onClose}>
      <div className="sys-body">
        <Slider label="全体" value={s.master} onChange={(master) => setSettings({ master })} />
        <Slider label="BGM" value={s.bgm} onChange={(bgm) => setSettings({ bgm })} />
        <Slider label="声" value={s.voice} onChange={(voice) => setSettings({ voice })} />
        <Slider label="効果音" value={s.sfx} onChange={(sfx) => setSettings({ sfx })} />
        <label className="sys-row sys-check">
          <span className="sys-label">音を止める</span>
          <input type="checkbox" checked={s.mute} onChange={(e) => setSettings({ mute: e.target.checked })} />
        </label>
        <div className="sys-row">
          <span className="sys-label">文字の速さ</span>
          <span className="sys-seg">
            {(Object.keys(TEXT_NAME) as TextSpeed[]).map((k) => (
              <button type="button" key={k} className={s.text === k ? 'on' : ''} data-sfx="toggle" onClick={() => setSettings({ text: k })}>
                {TEXT_NAME[k]}
              </button>
            ))}
          </span>
        </div>
        <div className="sys-row">
          <span className="sys-label">速さ</span>
          <span className="sys-seg">
            {SPEEDS.map((k) => (
              <button type="button" key={k} className={speedNow() === k ? 'on' : ''} data-sfx="toggle" onClick={() => setSettings({ speed: k })}>
                {speedLabel(k)}
              </button>
            ))}
          </span>
        </div>
        <label className="sys-row">
          <span className="sys-label">オートの間</span>
          <input type="range" min={0.3} max={4} step={0.1} value={s.autoWait} onChange={(e) => setSettings({ autoWait: Number(e.target.value) })} />
          <span className="sys-val">{s.autoWait.toFixed(1)}秒</span>
        </label>
        <p className="sys-note">オートは、紙芝居の下の「オート」で入れる・切る（声が終わって、この秒数たったら次へ）。速さは、紙芝居・討論・探索の、声・文字・待ち・場面の切りかえにかかる（BGM と効果音はそのまま）。</p>
        {/* クレジット（12/23 夜 本人「左下の音声の何使ってますよは消して」で、紙芝居の左下から移した。VOICEVOX の規約で、ゲームの中にも書く。紹介ページにもある） */}
        <div className="sys-credit">
          <b>クレジット</b>
          <p>{VOICE_CREDIT}</p>
          <p>効果音: 効果音ラボ</p>
        </div>
      </div>
    </Panel>
  );
}

function SlotPanel({ mode, base, inGame, onLoad, onClose }: { mode: 'save' | 'load'; base: () => SaveBase; inGame: boolean; onLoad: (s: SaveData) => void; onClose: () => void }) {
  const slots = useSlots();
  /** 上書き・ロードの確かめ（押したスロットの番号） */
  const [ask, setAsk] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const where = mode === 'save' ? currentWhere() : null;
  const doSave = (i: number) => {
    if (!where) return;
    const ok = writeSlot(i, { ...base(), ...where, at: Date.now() });
    uiSound(ok ? 'save' : 'buzz');
    setMsg(ok ? `${i + 1}番にセーブした` : 'セーブできなかった（ブラウザの保存領域がいっぱい）');
    setAsk(null);
  };
  const pick = (i: number) => {
    const s = slots[i];
    if (mode === 'save') {
      if (s && ask !== i) return setAsk(i);
      return doSave(i);
    }
    if (!s) return;
    if (inGame && ask !== i) return setAsk(i);
    uiSound('save');
    onClose();
    onLoad(s);
  };
  return (
    <Panel title={mode === 'save' ? 'セーブ' : 'ロード'} sub={mode === 'save' ? (where ? `今の場所: ${where.where}` : 'ここではセーブできません') : 'どこから再開する？'} wide onClose={onClose}>
      <div className="sys-slots">
        {Array.from({ length: SLOTS }, (_, i) => {
          const s = slots[i];
          const disabled = mode === 'save' ? !where : !s;
          return (
            <button type="button" key={i} className={`sys-slot${s ? '' : ' empty'}${ask === i ? ' ask' : ''}`} disabled={disabled} onClick={() => pick(i)}>
              <b className="sys-slot-n">{i + 1}</b>
              {s ? (
                <span className="sys-slot-body">
                  <span className="sys-slot-where">{toKanji(s.where)}</span>
                  {s.text && <small className="sys-slot-text">{toKanji(s.text)}</small>}
                  <small className="sys-slot-at">{fmt(s.at)}</small>
                </span>
              ) : (
                <span className="sys-slot-body">
                  <span className="sys-slot-where">（空き）</span>
                </span>
              )}
              {ask === i && <em className="sys-slot-ask">{mode === 'save' ? 'もう一度押すと上書き' : 'もう一度押すとロード（今の進み具合は、残していなければ消えます）'}</em>}
            </button>
          );
        })}
      </div>
      {msg && <p className="sys-msg">{msg}</p>}
    </Panel>
  );
}

function LogPanel({ onClose }: { onClose: () => void }) {
  const log = useLog();
  const [sel, setSel] = useState(() => {
    const i = log.findIndex((c) => c.name === lastChapter());
    return i >= 0 ? i : log.length - 1;
  });
  const end = useRef<HTMLDivElement>(null);
  // 中かっこで包む（新しい Chrome の scrollIntoView は Promise を返すので、そのまま返すと React が「片づけの関数ではない」と落ちる）
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [sel]);
  const ch = log[sel];
  return (
    <Panel title="これまでの会話" sub="ログ" wide onClose={onClose}>
      {log.length === 0 ? (
        <p className="sys-note">まだ、何も読んでいない。</p>
      ) : (
        <>
          <div className="sys-tabs">
            {log.map((c, i) => (
              <button type="button" key={i} className={i === sel ? 'on' : ''} data-sfx="toggle" onClick={() => setSel(i)}>
                {toKanji(c.name)}
              </button>
            ))}
          </div>
          <div className="hub-log sys-log">
            {ch?.lines.map((l, i) => (
              <LogLine key={i} l={l} />
            ))}
            <div ref={end} />
          </div>
        </>
      )}
    </Panel>
  );
}

function MemoPanel({ base, onClose }: { base: () => SaveBase; onClose: () => void }) {
  const [tab, setTab] = useState<'people' | 'clues'>('people');
  const b = base();
  const here = currentWhere()?.explore;
  const states = [b.x1, b.x2, here].filter(Boolean) as ExploreState[];
  const got = Object.assign({}, ...states.map((s) => s.got)) as Record<string, Holder>;
  const clues = SPOTS.filter((sp) => got[sp.item] !== undefined);
  return (
    <Panel title="メモ" sub={tab === 'people' ? '人物' : '手がかり'} wide onClose={onClose}>
      <div className="sys-tabs">
        <button type="button" className={tab === 'people' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('people')}>
          人物
        </button>
        <button type="button" className={tab === 'clues' ? 'on' : ''} data-sfx="toggle" onClick={() => setTab('clues')}>
          手がかり
        </button>
      </div>
      {tab === 'people' ? (
        <ul className="sys-people">
          {PEOPLE.map((p) => (
            <li key={p.id}>
              <img src={`${PUB}sprite/${p.id}.webp`} alt="" />
              <div>
                <b>{p.name}</b>
                <small>{toKanji(p.role)}</small>
                <p>{toKanji(p.text)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : clues.length === 0 ? (
        <p className="sys-note">まだ、手がかりはない。探索で、探偵に気づいてもらうと、ここにたまる。</p>
      ) : (
        <ul className="sys-clues">
          {clues.map((sp) => (
            <li key={sp.id}>
              <b>{toKanji(ITEM_NAME[sp.item])}</b>
              <small>
                {sp.x === 'x1' ? '探索1' : '探索2'}・{toKanji(sp.place)} ／ 持っている人: {toKanji(HOLDER[got[sp.item]])}
              </small>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
