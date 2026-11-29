import { StrictMode } from 'react';
import { initBotId } from 'botid/client/core';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/layout/ErrorBoundary.tsx';
import './index.css';

/** Older versions kept reports in the browser. They are now shared on the server. */
const OLD_REPORTS_KEY = 'verdair_incident_reports';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element in index.html');

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// Bot checks on the endpoints that cost money or accept public writes.
initBotId({
  protect: [
    { path: '/api/ask', method: 'POST' },
    { path: '/api/voice', method: 'POST' },
    { path: '/api/community/report', method: 'POST' },
  ],
});

try {
  localStorage.removeItem(OLD_REPORTS_KEY);
} catch {
  // Storage is unavailable, so there is nothing to remove.
}
