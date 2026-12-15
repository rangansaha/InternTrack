import React, { useState } from 'react';
import { loginUser, registerUser } from './api.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

export default function AuthPanel({ onAuthenticated, initialNotice = '' }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  function switchMode(nextMode) {
    if (submitting) return;
    setMode(nextMode);
    setError('');
    setFieldErrors({});
  }

  function validateClient() {
    const errors = {};
    if (mode === 'register') {
      const trimmedName = name.trim();
      if (!trimmedName || trimmedName.length > 80) {
        errors.name = 'Enter 1–80 characters.';
      }
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || normalizedEmail.length > 254 || !EMAIL_RE.test(normalizedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (mode === 'register') {
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters.';
      } else if (utf8ByteLength(password) > 72) {
        errors.password = 'Password must not exceed 72 bytes.';
      }
    } else if (!password) {
      errors.password = 'Enter your password.';
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError('Please correct the highlighted fields.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const authenticatedUser = mode === 'register'
        ? await registerUser({ name: name.trim(), email: email.trim(), password })
        : await loginUser({ email: email.trim(), password });
      setPassword('');
      onAuthenticated(authenticatedUser);
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-shell">
      <div className="panel auth-panel" aria-labelledby="auth-title">
        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab secondary'}
            aria-pressed={mode === 'login'}
            onClick={() => switchMode('login')}
            disabled={submitting}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth-tab active' : 'auth-tab secondary'}
            aria-pressed={mode === 'register'}
            onClick={() => switchMode('register')}
            disabled={submitting}
          >
            Create account
          </button>
        </div>

        <h2 id="auth-title">
          {mode === 'register' ? 'Create your InternTrack account' : 'Sign in to InternTrack'}
        </h2>
        <p className="muted">
          {mode === 'register'
            ? 'Your internship applications are isolated to your account.'
            : 'Sign in to access your private internship tracker.'}
        </p>

        {initialNotice && !error && (
          <p className="stale-banner" role="status">{initialNotice}</p>
        )}

        <form onSubmit={handleSubmit} noValidate aria-labelledby="auth-title">
          <fieldset disabled={submitting}>
            {mode === 'register' && (
              <>
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Rangan Saha"
                  value={name}
                  onChange={e => {
                    setName(e.target.value);
                    setFieldErrors(prev => ({ ...prev, name: undefined }));
                  }}
                  required
                  maxLength={80}
                  aria-invalid={!!fieldErrors.name}
                  aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                />
                {fieldErrors.name && (
                  <small id="auth-name-error" className="field-error">{fieldErrors.name}</small>
                )}
              </>
            )}

            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="student@example.com"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                setFieldErrors(prev => ({ ...prev, email: undefined }));
              }}
              required
              maxLength={254}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
            />
            {fieldErrors.email && (
              <small id="auth-email-error" className="field-error">{fieldErrors.email}</small>
            )}

            <label htmlFor="auth-password">Password</label>
            <div className="password-row">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  setFieldErrors(prev => ({ ...prev, password: undefined }));
                }}
                required
                aria-invalid={!!fieldErrors.password}
                aria-describedby={fieldErrors.password ? 'auth-password-error' : (mode === 'register' ? 'auth-password-hint' : undefined)}
              />
              <button
                type="button"
                className="secondary button-sm"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(prev => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {mode === 'register' && (
              <small id="auth-password-hint" className="field-hint">
                8–72 characters (UTF-8 bytes). Fictional data only.
              </small>
            )}
            {fieldErrors.password && (
              <small id="auth-password-error" className="field-error">{fieldErrors.password}</small>
            )}

            <button type="submit">
              {submitting
                ? (mode === 'register' ? 'Creating account…' : 'Signing in…')
                : (mode === 'register' ? 'Create account' : 'Sign in')}
            </button>
          </fieldset>
        </form>

        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
