import React from 'react';

interface Props {
  children: React.ReactNode;
  /** Retry automatically, for windows nobody can click (the desktop wallpaper). */
  autoRetryMs?: number;
}

/** Keeps one render error from blanking the whole window. */
export class ErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };
  private timer: number | undefined;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('UI error', error);
    if (this.props.autoRetryMs && window.location.hash.startsWith('#/wallpaper')) {
      this.timer = window.setTimeout(this.retry, this.props.autoRetryMs);
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  private retry = () => this.setState({ failed: false });

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="p-8 text-center space-y-3 text-slate-300">
        <p className="text-sm">Something went wrong in this view.</p>
        <button
          type="button"
          onClick={this.retry}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-500 text-slate-950"
        >
          Try again
        </button>
      </div>
    );
  }
}
