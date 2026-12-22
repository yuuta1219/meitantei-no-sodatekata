/** 物語の分かれ道の選択肢（12/23 本人「狂人ED のまえの選択肢、わかりづらいから」→「もう、自分で言ってしまう／探偵を信じて解いてもらう」） */
import { describe, expect, it } from 'vitest';
import { COURT_MIDPOINT, MAD_CHOICE, MAD_END } from '../src/story';

describe('3章 ボタンの最後の選択肢', () => {
  it('「もう、自分で言ってしまう」（狂人END）と「探偵を信じて解いてもらう」（つづき）', () => {
    const last = COURT_MIDPOINT.at(-1)!;
    expect(last.choices).toEqual([MAD_CHOICE, '探偵を信じて解いてもらう']);
    // 狂人END の紙芝居は、ep1.txt の見出し「2章 自供する」のまま
    expect(MAD_END.length).toBeGreaterThan(0);
  });
});
