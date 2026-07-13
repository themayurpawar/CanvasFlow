import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("CanvasFlow error", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="error-screen">
          <section className="error-panel">
            <p className="eyebrow">CanvasFlow recovered</p>
            <h1>Something went wrong in this artwork view.</h1>
            <p>{this.state.error.message}</p>
            <button className="primary-button" onClick={() => this.setState({ error: null })}>
              Return to CanvasFlow
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
