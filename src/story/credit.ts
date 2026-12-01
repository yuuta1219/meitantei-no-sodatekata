/** 声の出どころの表示（VOICEVOX の規約で、使ったキャラの名前を出す）。harness.config.mts の VOICE_CAST とそろえる */
// ナレーション=暁記ミタマ、やにかわ=あんこもん、ミナト=玄野武宏、黒田=青山龍星、月城=猫使ビィ、神代=離途、霧生=もち子さん。氷室は ElevenLabs
const NAMES = ['暁記ミタマ', 'あんこもん', '玄野武宏', '青山龍星', '猫使ビィ', '離途', 'もち子(cv 明日葉よもぎ)'];
export const VOICE_CREDIT = `音声: ${NAMES.map((n) => `VOICEVOX:${n}`).join(' / ')} / ElevenLabs`;
