export function Navbar({ activePage, user, onNavigate, onOpenAuth, onSignOut }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          onClick={() => onNavigate('events')}
          aria-label="Incubyte Booking Show (IBS) Home"
          className="brand-btn"
        >
          <span className="brand-full">Incubyte Booking Show (IBS)</span>
          <span className="brand-short">IBS</span>
        </button>

        <nav aria-label="Primary navigation" className="primary-nav">
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className={`nav-link ${activePage === 'events' ? 'active' : ''}`}
          >
            Events
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className={`nav-link ${activePage === 'bookings' ? 'active' : ''}`}
          >
            My Bookings
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`nav-link ${activePage === 'admin' ? 'active' : ''}`}
            >
              Manage
            </button>
          )}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              <span className="header-user-name">{user.name}</span>
              <button type="button" onClick={onSignOut} className="btn btn-secondary btn-sm">
                Sign Out
              </button>
            </>
          ) : (
            <button type="button" onClick={onOpenAuth} className="btn btn-primary btn-sm">
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
