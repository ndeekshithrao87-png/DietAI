import { useId } from 'react'

export default function Navbar({
  apiOnline,
  geminiReady,
  user,
  dailyCalorieTarget,
  canInstall,
  onInstallApp,
  onOpenAuth,
  onOpenProfile,
  onSignOut,
}) {
  const menuId = useId()

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand-link" href="#top">
          <span className="brand-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </span>
          <span>DietAI</span>
        </a>

        <nav aria-label="Primary">
          <ul className="nav-links">
            <li><a href="#analyzer">Analyzer</a></li>
            <li><a href="#daily-log">Daily Log</a></li>
            <li><a href="#how-it-works">How It Works</a></li>
          </ul>
        </nav>

        <div className="header-actions">
          <div className={`status-pill ${apiOnline ? '' : 'offline'}`} title="Backend API status">
            <span className="status-dot" aria-hidden="true" />
            <span className="status-text">
              {apiOnline
                ? geminiReady
                  ? 'API online · Gemini'
                  : 'API online'
                : 'Backend offline'}
            </span>
          </div>

          <button
            type="button"
            className="nav-pill-btn"
            onClick={onOpenProfile}
            title="Set your personal calorie & macro targets"
          >
            Goal: {dailyCalorieTarget?.toLocaleString() || '2,200'} kcal
          </button>

          {canInstall && (
            <button
              type="button"
              className="nav-pill-btn"
              onClick={onInstallApp}
              title="Install DietAI as an Android app"
            >
              Install App
            </button>
          )}

          {user ? (
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {(user.displayName || user.email || 'U')[0].toUpperCase()}
              </span>
              <span className="user-name">
                {user.displayName ? user.displayName.split(' ')[0] : user.email?.split('@')[0]}
              </span>
              <button
                type="button"
                className="signout-btn"
                onClick={onSignOut}
                title="Sign out"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary nav-signin-btn" onClick={onOpenAuth}>
              Sign in
            </button>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            popoverTarget={menuId}
            aria-controls={menuId}
          >
            Menu
          </button>

          <div
            id={menuId}
            popover="auto"
            className="mobile-popover"
          >
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '8px' }}>
              <li><a href="#analyzer">Analyzer</a></li>
              <li><a href="#daily-log">Daily Log</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li>
                <button type="button" className="link-btn" onClick={onOpenProfile}>
                  Personal Goals ({dailyCalorieTarget} kcal)
                </button>
              </li>
              {canInstall && (
                <li>
                  <button type="button" className="link-btn" onClick={onInstallApp}>
                    Install Android App
                  </button>
                </li>
              )}
              <li>
                {user ? (
                  <button type="button" className="link-btn" onClick={onSignOut}>
                    Sign out
                  </button>
                ) : (
                  <button type="button" className="link-btn" onClick={onOpenAuth}>
                    Sign in / Sync
                  </button>
                )}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </header>
  )
}
