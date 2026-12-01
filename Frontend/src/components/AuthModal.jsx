import { useEffect, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth'
import { auth, googleProvider, isFirebaseConfigured } from '../firebase'

export default function AuthModal({ isOpen, onClose }) {
  const dialogRef = useRef(null)
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  const handleGoogleSignIn = async () => {
    if (!auth || !googleProvider) return
    setLoading(true)
    setError('')
    try {
      await signInWithPopup(auth, googleProvider)
      onClose()
    } catch (err) {
      if (err?.code === 'auth/unauthorized-domain') {
        const host = window.location.hostname
        setError(
          `Domain "${host}" is not authorized for Google Sign-In. Open the app on http://localhost:5173 or add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`
        )
      } else {
        setError(err.message || 'Google sign-in failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!auth) return
    setLoading(true)
    setError('')
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() })
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      }
      onClose()
    } catch (err) {
      setError(err.message?.replace('Firebase: ', '') || 'Authentication failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onClose={onClose}
      aria-labelledby="auth-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <p className="section-eyebrow" style={{ marginBottom: '4px' }}>PERSONAL ACCOUNT</p>
            <h3 id="auth-modal-title" className="modal-title">
              {mode === 'signin' ? 'Welcome back to DietAI' : 'Create your DietAI profile'}
            </h3>
          </div>
          <button type="button" className="log-remove-btn" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        {!isFirebaseConfigured ? (
          <div className="error-banner">
            Firebase environment variables are not configured yet.
          </div>
        ) : (
          <>
            {error && <div className="error-banner" role="alert">{error}</div>}

            <button
              type="button"
              className="btn-secondary btn-full"
              style={{ marginBottom: '14px' }}
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              Continue with Google
            </button>

            <div className="modal-divider">
              <span>or with email</span>
            </div>

            <form onSubmit={handleSubmit}>
              {mode === 'signup' && (
                <div className="field-group">
                  <label htmlFor="auth-name" className="field-label">Full name</label>
                  <input
                    id="auth-name"
                    type="text"
                    className="input-control"
                    placeholder="John"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="field-group">
                <label htmlFor="auth-email" className="field-label">Email address</label>
                <input
                  id="auth-email"
                  type="email"
                  className="input-control"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="auth-password" className="field-label">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    className="input-control password-control"
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-primary btn-full" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <p className="modal-switch">
              {mode === 'signin' ? (
                <>
                  New to DietAI?{' '}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => { setMode('signup'); setError('') }}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => { setMode('signin'); setError('') }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          </>
        )}
      </div>
    </dialog>
  )
}
