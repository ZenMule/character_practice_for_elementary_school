import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || './';
    const swUrl = `${base.endsWith('/') ? base : `${base}/`}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // Non-fatal if SW registration fails
    });
  });
}
