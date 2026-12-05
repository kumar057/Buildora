import { Component } from 'react';

export default class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section>
        <h1>This page failed to load</h1>
        <p>Your saved data is unaffected.</p>
        <button onClick={() => location.reload()}>Reload</button>
      </section>
    );
  }
}
