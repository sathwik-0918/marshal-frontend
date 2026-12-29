import { Component } from 'react'

// A crash shows a friendly screen instead of a blank one.
export default class ErrorBoundary extends Component {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-chalk">
        <p>Something on this screen went wrong. Your saved timetables are safe.</p>
        <button type="button" onClick={() => window.location.assign('/')} className="min-h-11 rounded-lg bg-amber px-5 font-medium text-ink">Start again</button>
      </div>
    )
  }
}
