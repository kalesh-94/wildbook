import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config';
import './ResetPassword.css';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { openAuth } = useAuth();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDone(true);
      } else {
        setError(typeof data.detail === 'string' ? data.detail : 'Could not reset password.');
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const goLogin = () => {
    navigate('/');
    openAuth();
  };

  return (
    <div className="reset-page">
      <div className="reset-card">
        <h2 className="reset-title">Reset Password</h2>

        {!token ? (
          <>
            <div className="reset-error">This reset link is invalid or has expired.</div>
            <button className="btn btn-primary reset-submit" onClick={goLogin}>Back to Login</button>
          </>
        ) : done ? (
          <>
            <div className="reset-info">Password updated successfully. You can now log in.</div>
            <button className="btn btn-primary reset-submit" onClick={goLogin}>Login</button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="reset-form">
            {error && <div className="reset-error">{error}</div>}
            <div className="reset-field">
              <label>New Password</label>
              <input
                type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                required minLength={8} autoFocus
              />
            </div>
            <div className="reset-field">
              <label>Confirm New Password</label>
              <input
                type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required
              />
            </div>
            <button type="submit" className="btn btn-primary reset-submit" disabled={submitting}>
              {submitting ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
