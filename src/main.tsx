import {createRoot} from 'react-dom/client';
import {Analytics} from '@vercel/analytics/react';
import {App} from './App';
import './style.css';

// StrictMode'i ei kasutata, et arendusrežiimis ei loodaks WebGL-lõuendeid kaks korda.
createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <Analytics />
  </>,
);
