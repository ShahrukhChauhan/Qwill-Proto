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
      message: error?.message || 'An unexpected storefront error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100svh',
            background: '#fbf6f2',
            color: '#201a20',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <div style={{ maxWidth: '480px', textAlign: 'center' }}>
            <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '12px' }}>
              Something interrupted the storefront
            </h1>
            <p style={{ fontSize: '14px', opacity: 0.78, marginBottom: '20px' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                background: '#201a20',
                color: '#fbf6f2',
                border: 'none',
                borderRadius: '999px',
                padding: '12px 24px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reload Qwill Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
