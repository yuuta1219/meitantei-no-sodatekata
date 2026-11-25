/**
 * 台本のセリフを VOICEVOX で音声にする。
 *   1. VOICEVOX エンジンを起動しておく（harness.config.mts の voice.engineDir）
 *   2. node --experimental-strip-types scripts/voice.mts
 * すでにあるセリフは作り直さない。読みの直し（speakable）や配役を変えたセリフだけ作り直す。
 * 台本から消えたセリフの音声は消す。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CONFIG, VOICE_CAST, speakable, speakerFor } from '../harness.config.mts';
import { allPages, parseScript, voiceKey } from './lib/story.mts';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, CONFIG.voice.outDir);
const URL_BASE = process.env.VOICEVOX_URL ?? CONFIG.voice.engineUrl;

mkdirSync(OUT, { recursive: true });
const want = new Map<string, { who: string; text: string }>();
for (const f of CONFIG.scripts) {
  for (const p of allPages(parseScript(readFileSync(join(ROOT, f), 'utf8'))))
    for (const l of p.lines) {
      const who = l.who === undefined ? CONFIG.voice.narrator : l.who;
      if (!VOICE_CAST[who]) continue;
      want.set(voiceKey(who, l.text), { who, text: l.text });
    }
}

// どの読み・どの声で作ったかを覚えておき、変えたら作り直す
const SPOKEN = join(OUT, 'spoken.json');
const spoken: Record<string, string> = existsSync(SPOKEN) ? JSON.parse(readFileSync(SPOKEN, 'utf8')) : {};
let made = 0;
for (const [key, { who, text }] of want) {
  const mp3 = join(OUT, `${key}.mp3`);
  const c = VOICE_CAST[who];
  const speaker = speakerFor(who, text);
  const how = JSON.stringify([speaker, c.speed ?? 1, c.pitch ?? 0, c.intonation ?? 1, speakable(text)]);
  if (existsSync(mp3) && (spoken[key] === undefined || spoken[key] === how)) {
    spoken[key] = how;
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

for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !want.has(f.replace('.mp3', ''))) unlinkSync(join(OUT, f));
for (const k of Object.keys(spoken)) if (!want.has(k)) delete spoken[k];
writeFileSync(SPOKEN, JSON.stringify(spoken, null, 1) + '\n');
const list = join(ROOT, CONFIG.voice.listFile);
mkdirSync(dirname(list), { recursive: true });
writeFileSync(list, JSON.stringify([...want.keys()].sort()) + '\n');
console.log(`完了: 新しく ${made} 本 / 全部で ${want.size} 本`);
