import { Component, type ReactNode, type ErrorInfo } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Class component — one of the few cases where a class is still required in React.
 * Error boundaries must be class components because the lifecycle methods
 * getDerivedStateFromError and componentDidCatch have no hook equivalents.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="error-screen">
          <div className="error-inner">
            <span className="error-icon">⚠️</span>
            <h1>Something went wrong</h1>
            <p className="error-message">{this.state.error.message}</p>
            <button
              className="error-retry"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
