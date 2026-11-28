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
    { path: '/api/weather/live', method: 'GET' },
    { path: '/api/ask', method: 'POST' },
    { path: '/api/voice', method: 'POST' },
    { path: '/api/community/report', method: 'POST' },
  ],
});
