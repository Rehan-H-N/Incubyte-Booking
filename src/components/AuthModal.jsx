import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiClient, ApiError } from '../api/client.js';

export function AuthModal({ open, hasAdmin, onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (hasAdmin && mode === 'admin-setup') {
      setMode('login');
    }
  }, [hasAdmin, mode]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await apiClient.login({ email, password });
        onAuthenticated(res.token, res.user);
      } else if (mode === 'register') {
        const res = await apiClient.register({ name, email, password });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiClient.setupAdmin({ name, email, password });
        onAuthenticated(res.token, res.user);
      }
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="auth-modal-title" className="modal-title">
            {mode === 'login'
              ? 'Sign in to Incubyte Booking Show (IBS)'
              : mode === 'register'
                ? 'Create an account'
                : 'Claim Organizer Admin'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="icon-btn"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="auth-tabs">
          <div role="tablist" className="auth-tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`segmented-tab ${mode === 'login' ? 'active' : ''}`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`segmented-tab ${mode === 'register' ? 'active' : ''}`}
            >
              Register
            </button>
            {!hasAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'admin-setup'}
                onClick={() => {
                  setMode('admin-setup');
                  setError(null);
                }}
                className={`segmented-tab ${mode === 'admin-setup' ? 'active' : ''}`}
              >
                Admin Setup
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {mode === 'admin-setup' && (
            <p className="summary-box" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              First-run organizer setup: create the single administrator account to manage events
              and seat inventory. This option locks automatically once claimed.
            </p>
          )}

          {mode !== 'login' && (
            <div>
              <label htmlFor="auth-name" className="field-label">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="field-input"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="field-label">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="field-label">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="field-input"
            />
          </div>

          {error && (
            <div role="alert" className="alert-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary"
            style={{ width: '100%' }}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Claim Organizer Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
