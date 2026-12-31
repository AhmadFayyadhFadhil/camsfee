import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { ConfirmProvider } from './context/ConfirmContext.jsx'

// Auto-reload sekali jika chunk JS lama sudah terganti setelah deploy/build baru
window.addEventListener('vite:preloadError', (event) => {
  const key = 'cams_chunk_reload_at';
  const lastReload = Number(sessionStorage.getItem(key) || 0);
  const now = Date.now();
  if (now - lastReload > 10000) {
    event.preventDefault();
    sessionStorage.setItem(key, String(now));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConfirmProvider>
      <App />
    </ConfirmProvider>
  </StrictMode>,
)
