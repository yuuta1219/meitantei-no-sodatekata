import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { installUiSound } from './ui/uiSound';
import './ui/styles.css';

// ボタンにカーソルを合わせた・押したときの音（12/22 本人「シャンみたいな音」）。document でまとめて受ける
installUiSound();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
