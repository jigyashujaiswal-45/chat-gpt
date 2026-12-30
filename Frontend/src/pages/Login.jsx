import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import ThemeSwitcher from '../components/ThemeSwitcher'

function Login() {
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({ email: '', password: '' })
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setSubmitting(true)

    try {
      const response = await axios.post(
        'https://chat-gpt-clone-1yzl.onrender.com/api/auth/login',
        form,
        { withCredentials: true },
      )
      if (!response.data?.user) {
        throw new Error('The server did not return the signed-in user.')
      }
      sessionStorage.setItem('nexora-user', JSON.stringify(response.data.user))
      navigate('/')
    } catch (error) {
      console.error('Sign-in failed:', error)
      setMessage(error.response?.data?.message || 'Unable to log in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-card" aria-labelledby="login-title">
          <div className="auth-topbar">
            <Link className="brand" to="/">
              <span className="brand-mark" aria-hidden="true">Y</span>
              Nexora
            </Link>
            <div className="auth-topbar-actions">
              <ThemeSwitcher />
              <p className="auth-topbar-note">New here?<Link to="/register">Sign up</Link></p>
            </div>
          </div>

          <div className="auth-heading">
            <p className="eyebrow">Welcome back</p>
            <h1 id="login-title">Log in to your account</h1>
            <p className="page-description">Enter your details below to continue.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="login-email">Email address</label>
              <input
                autoComplete="email"
                id="login-email"
                name="email"
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@example.com"
                required
                type="email"
                value={form.email}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <input
                autoComplete="current-password"
                id="login-password"
                name="password"
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder="Enter your password"
                required
                type="password"
                value={form.password}
              />
            </div>

            <button className="button" disabled={submitting} type="submit">
              {submitting ? 'Logging in…' : 'Log in'}
            </button>
            {message && <p className="auth-message" role="status">{message}</p>}
          </form>

          <p className="auth-footer">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </section>

        <aside className="auth-promo" aria-label="Nexora introduction">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">Y</span>
            Nexora
          </Link>
          <div className="promo-copy">
            <p className="eyebrow">A calmer way to get started</p>
            <h2>Make room for what matters.</h2>
            <p>Pick up right where you left off. Your next great idea is just around the corner.</p>
          </div>
          <p className="promo-note">Simple tools. Thoughtful work.</p>
        </aside>
      </div>
    </main>
  )
}

export default Login
