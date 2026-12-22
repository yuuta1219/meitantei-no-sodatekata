import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UI_FILE, UI_KINDS, pickUi, uiKindOf, type UiNode } from '../src/ui/uiSound';

/** 要素から上へたどった1つずつ（[0] が押した要素） */
const btn = (o: Partial<UiNode> = {}): UiNode => ({ tag: 'button', ...o });
const div = (cls?: string): UiNode => ({ tag: 'div', cls });

describe('画面の操作の音（src/ui/uiSound.ts）', () => {
  it('音のファイルが、全部ある', () => {
    for (const k of UI_KINDS) expect(existsSync(`public/sfx/${UI_FILE[k]}.mp3`), k).toBe(true);
  });

  it('ボタンにカーソルを合わせるとシャン、押すと決定の音', () => {
    expect(uiKindOf([btn({ cls: 'tt-item' }), { tag: 'nav', cls: 'tt-menu' }, div('tt')], 'hover')).toBe('hover');
    expect(uiKindOf([btn({ cls: 'tt-item' }), { tag: 'nav', cls: 'tt-menu' }, div('tt')], 'click')).toBe('decide');
    // ボタンの中の字・絵を押しても、そのボタンの音
    expect(uiKindOf([{ tag: 'span', cls: 'tt-label' }, btn({ cls: 'tt-item' })], 'click')).toBe('decide');
    expect(uiKindOf([{ tag: 'a', cls: 'tt-item tt-link' }], 'hover')).toBe('hover');
  });

  it('紙芝居の絵・文を押して進むときは鳴らさない（ボタンではない）', () => {
    expect(uiKindOf([div('ks-text'), div('ks-box'), div('ks')], 'click')).toBeNull();
    expect(uiKindOf([div('ks-canvas'), div('ks-stage'), div('ks')], 'hover')).toBeNull();
  });

  it('討論の赤い言葉と、見せる記録は、討論の音にまかせる', () => {
    const red = [btn({ cls: 'fl-red' }), { tag: 'span', cls: 'fl-text' }, div('fl fl-h who-kuroda'), div('dg-flow')];
    expect(uiKindOf(red, 'hover')).toBeNull();
    expect(uiKindOf(red, 'click')).toBeNull();
    const give = [{ tag: 'b' }, { tag: 'span' }, btn({ cls: 'dg-gi' })];
    expect(uiKindOf(give, 'hover')).toBe('hover');
    expect(uiKindOf(give, 'click')).toBeNull();
  });

  it('ED の動画のあいだは、何も鳴らさない', () => {
    expect(uiKindOf([btn({ cls: 'ed-skip on' }), div('ed')], 'hover')).toBeNull();
    expect(uiKindOf([btn({ cls: 'ed-skip on' }), div('ed')], 'click')).toBeNull();
  });

  it('data-sfx で変えられる（閉じる・切りかえ・開く・鳴らさない）', () => {
    expect(uiKindOf([btn({ cls: 'hub-close', sfx: 'back' })], 'click')).toBe('back');
    expect(uiKindOf([btn({ sfx: 'close' })], 'click')).toBe('back');
    expect(uiKindOf([btn({ sfx: 'toggle' })], 'click')).toBe('toggle');
    expect(uiKindOf([btn({ sfx: 'open' })], 'click')).toBe('open');
    expect(uiKindOf([btn({ sfx: 'open' })], 'hover')).toBe('hover');
    expect(uiKindOf([btn({ sfx: 'none' })], 'click')).toBeNull();
    expect(uiKindOf([btn({ sfx: 'none' })], 'hover')).toBeNull();
    // data-sfx が無くても、閉じるボタン（×）はもどる音
    expect(uiKindOf([btn({ cls: 'hub-close' })], 'click')).toBe('back');
  });

  it('チェックは切りかえの音。スライダーは押した音ではなく、動かしているあいだの tick（ここでは鳴らさない）', () => {
    expect(uiKindOf([{ tag: 'input', type: 'checkbox' }, { tag: 'label', cls: 'sys-row sys-check' }], 'click')).toBe('toggle');
    expect(uiKindOf([{ tag: 'input', type: 'range' }, { tag: 'label', cls: 'sys-row' }], 'click')).toBeNull();
    expect(uiKindOf([{ tag: 'input', type: 'range' }], 'hover')).toBeNull();
    expect(uiKindOf([{ tag: 'input', type: 'text' }], 'click')).toBeNull();
  });

  it('押せないボタンは、カーソルでは鳴らさず、押したらブザー', () => {
    const off = [btn({ cls: 'tt-item', disabled: true })];
    expect(uiKindOf(off, 'hover')).toBeNull();
    expect(uiKindOf(off, 'click')).toBeNull();
    expect(uiKindOf(off, 'down')).toBe('buzz');
    expect(uiKindOf([btn()], 'down')).toBeNull();
  });

  it('同じ1回の操作で来た音は、大きいほう1つ（セーブを押す＋パネルが開く → 開く。ロード → セーブの音）', () => {
    expect(pickUi(['decide', 'open'])).toBe('open');
    expect(pickUi(['decide', 'back', 'save'])).toBe('save');
    expect(pickUi(['back', 'back'])).toBe('back');
    expect(pickUi(['hover', 'decide'])).toBe('decide');
    expect(pickUi([])).toBeNull();
  });
});
