import { Component } from 'react';
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="center-screen"><section className="panel" role="alert"><h1>Something went wrong</h1><p>TaskFlow could not display this page. Reload to try again.</p><button className="primary" onClick={() => window.location.reload()}>Reload TaskFlow</button></section></main>;
  }
}
