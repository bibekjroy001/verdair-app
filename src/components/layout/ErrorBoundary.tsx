import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { FOCUS, SOFT_BORDER } from '../ui.ts';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

const CARD_STYLE = `max-w-md w-full bg-white/90 ${SOFT_BORDER} rounded-3xl p-8 shadow-xl flex flex-col items-center`;
const RELOAD_BUTTON = `inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer shadow-sm ${FOCUS}`;

function ErrorFallback({ onReload }: { onReload: () => void }) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 flex flex-col items-center justify-center p-6 text-center">
      <div className={CARD_STYLE}>
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-700 flex items-center justify-center mb-4">
          <AlertCircle aria-hidden="true" className="w-6 h-6 stroke-[2]" />
        </div>
        <h2 className="text-base font-semibold mb-1">Something went wrong</h2>
        <p className="text-sm text-zinc-700 mb-6 leading-relaxed">Reload the page to try again.</p>
        <button type="button" onClick={onReload} className={RELOAD_BUTTON}>
          <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Reload page</span>
        </button>
      </div>
    </div>
  );
}

/** Shows a reload page instead of a blank screen when something in the app crashes. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Verdair caught boundary error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    return this.state.hasError ? <ErrorFallback onReload={this.handleReload} /> : this.props.children;
  }
}
