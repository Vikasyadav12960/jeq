import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import bagelFontUrl from '@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2?url';
import './styles/base.css';
import './styles/hero.css';
import './styles/jelly.css';
import './styles/who.css';
import './styles/day.css';
import './styles/split.css';
import './styles/boss.css';
import './styles/faq.css';
import './styles/get.css';
import App from './App';

// Same hashed file the @fontsource CSS references, so the display face starts early.
const preload = document.createElement('link');
preload.rel = 'preload';
preload.as = 'font';
preload.type = 'font/woff2';
preload.crossOrigin = 'anonymous';
preload.href = bagelFontUrl;
document.head.appendChild(preload);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
