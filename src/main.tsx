import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// On localhost, NEVER register a service worker and proactively clear any stale SW/caches
// so local preview always loads fresh builds immediately.
// On production HTTPS hosts, register sw.js and refresh once when a new deploy takes control.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isLocalHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (isLocalHost) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        if (regs.length === 0) return;
        const hadController = Boolean(navigator.serviceWorker.controller);
        return Promise.all(regs.map((r) => r.unregister()))
          .then(() => {
            if ('caches' in window) {
              return caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
            }
          })
          .then(() => {
            if (hadController && !sessionStorage.getItem('flos_sw_cleared')) {
              sessionStorage.setItem('flos_sw_cleared', '1');
              window.location.reload();
            }
          });
      })
      .catch(() => undefined);
  } else {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      const base = import.meta.env.BASE_URL || '/';
      navigator.serviceWorker
        .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => undefined);
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
