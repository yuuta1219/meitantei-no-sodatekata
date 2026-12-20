/**
 * セリフの読みがな（VOICEVOX がどう読むか）を確かめる。新しいセリフを足したら、音声を作る前後に使う。
 *   node --experimental-strip-types scripts/check-reading.mts "主人公" "唱えた本人が承認して"
 *   node --experimental-strip-types scripts/check-reading.mts --new   ← まだ音声が無いセリフを全部
 * 出てきたカタカナを読んで、まちがっていたら harness.config.mts の READINGS に足す。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG, VOICE_CAST, speakable, speakerFor } from '../harness.config.mts';
import { allPages, parseScript, voiceKey } from './lib/story.mts';

const ROOT = new URL('..', import.meta.url).pathname;
const URL_BASE = process.env.VOICEVOX_URL ?? CONFIG.voice.engineUrl;

async function kana(who: string, text: string): Promise<string> {
  const speaker = VOICE_CAST[who] ? speakerFor(who, text) : 3;
  const r = await fetch(`${URL_BASE}/audio_query?speaker=${speaker}&text=${encodeURIComponent(speakable(text))}`, { method: 'POST' });
  return ((await r.json()) as { kana: string }).kana;
}

const args = process.argv.slice(2);
if (args[0] === '--new') {
  for (const f of [...CONFIG.scripts, ...(CONFIG.voice.extraScripts ?? [])])
    for (const p of allPages(parseScript(readFileSync(join(ROOT, f), 'utf8'))))
      for (const l of p.lines) {
        const who = l.who === undefined ? CONFIG.voice.narrator : l.who;
        if (!VOICE_CAST[who] || existsSync(join(ROOT, CONFIG.voice.outDir, `${voiceKey(who, l.text)}.mp3`))) continue;
        console.log(`${who}「${l.text}」\n  → ${await kana(who, l.text)}`);
      }
} else {
  const [who, ...rest] = args;
  console.log(await kana(who, rest.join(' ')));
}
