import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ELEVEN, VOICE_CAST } from '../../harness.config.mts';
import { CAST, sampleFile, type CastMember } from './cast';
import { SCENES, sceneFile, sceneVoice, type Scene } from './scenes';
import speakers from './speakers.json';
import './cast.css';

const BASE = import.meta.env.BASE_URL;
const NAMES = speakers as Record<string, string>;

function Card({ c, play, playing }: { c: CastMember; play: (f: string) => void; playing: string }) {
  // VOICEVOX の配役が無い人（ゲームにまだ出ない人）は、ElevenLabs の声だけ出す
  const cur: number | undefined = VOICE_CAST[c.name]?.speaker;
  const voices: (number | string)[] = [...(c.eleven ?? []).map((e) => `el-${e.voiceId}`), ...(cur === undefined ? [] : [cur]), ...c.tries.filter((t) => t !== cur)];
  const elName = (v: number | string) => c.eleven?.find((e) => `el-${e.voiceId}` === v)?.name;
  // ゲームで使っている声。ElevenLabs の人（harness.config.mts の ELEVEN）は、その声。ほかは VOICEVOX の配役
  const now: number | string | undefined = ELEVEN[c.name] ? `el-${ELEVEN[c.name].voiceId}` : cur;
  const [noImg, setNoImg] = useState(false);
  return (
    <article className="cc">
      <div className="cc-img">
        {noImg ? <div className="cc-noimg">絵はまだ</div> : <img src={`${BASE}cast/${c.id}.jpg`} alt={c.name} onError={() => setNoImg(true)} />}
      </div>
      <div className="cc-body">
        <div className="cc-role">{c.role}</div>
        <h2>
          {c.name}
          <span className="cc-kana">{c.kana}</span>
        </h2>
        <div className="cc-profile">{c.profile}</div>
        <p className="cc-look">{c.look}</p>
        <ol className="cc-lines">
          {c.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ol>
        <div className="cc-voices">
          {voices.map((v) => (
            <div key={v} className={`cc-voice${v === now ? ' now' : ''}`}>
              <span className="cc-vname">
                {elName(v) ?? NAMES[v] ?? `#${v}`}
                {v === now && <b>いまの声</b>}
              </span>
              <span className="cc-btns">
                {c.lines.map((l, i) => {
                  const f = sampleFile(c.id, v, l);
                  return (
                    <button key={l} className={playing === f ? 'on' : ''} onClick={() => play(f)} aria-label={`${elName(v) ?? NAMES[v]} ${i + 1}`}>
                      ▶ {i + 1}
                    </button>
                  );
                })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function SceneCard({ s, play, playAll, playing }: { s: Scene; play: (f: string) => void; playAll: (fs: string[]) => void; playing: string }) {
  const files = s.lines.map(sceneFile);
  return (
    <section className="sc">
      <div className="sc-head">
        <div>
          <h2>{s.title}</h2>
          <p>{s.note}</p>
        </div>
        <button className="sc-all" onClick={() => playAll(files)}>
          ▶ まとめて再生
        </button>
      </div>
      <ol className="sc-lines">
        {s.lines.map((l, i) => {
          const v = sceneVoice(l);
          return (
            <li key={i} className={playing === files[i] ? 'on' : ''} onClick={() => play(files[i])}>
              <span className="sc-who">{l.who}</span>
              <span className="sc-text">
                「{l.text}」
                {l.acting && <small>{(l.acting.match(/\[[^\]]+\]/g) ?? []).join(' ')}</small>}
              </span>
              <span className="sc-voice">{'el' in v ? v.name : NAMES[v.vv] ?? `#${v.vv}`}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CastPage() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState('');
  // つづけて再生する（1本だけなら配列に1つ）
  const playAll = (fs: string[]) => {
    audio.current?.pause();
    const [f, ...rest] = fs;
    if (!f) return setPlaying('');
    const a = new Audio(`${BASE}cast/voice/${f}`);
    audio.current = a;
    setPlaying(f);
    a.onended = () => playAll(rest);
    void a.play();
  };
  const play = (f: string) => playAll([f]);
  return (
    <main className="cast">
      <header>
        <h1>名探偵の育てかた　キャラ紹介</h1>
        <p>見た目と声のサンプル。▶の数字は、上のセリフの番号。</p>
      </header>
      {SCENES.map((s) => (
        <SceneCard key={s.id} s={s} play={play} playAll={playAll} playing={playing} />
      ))}
      <div className="cast-grid">
        {CAST.map((c) => (
          <Card key={c.id} c={c} play={play} playing={playing} />
        ))}
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CastPage />
  </StrictMode>,
);
