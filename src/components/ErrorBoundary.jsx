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
        <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-white/90 border border-black/[0.08] p-7 shadow-[0_20px_50px_rgba(15,23,42,0.08)] text-center">
            <h1 className="text-lg font-semibold tracking-tight text-[#1D1D1F] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#6E6E73] mb-5 leading-relaxed">
              An unexpected display error occurred. Reload the page to restore SwitchConvo.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-sm font-medium px-5 py-2 transition-colors"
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
