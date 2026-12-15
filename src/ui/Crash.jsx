import { Component } from 'react'

/** Without this, one unexpected error leaves a blank page. */
export default class Crash extends Component {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="empty loading" role="alert">
        <p>Something went wrong. Your saved changes are safe.</p>
        <button className="ghost" type="button" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}
