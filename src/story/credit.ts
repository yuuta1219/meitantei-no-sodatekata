/** 声の出どころの表示（VOICEVOX の規約で、使ったキャラの名前を出す）。harness.config.mts の VOICE_CAST とそろえる */
// やにかわ=あんこもん、月城=猫使ビィ。黒田=青山龍星、雨宮=離途 は、夜の場面とエンディングだけ（1章までは ElevenLabs）。霧生は全部 ElevenLabs（もち子さんは、ゲームに使うには許可がいるので 12/26 に消した）。
// 氷室とミナトは全部 ElevenLabs。地の文は声なし。だから、暁記ミタマ と 玄野武宏 は、もう出さない
const NAMES = ['あんこもん', '青山龍星', '猫使ビィ', '離途'];
export const VOICE_CREDIT = `音声: ${NAMES.map((n) => `VOICEVOX:${n}`).join(' / ')} / ElevenLabs`;
