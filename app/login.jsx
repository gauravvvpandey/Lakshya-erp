'use client';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, LockKeyhole, UserRound, RefreshCw, ShieldCheck } from 'lucide-react';

async function request(data) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch('/api/admin', {
      ...(data
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Lakshya': '1' },
            body: JSON.stringify(data),
          }
        : { cache: 'no-store' }),
      signal: controller.signal,
    });
    const result = await r.json().catch(() => null);
    if (!r.ok) throw new Error(result?.error || 'Please try again.');
    return result || {};
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Connection timed out. Please retry.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function Field({ label, name, secret = false, existing = false, value }) {
  const [show, toggle] = useState(false);
  return (
    <label>
      {label}
      <span className="loginField">
        {secret ? <LockKeyhole /> : <UserRound />}
        <input
          name={name}
          defaultValue={value}
          autoComplete={secret ? (existing ? 'current-password' : 'new-password') : 'username'}
          autoCapitalize="none"
          spellCheck={false}
          type={secret && !show ? 'password' : 'text'}
          required
          placeholder={secret ? (existing ? 'Enter password' : 'At least 8 characters') : 'Enter admin ID'}
        />
        {secret && (
          <button
            type="button"
            aria-label={(show ? 'Hide ' : 'Show ') + label}
            onClick={() => toggle(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </span>
    </label>
  );
}

export default function Access({ children }) {
  const [state, set] = useState(null);
  const [busy, B] = useState(false);
  const [error, E] = useState('');
  const [message, N] = useState('');
  const [manage, M] = useState(false);
  const [target, T] = useState(0);

  const user = state?.id;
  const setup = state?.setup;
  const changing = user && manage;

  async function refresh() {
    try {
      E('');
      const s = await request();
      set(s);
      return s;
    } catch {
      set({ offline: true });
      E('Unable to verify access. Check your connection and retry.');
      return null;
    }
  }

  useEffect(() => {
    refresh();
    const show = (e) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener('pageshow', show);
    return () => window.removeEventListener('pageshow', show);
  }, []);

  useEffect(() => {
    if (!user) return;
    const expire = () => {
      if (Date.now() >= state.expires) location.reload();
    };
    const check = async () => {
      if (document.visibilityState === 'visible') {
        expire();
        try {
          const s = await request();
          if (s.id !== user || s.expires !== state.expires) location.reload();
        } catch {
          /* Temporary mobile connection error must not interrupt active work. */
        }
      }
    };
    const timer = setTimeout(() => location.reload(), Math.max(0, state.expires - Date.now()));
    const poll = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', check);
    };
  }, [user, state?.expires]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    B(true);
    E('');
    N('');
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      if (
        (setup || changing) &&
        [data.password, ...(setup ? [data.second] : [])].some((p) => Array.from(p).length < 8)
      ) {
        throw Error('Use at least 8 characters for each new password.');
      }
      if (changing && data.password !== data.confirm) {
        throw Error('The new passwords do not match.');
      }
      const result = await request({
        ...data,
        action: changing ? 'change' : setup ? 'setup' : 'login',
        target: String(target),
      });
      M(false);
      const next = await refresh();
      if (result.created) N('Both admin accounts are ready. Sign in with your ID.');
      else if (result.changed) N('Login updated. Previous sessions for that ID have ended.');
      else if (!next?.id) E('Sign-in could not be saved. Open the site directly and allow cookies.');
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }

  async function logout() {
    try {
      await request({ action: 'logout' });
      location.replace(location.href);
    } catch {
      alert('Sign out failed. Please reconnect and try again.');
    }
  }

  if (!state) {
    return (
      <main className="splash" role="status">
        <span className="brandLockup" role="img" aria-label="Opening Lakshya" />
        <small className="splash-sub">Opening workspace…</small>
      </main>
    );
  }

  if (user && !manage) {
    return (
      <>
        {children(
          state,
          () => {
            T(state.slot);
            M(true);
            E('');
            N('');
          },
          logout,
        )}
        {message && (
          <button className="toast" onClick={() => N('')}>
            {message} ×
          </button>
        )}
      </>
    );
  }

  return (
    <div className="authFrame">
      <section className="authCard">
        <span className="brandLockup" role="img" aria-label="Lakshya" />
        {state.sandbox && (
          <div className="sandbox-pill">
            <ShieldCheck /> Isolated Sandbox · Synthetic Preview Mode
          </div>
        )}
        <h1>{changing ? 'Admin access' : setup ? 'Set up your two admins' : 'Admin login'}</h1>
        <p>
          {changing
            ? 'Changing a login signs that admin out on all devices.'
            : setup
              ? 'Choose two distinct admin IDs and separate passwords (8+ characters). Both share one student register.'
              : 'Sign in to Lakshya Educational Hub ERP 2.0.'}
        </p>
        {changing && state.slot === 0 && (
          <div className="accountTabs">
            {state.ids.map((id, i) => (
              <button
                key={i}
                type="button"
                className={i === target ? 'primary' : ''}
                onClick={() => {
                  T(i);
                  E('');
                }}
              >
                {i ? 'Second admin' : 'Owner'}
              </button>
            ))}
          </div>
        )}
        {!state.offline && (
          <form key={String(setup) + target} onSubmit={submit}>
            {changing && <Field name="current" label="Your current password" secret existing />}
            <Field
              name="id"
              label={setup ? 'Your ID · Owner' : 'Admin ID'}
              value={changing ? state.ids[state.slot === 0 ? target : 0] : ''}
            />
            <Field
              name="password"
              label={changing ? 'New password' : setup ? 'Your password' : 'Password'}
              secret
              existing={!changing && !setup}
            />
            {changing && <Field name="confirm" label="Confirm new password" secret />}
            {setup && (
              <>
                <Field
                  name="setupCode"
                  label={
                    state.sandbox
                      ? 'Sandbox setup code (min 4 chars)'
                      : 'Private owner setup code'
                  }
                  secret
                  existing
                />
                <div className="authDivider" />
                <Field name="other" label="Second admin ID" />
                <Field name="second" label="Second admin password" secret />
                <small>
                  IDs are case-sensitive with no special character limits. Passwords require 8+ characters.
                </small>
              </>
            )}
            {message && <small className="hint">{message}</small>}
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? 'Please wait…'
                : changing
                  ? 'Save login'
                  : setup
                    ? 'Create both accounts'
                    : 'Sign in'}
            </button>
            {changing && (
              <button type="button" disabled={busy} onClick={() => M(false)}>
                Cancel
              </button>
            )}
          </form>
        )}
        {state.offline && (
          <div className="offline-box">
            <p role="alert" className="error">{error}</p>
            <button type="button" className="primary" onClick={refresh}>
              <RefreshCw /> Retry connection
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
