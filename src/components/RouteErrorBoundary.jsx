import { Component } from "react";
import ErrorState from "./ErrorState";
import { isChunkLoadError, reloadForNewBuild } from "@/lib/chunkReload";

/**
 * Contains a render crash to the page that threw — the sidebar stays usable and
 * navigating elsewhere clears the error (pass the pathname as `resetKey`).
 */
export default class RouteErrorBoundary extends Component {
  state = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey };
    return null;
  }

  componentDidCatch(error, info) {
    // The page's code file is missing: this tab is older than the last deploy.
    // Reload once for the new build (the error below shows only if that fails).
    if (isChunkLoadError(error) && reloadForNewBuild()) return;
    console.error("Page crashed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="This page hit an unexpected error"
          error={{ response: { data: { detail: this.state.error.message } } }}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
