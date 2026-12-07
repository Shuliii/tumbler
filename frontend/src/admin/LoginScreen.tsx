/** Staff login: one shared shop password for the prototype. */
import { useState } from 'react';
import { login } from '../api';

export function LoginScreen({ onLoggedIn }: { onLoggedIn(): void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(password);
      onLoggedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="dialog login" onSubmit={submit}>
        <h2>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={22} height={22} /> Shop login
        </h2>
        <p className="muted">Staff only: orders and printing.</p>
        <label className="field">
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="dialog-actions">
          <button type="submit" className="primary-btn" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </div>
      </form>
    </div>
  );
}
