import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import Manifold from 'manifold-3d';
import manifoldWasm from 'manifold-3d/manifold.wasm?url';
import App from './App.tsx';
import './index.css';
import { setSolidKernel } from './lib/cadKernel';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends Component<
  { children: ReactNode },
  BoundaryState
> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Yantra to Silicon error:', error, info);
  }

  handleReset = (): void => {
    try {
      window.localStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            background: '#080d16',
            color: '#f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '480px',
              width: '100%',
              background: '#0e1624',
              border: '1px solid #1e2d45',
              borderRadius: '8px',
              padding: '24px',
            }}
          >
            <h1 style={{ margin: '0 0 8px', fontSize: '18px', color: '#d4af37' }}>
              Yantra to Silicon failed to render
            </h1>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#94a3b8' }}>
              {this.state.message}
            </p>
            <button
              onClick={this.handleReset}
              style={{
                background: '#d4af37',
                color: '#080d16',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 16px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Saved State &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root')!;
const root = createRoot(rootEl);

async function boot(): Promise<void> {
  const wasm = await Manifold({ locateFile: () => manifoldWasm });
  wasm.setup();
  setSolidKernel(wasm);
  root.render(
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  );
}

boot().catch((err: unknown) => {
  console.error('Failed to initialize CAD solid kernel:', err);
  const msg = err instanceof Error ? err.message : 'Unable to load CAD geometry engine.';
  root.render(
    <RootErrorBoundary>
      <div
        style={{
          minHeight: '100vh',
          background: '#080d16',
          color: '#f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            background: '#0e1624',
            border: '1px solid #1e2d45',
            borderRadius: '8px',
            padding: '24px',
          }}
        >
          <h1 style={{ margin: '0 0 8px', fontSize: '18px', color: '#d4af37' }}>
            Failed to initialize CAD kernel
          </h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>{msg}</p>
        </div>
      </div>
    </RootErrorBoundary>
  );
});
