import { Component } from 'react';

export class AppErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Printoo interface failed to render.', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return <div className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center text-ink">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-lg font-bold">Printoo could not load this screen</div>
        <p className="mt-2 text-sm leading-6 text-slate-500">Please reload once. If the problem continues, the deployment needs attention rather than another form submission.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700">Reload Printoo</button>
      </div>
    </div>;
  }
}
