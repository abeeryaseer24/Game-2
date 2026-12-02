import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/400-italic.css';
import '@fontsource/public-sans/500.css';
import '@fontsource/public-sans/600.css';
import '@fontsource/public-sans/700.css';
import '@fontsource/public-sans/800.css';
import './desk.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ensureActions } from '../engine';
import { registerPacks } from '../packs';
import { App } from './App';

registerPacks();
ensureActions();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
