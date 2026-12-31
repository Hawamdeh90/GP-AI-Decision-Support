import React from "react";

type Props = { children: React.ReactNode };
type State = { hasError: boolean; message?: string };

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(err: any) {
    return { hasError: true, message: err?.message || String(err) };
  }

  componentDidCatch(err: any) {
    console.error("ErrorBoundary caught:", err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <div className="font-semibold mb-1">Analytics failed to render</div>
          <div className="text-xs opacity-90">{this.state.message}</div>
          <div className="text-xs mt-2 text-red-600">
            Open DevTools Console to see the full stack trace.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
