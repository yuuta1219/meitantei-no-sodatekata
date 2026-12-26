/**
 * 台本のセリフを VOICEVOX で音声にする（harness.config.mts の ELEVEN に書いた人だけ ElevenLabs）。
 *   1. VOICEVOX エンジンを起動しておく（harness.config.mts の voice.engineDir）
 *   2. node --experimental-strip-types scripts/voice.mts
 *   （SKIP_ELEVEN=1 をつけると、ElevenLabs のセリフは作らない。VOICEVOX のぶんだけ作る）
 * すでにあるセリフは作り直さない。読みの直し（speakable）や配役を変えたセリフだけ作り直す。
 * 台本から消えたセリフの音声は消す。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CONFIG, ELEVEN, VOICE_CAST, elevenText, hasVoice, speakable, speakerFor } from '../harness.config.mts';
import { allPages, parseScript, voiceKey } from './lib/story.mts';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, CONFIG.voice.outDir);
const URL_BASE = process.env.VOICEVOX_URL ?? CONFIG.voice.engineUrl;

// ElevenLabs の API キー（.env から読む）と、演技のタグ
if (!process.env.ELEVENLABS_API_KEY && existsSync(join(ROOT, '.env'))) {
  const m = readFileSync(join(ROOT, '.env'), 'utf8').match(/^ELEVENLABS_API_KEY=(.+)$/m);
  if (m) process.env.ELEVENLABS_API_KEY = m[1].trim().replace(/^["']|["']$/g, '');
}
const ACTING_FILE = join(ROOT, 'story/acting.json');
const ACTING: Record<string, string> = existsSync(ACTING_FILE) ? JSON.parse(readFileSync(ACTING_FILE, 'utf8')) : {};

/** ElevenLabs で1本作って mp3 のバイト列を返す */
async function eleven(e: { voiceId: string; model?: string }, who: string, text: string): Promise<Buffer> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error(`${who} は ElevenLabs の声だが、API キーがない（.env に ELEVENLABS_API_KEY=... と書く）`);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${e.voiceId}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    // サイトのテキスト読み上げと同じ（設定は既定のまま）
    body: JSON.stringify({ text, model_id: e.model ?? 'eleven_v4' }),
  });
  if (!r.ok) throw new Error(`ElevenLabs に失敗: ${who}「${text}」 ${r.status} ${(await r.text()).slice(0, 300)}`);
  return Buffer.from(await r.arrayBuffer());
}

mkdirSync(OUT, { recursive: true });
const want = new Map<string, { who: string; text: string; file: string }>();
for (const f of [...CONFIG.scripts, ...(CONFIG.voice.extraScripts ?? [])]) {
  for (const p of allPages(parseScript(readFileSync(join(ROOT, f), 'utf8'))))
    for (const l of p.lines) {
      const who = l.who === undefined ? CONFIG.voice.narrator : l.who;
      if (!hasVoice(who)) continue;
      // 同じ人の同じセリフが、いくつかの台本にあるとき（例: 新しいエンディングと、前の形のエンディング）は、ElevenLabs で作る台本のほうを残す。
      // こうしないと、あとから読んだ台本の決まり（VOICEVOX）で上書きされて、新しい話の中で前の声が鳴る
      const key = voiceKey(who, l.text);
      const useEl = (w: string, file: string) => !!ELEVEN[w] && (!ELEVEN[w].scripts || ELEVEN[w].scripts.includes(file));
      if (!VOICE_CAST[who] && !useEl(who, f)) continue; // ElevenLabs だけの人の、ElevenLabs で作らない台本のセリフ（前の形の台本の霧生）は声なし
      const prev = want.get(key);
      if (prev && useEl(prev.who, prev.file) && !useEl(who, f)) continue;
      want.set(key, { who, text: l.text, file: f });
    }
}

// どの読み・どの声で作ったかを覚えておき、変えたら作り直す
const SPOKEN = join(ROOT, 'story/spoken.json'); // public/ に置くと本番に出てしまう（12/26 に移した）
const spoken: Record<string, string> = existsSync(SPOKEN) ? JSON.parse(readFileSync(SPOKEN, 'utf8')) : {};
let made = 0;
for (const [key, { who, text, file }] of want) {
  const mp3 = join(OUT, `${key}.mp3`);
  const c = VOICE_CAST[who];
  const speaker = speakerFor(who, text);
  // ELEVEN に scripts があれば、その台本のセリフだけ ElevenLabs で作る
  const el = ELEVEN[who] && (!ELEVEN[who].scripts || ELEVEN[who].scripts.includes(file)) ? ELEVEN[who] : undefined;
  // 地の文（ナレーション）は、いまは声なし（VOICE_CAST に無い。12/6 本人の指定）。声をつけることになっても、演技の指示はつけない
  const isNarr = who === CONFIG.voice.narrator;
  const elText = el ? elevenText(text, isNarr ? undefined : ACTING[text], !isNarr, el.tag) : '';
  if (!el && !c) continue;
  const how = el
    ? JSON.stringify(['eleven', el.voiceId, el.model ?? 'eleven_v4', elText])
    : JSON.stringify([speaker, c.speed ?? 1, c.pitch ?? 0, c.intonation ?? 1, speakable(text)]);
  if (existsSync(mp3) && (spoken[key] === undefined || spoken[key] === how)) {
    spoken[key] = how;
    continue;
  }
  // SKIP_ELEVEN=1 のときは、ElevenLabs のセリフを作らずに先へ進む（VOICEVOX のぶんだけ先に作りたいとき）
  if (el && process.env.SKIP_ELEVEN) continue;
  // ONLY=文の一部 のときは、その文をふくむセリフだけ作る（返事待ちのセリフを作らずに、決めた行だけ作りたいとき）
  if (process.env.ONLY && !text.includes(process.env.ONLY)) continue;
  if (el) {
    const src = join(OUT, `${key}.src.mp3`);
    writeFileSync(src, await eleven(el, who, elText));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
    unlinkSync(src);
    spoken[key] = how;
    made++;
    writeFileSync(SPOKEN, JSON.stringify(spoken, null, 1) + '\n'); // 途中で止まっても、作ったぶんは作り直さない
    console.log(`作った（ElevenLabs）: ${who}「${text}」`);
    continue;
  }
  const q = await fetch(`${URL_BASE}/audio_query?speaker=${speaker}&text=${encodeURIComponent(speakable(text))}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query に失敗: ${who}「${text}」 ${q.status}（エンジンは起動している？）`);
  const query = await q.json();
  query.speedScale = c.speed ?? 1;
  query.pitchScale = c.pitch ?? 0;
  query.intonationScale = c.intonation ?? 1;
  query.prePhonemeLength = 0.05;
  query.postPhonemeLength = 0.15;
  const r = await fetch(`${URL_BASE}/synthesis?speaker=${speaker}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
  if (!r.ok) throw new Error(`synthesis に失敗: ${who}「${text}」 ${r.status}`);
  const wav = join(OUT, `${key}.wav`);
  writeFileSync(wav, Buffer.from(await r.arrayBuffer()));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
  unlinkSync(wav);
  spoken[key] = how;
  made++;
  console.log(`作った: ${who}「${text}」`);
}

for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !f.endsWith('.src.mp3') && !want.has(f.replace('.mp3', ''))) unlinkSync(join(OUT, f));
for (const k of Object.keys(spoken)) if (!want.has(k)) delete spoken[k];
writeFileSync(SPOKEN, JSON.stringify(spoken, null, 1) + '\n');
const list = join(ROOT, CONFIG.voice.listFile);
mkdirSync(dirname(list), { recursive: true });
writeFileSync(list, JSON.stringify([...want.keys()].sort()) + '\n');
console.log(`完了: 新しく ${made} 本 / 全部で ${want.size} 本`);
