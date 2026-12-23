import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { installUiSound } from './ui/uiSound';
import { installIosAudio } from './ui/iosAudio';
import './ui/styles.css';
// スマホ（縦持ち・横持ち）のときだけ上書きする見た目。いちばん最後に読む（12/23）
import './ui/mobile.css';

// ボタンにカーソルを合わせた・押したときの音（12/22 本人「シャンみたいな音」）。document でまとめて受ける
installUiSound();
// iPhone・iPad だけ: 押したときに音の入れ物を用意して、音量を Web Audio に通す（src/ui/iosAudio.ts。12/23 スマホ対応）
installIosAudio();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
