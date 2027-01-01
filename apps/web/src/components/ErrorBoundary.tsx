import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Error details intentionally withheld from UI to avoid exposing local paths or internals.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "48px 24px", maxWidth: "560px", margin: "0 auto" }}>
          <h1 style={{ fontSize: "22px", marginBottom: "8px" }}>Unable to render this view</h1>
          <p className="muted" style={{ marginBottom: "20px" }}>
            An unexpected interface error occurred. Your local stored evidence remains unchanged.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              this.setState({ hasError: false });
              window.location.assign("/");
            }}
          >
            Return to overview
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
