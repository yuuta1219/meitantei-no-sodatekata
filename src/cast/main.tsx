import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VOICE_CAST } from '../../harness.config.mts';
import { CAST, sampleFile, type CastMember } from './cast';
import speakers from './speakers.json';
import './cast.css';

const BASE = import.meta.env.BASE_URL;
const NAMES = speakers as Record<string, string>;

function Card({ c, play, playing }: { c: CastMember; play: (f: string) => void; playing: string }) {
  const cur = VOICE_CAST[c.name].speaker;
  const voices: (number | string)[] = [...(c.eleven ?? []).map((e) => `el-${e.voiceId}`), cur, ...c.tries.filter((t) => t !== cur)];
  const elName = (v: number | string) => c.eleven?.find((e) => `el-${e.voiceId}` === v)?.name;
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
            <div key={v} className={`cc-voice${v === cur ? ' now' : ''}`}>
              <span className="cc-vname">
                {elName(v) ?? NAMES[v] ?? `#${v}`}
                {v === cur && <b>いまの声</b>}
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

function CastPage() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState('');
  const play = (f: string) => {
    audio.current?.pause();
    const a = new Audio(`${BASE}cast/voice/${f}`);
    audio.current = a;
    setPlaying(f);
    a.onended = () => setPlaying('');
    void a.play();
  };
  return (
    <main className="cast">
      <header>
        <h1>名探偵の育て方　キャラ紹介</h1>
        <p>見た目と声のサンプル。▶の数字は、上のセリフの番号。</p>
      </header>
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
