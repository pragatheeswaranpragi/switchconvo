import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('[SwitchConvo] UI render error:', error, info && info.componentStack);
    }
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-xl bg-white/90 border border-slate-200/90 p-7 shadow-[0_20px_50px_rgba(15,23,42,0.08)] text-center">
            <h1 className="text-lg font-semibold tracking-tight text-[#0F172A] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#475569] mb-5 leading-relaxed">
              An unexpected display error occurred. Reload the page to restore SwitchConvo.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium px-5 py-2.5 transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
