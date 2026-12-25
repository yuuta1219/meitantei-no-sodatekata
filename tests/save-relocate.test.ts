import { describe, expect, it } from 'vitest';
import { PROLOGUE_DINNER, PROLOGUE_EVENING_B, PROLOGUE_NIGHT, relocateSave } from '../src/story';

// 12/25 本人が序盤のページを削った。前のセーブは、残した文でページをさがしなおす（src/story/index.ts の relocateSave）
const find = (pages: typeof PROLOGUE_NIGHT, text: string) => pages.findIndex((p) => p.lines.some((l) => l.text.startsWith(text)));

describe('前のセーブの読みかえ', () => {
  it('削ったページより後ろのセーブは、文で新しいページを見つける', () => {
    // 前の番号では夕食の5ページ目（ep1 プロローグ ページ22）。12/25 に前のページを削って、夕食を小さな討論の前後（prologue2・prologue2b）に分けたので、prologue2b の2ページ目になる
    const text = 'ミナトくん。今回は、ほかの企画とちがって、何もないんだね';
    expect(relocateSave({ screen: 'prologue2', page: 4, line: 0, text })).toEqual({ screen: 'prologue2b', page: find(PROLOGUE_EVENING_B, text), line: 0 });
    expect(find(PROLOGUE_EVENING_B, text)).toBe(1);
    // 夕食の頭（討論の前）のセーブは、prologue2 のまま
    const head = 'そこがいいんだよ。たまには、見るだけ';
    const hp = find(PROLOGUE_DINNER, head);
    expect(relocateSave({ screen: 'prologue2', page: 0, line: 4, text: head })).toEqual({ screen: 'prologue2', page: hp, line: PROLOGUE_DINNER[hp].lines.findIndex((l) => l.text === head) });
  });
  it('12/23 に分ける前の夕食のセーブで、20:30 より後ろの文なら、そのつづき（prologue3）から', () => {
    const text = '『うしろに気をつけて』';
    const r = relocateSave({ screen: 'prologue2', page: 39, line: 0, text });
    expect(r).toEqual({ screen: 'prologue3', page: find(PROLOGUE_NIGHT, text), line: 0 });
  });
  it('文が見つからない（削った行）ときは、番号のまま。ページの数をこえたら、最後のページの頭', () => {
    expect(relocateSave({ screen: 'prologue3', page: 999, line: 3, text: '……静かすぎて、ちょっとこわいくらい' })).toEqual({ screen: 'prologue3', page: PROLOGUE_NIGHT.length - 1, line: 0 });
    expect(relocateSave({ screen: 'prologue3', page: 2, line: 1, text: '' })).toEqual({ screen: 'prologue3', page: 2, line: 1 });
  });
  it('ページを削っていない画面は、そのまま', () => {
    expect(relocateSave({ screen: 'cafe', page: 5, line: 2, text: 'なにか' })).toEqual({ screen: 'cafe', page: 5, line: 2 });
    expect(relocateSave({ screen: 'x1' })).toEqual({ screen: 'x1', page: undefined, line: undefined });
  });
});
