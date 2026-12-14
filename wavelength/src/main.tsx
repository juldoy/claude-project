import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Outils de mesure en développement seulement (simulation de lecture).
if (import.meta.env.DEV) {
  void Promise.all([import('./lib/player'), import('./store/useStore')]).then(([player, store]) => {
    (window as unknown as Record<string, unknown>).__wl = { player, store: store.useStore };
  });
}
