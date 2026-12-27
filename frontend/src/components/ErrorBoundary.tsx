import React from 'react';

interface ErrorBoundaryProps {
  fallbackTitle?: string;
  fallbackHint?: string;
  onReset?: () => void;
  resetLabel?: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('SattaGraph UI boundary caught error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isWebGL = /webgl|gpu/i.test(this.state.message);
    return (
      <div className="mx-auto my-12 max-w-lg rounded-md border border-[#E5E5E3] bg-white p-6 text-center space-y-3">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#A94332]">
          {isWebGL ? 'WebGL2 Unavailable' : 'Display Fallback'}
        </div>
        <h2 className="font-editorial text-[24px] font-semibold text-[#171916]">
          {this.props.fallbackTitle || 'This view could not be rendered'}
        </h2>
        <p className="text-[13px] leading-relaxed text-[#52504A]">
          {isWebGL
            ? 'Your browser or device does not currently provide WebGL2 hardware acceleration required for interactive vector maps. All tables, charts, and district profiles remain available.'
            : this.props.fallbackHint || this.state.message}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          {this.props.onReset && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                this.props.onReset?.();
              }}
              className="rounded bg-[#171916] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90"
            >
              {this.props.resetLabel || 'Switch to Browse directory'}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded border border-[#D6D3CB] bg-white px-4 py-2 text-[12px] font-medium text-[#171916] hover:bg-[#FAF9F6]"
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
