import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import ThemeSwitcher from '../components/ThemeSwitcher'

function Register() {
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({
    fullName: { firstName: '', lastName: '' },
    email: '',
    password: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    setSubmitting(true)

    try {
      const response = await axios.post(
        'https://chat-gpt-clone-1yzl.onrender.com/api/auth/register',
        form,
        { withCredentials: true },
      )
      if (!response.data?.user) {
        throw new Error('The server did not return the registered user.')
      }
      sessionStorage.setItem('nexora-user', JSON.stringify(response.data.user))
      navigate('/')
    } catch (error) {
      console.error('Sign-up failed:', error)
      setMessage(error.response?.data?.message || 'Unable to register. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-card" aria-labelledby="register-title">
          <div className="auth-topbar">
            <Link className="brand" to="/">
              <span className="brand-mark" aria-hidden="true">Y</span>
              Nexora
            </Link>
            <div className="auth-topbar-actions">
              <ThemeSwitcher />
              <p className="auth-topbar-note">Have an account?<Link to="/login">Log in</Link></p>
            </div>
          </div>

          <div className="auth-heading">
            <p className="eyebrow">Get started</p>
            <h1 id="register-title">Create your account</h1>
            <p className="page-description">A few details and you’re ready to go.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-fields-row">
              <div className="auth-field">
                <label htmlFor="register-first-name">First name</label>
                <input
                  autoComplete="given-name"
                  id="register-first-name"
                  name="firstName"
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    fullName: { ...current.fullName, firstName: event.target.value },
                  }))}
                  placeholder="First name"
                  required
                  type="text"
                  value={form.fullName.firstName}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="register-last-name">Last name</label>
                <input
                  autoComplete="family-name"
                  id="register-last-name"
                  name="lastName"
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    fullName: { ...current.fullName, lastName: event.target.value },
                  }))}
                  placeholder="Last name"
                  required
                  type="text"
                  value={form.fullName.lastName}
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Email address</label>
              <input
                autoComplete="email"
                id="register-email"
                name="email"
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="you@example.com"
                required
                type="email"
                value={form.email}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <input
                autoComplete="new-password"
                id="register-password"
                minLength={8}
                name="password"
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder="At least 8 characters"
                required
                type="password"
                value={form.password}
              />
            </div>

            <button className="button" disabled={submitting} type="submit">
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
            {message && <p className="auth-message" role="status">{message}</p>}
          </form>

          <p className="auth-footer">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </section>

        <aside className="auth-promo" aria-label="Nexora introduction">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">Y</span>
            Nexora
          </Link>
          <div className="promo-copy">
            <p className="eyebrow">A calmer way to get started</p>
            <h2>Good things start with one small step.</h2>
            <p>Create your space, bring your ideas, and make progress at your own pace.</p>
          </div>
          <p className="promo-note">Simple tools. Thoughtful work.</p>
        </aside>
      </div>
    </main>
  )
}

export default Register
