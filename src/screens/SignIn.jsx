import { useState } from 'react'
import { useSession } from '../data/contexts.js'

const WHY = {
  'auth/network-request-failed': 'No connection. Try again when you are online.',
  'auth/email-already-in-use': 'This email already has a password. Sign in instead.',
  'auth/weak-password': 'Use at least 6 characters.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes.',
  'auth/invalid-email': 'Check the email address.',
  'auth/missing-email': 'Enter your email.',
}
for (const code of ['invalid-credential', 'wrong-password', 'user-not-found']) WHY['auth/' + code] = 'Email or password is not correct.'

const FORMS = {
  in: { hint: 'Sign in with your email and password.', password: 'Password', button: 'Sign in' },
  new: { hint: 'Use the email your admin added for you.', password: 'New password', button: 'Create password' },
  reset: { hint: 'We will email you a link to choose a new password.', button: 'Send reset link' },
}

export default function SignIn() {
  const session = useSession()
  const [form, setForm] = useState('in')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const attempt = async (task) => {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await task()
    } catch (e) {
      setError(WHY[e.code] ?? 'Something went wrong. Try again.')
    }
    setBusy(false)
  }
  const submit = (e) => {
    e.preventDefault()
    const fields = new FormData(e.target)
    const email = fields.get('email').trim().toLowerCase()
    const password = fields.get('password')
    attempt(async () => {
      if (form === 'in') await session.signIn(email, password)
      if (form === 'new') await session.create(email, password)
      if (form === 'reset') {
        await session.reset(email)
        setMessage('If this email has an account, a link is on its way.')
      }
    })
  }
  const go = (name) => () => {
    setForm(name)
    setError('')
    setMessage('')
  }

  const { hint, password, button } = FORMS[form]
  let body
  if (session.state === 'unverified')
    body = (
      <div className="box">
        <h2>Confirm your email</h2>
        <p className="sub">We sent a link to {session.email}. Open it, then come back here. Check the spam folder too.</p>
        <p className="err" role="alert">{error}</p>
        {message && <p className="sub">{message}</p>}
        <button className="big" type="button" disabled={busy} onClick={() => attempt(async () => (await session.refresh()) || setError('This email is not confirmed yet.'))}>I've confirmed</button>
        <button className="ghost" type="button" disabled={busy} onClick={() => attempt(async () => { await session.resend(); setMessage('Sent again.') })}>Resend</button>
        <button className="lk" type="button" onClick={session.signOut}>Sign out</button>
      </div>
    )
  else if (session.state === 'noAccess')
    body = (
      <div className="box">
        <h2>No access yet</h2>
        <p className="sub">You are signed in as {session.email}. Ask an admin to add you.</p>
        <button className="ghost" type="button" onClick={session.signOut}>Sign out</button>
      </div>
    )
  else
    body = (
      <form className="box" onSubmit={submit}>
        <h2>Northcoast Plan</h2>
        {session.notice && <p className="ban">{session.notice}</p>}
        <p className="sub">{hint}</p>
        <label className="fl"><span>Email</span><input className="fi" name="email" type="email" autoComplete="username" required /></label>
        {password && (
          <label className="fl"><span>{password}</span><input className="fi" name="password" type="password" required minLength={form === 'new' ? 6 : undefined} autoComplete={form === 'new' ? 'new-password' : 'current-password'} /></label>
        )}
        <p className="err" role="alert">{error}</p>
        {message && <p className="sub">{message}</p>}
        <button className="big" type="submit" disabled={busy}>{button}</button>
        {form === 'in' ? (
          <div className="alt">
            <button className="lk" type="button" onClick={go('new')}>First time? Create your password</button>
            <button className="lk" type="button" onClick={go('reset')}>Forgot password</button>
          </div>
        ) : (
          <button className="lk" type="button" onClick={go('in')}>Back to sign in</button>
        )}
      </form>
    )
  return (
    <main className="ov" id="login">
      <img className="lbg" src={import.meta.env.BASE_URL + 'logo.png'} alt="SCAS Residential" />
      {body}
    </main>
  )
}
