/**
 * セリフの音声ファイルの名前（scripts/lib/story.mts の voiceKey と同じ計算）。
 * 話す人とセリフから決まるので、セリフを書き換えると作り直しになる。
 */
export function voiceKey(who: string, text: string): string {
  let h = 0x811c9dc5;
  const s = `${who}\u0000${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
