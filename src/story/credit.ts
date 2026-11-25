/** 声の出どころの表示（VOICEVOX の規約で、使ったキャラの名前を出す）。harness.config.mts の VOICE_CAST とそろえる */
const NAMES = ['冥鳴ひまり', 'あんこもん', '玄野武宏', '青山龍星', '九州そら', '白上虎太郎', '麒ヶ島宗麟'];
export const VOICE_CREDIT = `音声: ${NAMES.map((n) => `VOICEVOX:${n}`).join(' / ')}`;
