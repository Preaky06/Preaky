import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/londrina-solid/900.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import './styles/global.css';
import { App } from './App.tsx';
import { unlockAudio } from './lib/sound.ts';

window.addEventListener('pointerdown', () => unlockAudio(), { once: true });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
