import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

/* Inter + Plus Jakarta Sans (as in the eCard Studio base); system fallback if blocked */
const fl = document.createElement('link')
fl.rel = 'stylesheet'
fl.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700&display=swap'
document.head.appendChild(fl)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* PWA: offline + installable when served from a real origin (GitHub Pages); skipped inside sandboxed previews */
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.self === window.top) {
  window.addEventListener('load', () => { const sw = ['.', 'sw.js'].join('/'); navigator.serviceWorker.register(sw).catch(() => {}) })
}
