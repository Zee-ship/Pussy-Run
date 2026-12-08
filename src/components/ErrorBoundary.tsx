import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#1a0f40] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#2a1a5e] border-2 border-[#FFD60A]/40 p-6 text-center shadow-2xl">
            <h1 className="text-2xl font-extrabold text-[#FFD60A] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-indigo-100/90 mb-5 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-chunky px-6 py-2.5 rounded-full bg-[#FFD60A] text-[#1a0f40] font-extrabold shadow-[0_4px_0_#b45309] cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
