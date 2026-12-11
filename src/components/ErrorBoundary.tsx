import React from 'react';
import { STORAGE_KEY } from '../lib/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/** Catches unexpected runtime errors and offers a safe local-data reset or reload. */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors during recovery
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-slate-900 dark:text-slate-100">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-lg space-y-4">
          <h1 className="text-lg font-bold">Something went wrong</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            The app ran into an unexpected error ({this.state.message}). Your data is stored
            locally in this browser.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              Reset Local Data &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
