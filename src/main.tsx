import { StrictMode } from 'react'
import { initBotId } from 'botid/client/core'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

initBotId({
  protect: [
    { path: '/api/ask', method: 'POST' },
    { path: '/api/voice', method: 'POST' },
    { path: '/api/community/report', method: 'POST' },
  ],
});

// Reports are shared on the server now; drop the old per-device copy that still named earlier cities.
try {
  localStorage.removeItem('verdair_incident_reports');
} catch {
  // storage unavailable
}
