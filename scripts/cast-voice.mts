/**
 * キャラ紹介ページ（/cast/）の声のサンプルを作る。VOICEVOX エンジンを起動しておく。
 *   node --experimental-strip-types scripts/cast-voice.mts
 * src/cast/cast.ts の lines を、いまの配役と tries の声で読む。作ってあるものは作らない。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG, VOICE_CAST, elevenText, speakable } from '../harness.config.mts';
import { CAST, sampleFile } from '../src/cast/cast.ts';
import { SCENES, sceneFile, sceneVoice } from '../src/cast/scenes.ts';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'public/cast/voice');
const URL_BASE = process.env.VOICEVOX_URL ?? CONFIG.voice.engineUrl;
mkdirSync(OUT, { recursive: true });

// 声の名前（「キャラ（スタイル）」）
const speakers = (await (await fetch(`${URL_BASE}/speakers`)).json()) as { name: string; styles: { name: string; id: number }[] }[];
const names: Record<number, string> = {};
for (const s of speakers) for (const st of s.styles) names[st.id] = st.name === 'ノーマル' || st.name === 'ふつう' ? s.name : `${s.name}（${st.name}）`;

const want = new Set<string>();
const used: Record<number, string> = {};
let made = 0;
for (const c of CAST) {
  const cur = VOICE_CAST[c.name]; // 無い人（ゲームにまだ出ない人）は、tries の声だけ
  for (const sp of cur ? [cur.speaker, ...c.tries.filter((t) => t !== cur.speaker)] : c.tries) {
    used[sp] = names[sp] ?? `#${sp}`;
    const speed = cur && sp === cur.speaker ? cur.speed ?? 1 : 1.05;
    for (const line of c.lines) {
      const f = sampleFile(c.id, sp, line);
      want.add(f);
      const mp3 = join(OUT, f);
      if (existsSync(mp3)) continue;
      const q = await fetch(`${URL_BASE}/audio_query?speaker=${sp}&text=${encodeURIComponent(speakable(line))}`, { method: 'POST' });
      if (!q.ok) throw new Error(`audio_query に失敗: ${c.name} ${sp}（エンジンは起動している？）`);
      const query = await q.json();
      query.speedScale = speed;
      query.prePhonemeLength = 0.05;
      query.postPhonemeLength = 0.15;
      const r = await fetch(`${URL_BASE}/synthesis?speaker=${sp}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
      if (!r.ok) throw new Error(`synthesis に失敗: ${c.name} ${sp}`);
      const wav = mp3.replace('.mp3', '.wav');
      writeFileSync(wav, Buffer.from(await r.arrayBuffer()));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
      unlinkSync(wav);
      made++;
    }
  }
}
// ElevenLabs の候補（cast.ts の eleven）。作ってあるものは作らない
if (!process.env.ELEVENLABS_API_KEY && existsSync(join(ROOT, '.env'))) {
  const m = readFileSync(join(ROOT, '.env'), 'utf8').match(/^ELEVENLABS_API_KEY=(.+)$/m);
  if (m) process.env.ELEVENLABS_API_KEY = m[1].trim().replace(/^["']|["']$/g, '');
}
const ACTING_FILE = join(ROOT, 'story/acting.json');
const ACTING: Record<string, string> = existsSync(ACTING_FILE) ? JSON.parse(readFileSync(ACTING_FILE, 'utf8')) : {};
for (const c of CAST) {
  for (const e of c.eleven ?? []) {
    for (const line of c.lines) {
      const f = sampleFile(c.id, `el-${e.voiceId}`, line);
      want.add(f);
      const mp3 = join(OUT, f);
      if (existsSync(mp3)) continue;
      if (!process.env.ELEVENLABS_API_KEY) { console.log(`とばした（API キーがない）: ${e.name}「${line}」`); continue; }
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${e.voiceId}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: elevenText(line, ACTING[line], true), model_id: 'eleven_v4' }),
      });
      if (!r.ok) throw new Error(`ElevenLabs に失敗: ${e.name}「${line}」 ${r.status} ${(await r.text()).slice(0, 300)}`);
      const src = mp3.replace('.mp3', '.src');
      writeFileSync(src, Buffer.from(await r.arrayBuffer()));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
      unlinkSync(src);
      made++;
      console.log(`作った（ElevenLabs）: ${e.name}「${line}」`);
    }
  }
}
// やりとりの見本（scenes.ts）。セリフごとに1ファイル
for (const s of SCENES) {
  for (const l of s.lines) {
    const f = sceneFile(l);
    want.add(f);
    const mp3 = join(OUT, f);
    if (existsSync(mp3)) continue;
    const v = sceneVoice(l);
    const src = mp3.replace('.mp3', '.src');
    if ('el' in v) {
      if (!process.env.ELEVENLABS_API_KEY) { console.log(`とばした（API キーがない）: ${l.who}「${l.text}」`); continue; }
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.el}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: elevenText(l.text, l.acting, true), model_id: 'eleven_v4' }),
      });
      if (!r.ok) throw new Error(`ElevenLabs に失敗: ${l.who}「${l.text}」 ${r.status} ${(await r.text()).slice(0, 300)}`);
      writeFileSync(src, Buffer.from(await r.arrayBuffer()));
      console.log(`作った（ElevenLabs）: ${l.who}「${l.text}」`);
    } else {
      const q = await fetch(`${URL_BASE}/audio_query?speaker=${v.vv}&text=${encodeURIComponent(speakable(l.text))}`, { method: 'POST' });
      if (!q.ok) throw new Error(`audio_query に失敗: ${l.who}（エンジンは起動している？）`);
      const query = await q.json();
      query.speedScale = v.speed;
      query.prePhonemeLength = 0.05;
      query.postPhonemeLength = 0.15;
      const r = await fetch(`${URL_BASE}/synthesis?speaker=${v.vv}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query) });
      if (!r.ok) throw new Error(`synthesis に失敗: ${l.who}`);
      writeFileSync(src, Buffer.from(await r.arrayBuffer()));
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3]);
    unlinkSync(src);
    made++;
  }
}
for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !want.has(f)) unlinkSync(join(OUT, f));
writeFileSync(join(ROOT, 'src/cast/speakers.json'), JSON.stringify(used, null, 1) + '\n');
console.log(`完了: 新しく ${made} 本 / 全部で ${want.size} 本`);
