import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { HumanGate } from './components/gate/HumanGate.tsx';
import { ErrorBoundary } from './components/layout/ErrorBoundary.tsx';
import './index.css';

/** Older versions kept reports in the browser. They are now shared on the server. */
const OLD_REPORTS_KEY = 'verdair_incident_reports';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element in index.html');

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <HumanGate>
        <App />
      </HumanGate>
    </ErrorBoundary>
  </StrictMode>,
);

// Bot checks on the endpoints that cost money or accept public writes. They only matter once someone asks or
// reports something, so the library loads after the page is idle instead of during the first paint.
const startBotChecks = () =>
  import('botid/client/core').then(({ initBotId }) =>
    initBotId({
      protect: [
        { path: '/api/ask', method: 'POST' },
        { path: '/api/voice', method: 'POST' },
        { path: '/api/community/report', method: 'POST' },
      ],
    }),
  );
if ('requestIdleCallback' in window) window.requestIdleCallback(() => void startBotChecks(), { timeout: 2000 });
else setTimeout(() => void startBotChecks(), 1);

try {
  localStorage.removeItem(OLD_REPORTS_KEY);
} catch {
  // Storage is unavailable, so there is nothing to remove.
}
