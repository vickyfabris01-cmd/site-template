import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="p-10 text-center">
        <p>Something went wrong.</p>
        <button type="button" className="mt-4 underline" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}
