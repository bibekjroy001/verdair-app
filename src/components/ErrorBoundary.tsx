import React, { Component, type ReactNode } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('AeroGuard caught boundary error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBFBFD] text-slate-900 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full backdrop-blur-2xl bg-white/90 border border-black/[0.08] rounded-3xl p-8 shadow-xl flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Display Refresh Required
            </h2>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              A graphics or render context adjustment occurred. Tap below to reload clean telemetry.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold tracking-tight transition-all cursor-pointer shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload AeroGuard</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
