import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('PERMITTRON ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 text-center text-zinc-100"
        >
          <div className="max-w-md rounded-2xl border border-red-500/40 bg-zinc-900 p-8 shadow-2xl">
            <AlertOctagon className="mx-auto h-10 w-10 text-red-400" aria-hidden="true" />
            <h1 className="mt-4 font-mono text-xl font-bold text-white">
              Unexpected Application Error
            </h1>
            <p className="mt-2 text-sm text-zinc-300">
              PERMITTRON encountered an unexpected interface error. Your saved cloud projects remain safe.
            </p>
            <p className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-red-300">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 font-mono text-xs font-bold text-zinc-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reload PERMITTRON</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
