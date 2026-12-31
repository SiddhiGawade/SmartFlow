import { Component } from 'react';

import './PageMessage.css';

/** Shown instead of a blank page when a page cannot be downloaded or drawn. */
export default class PageErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page-message">
        <h1>This page could not be loaded</h1>
        <p>Please check your connection and try again.</p>
        <button className="page-message-action" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
