import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config';
import GoogleButton from './GoogleButton';
import './AuthModal.css';

type View = 'login' | 'signup' | 'forgot';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

export default function AuthModal() {
  const { authModalOpen, closeAuth, login, register, notifyAuthSuccess } = useAuth();
  const [view, setView] = useState<View>('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // form fields
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');

  if (!authModalOpen) return null;

  const reset = () => {
    setError('');
    setInfo('');
  };

  const switchView = (v: View) => {
    reset();
    setView(v);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    setSubmitting(true);
    try {
      await login(identifier, password);
      notifyAuthSuccess();
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    // Phone is optional, but if provided it must be a valid 10-digit Indian mobile.
    if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number, or leave it blank.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ full_name: fullName, email, phone: phone || undefined, password });
      notifyAuthSuccess();
    } catch (err: any) {
      setError(err.message || 'Could not create account');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json().catch(() => ({}));
      setInfo(data.message || 'If an account exists for that email, a reset link has been sent.');
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-overlay" onClick={closeAuth}>
      <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
        <button className="auth-close" onClick={closeAuth} aria-label="Close">✕</button>

        {view !== 'forgot' && (
          <div className="auth-tabs">
            <button
              className={`auth-tab ${view === 'login' ? 'auth-tab--active' : ''}`}
              onClick={() => switchView('login')}
            >
              Login
            </button>
            <button
              className={`auth-tab ${view === 'signup' ? 'auth-tab--active' : ''}`}
              onClick={() => switchView('signup')}
            >
              Sign Up
            </button>
          </div>
        )}

        {error && <div className="auth-error">{error}</div>}
        {info && <div className="auth-info">{info}</div>}

        {/* ---------- LOGIN ---------- */}
        {view === 'login' && (
          <form className="auth-form" onSubmit={handleLogin}>
            <h2 className="auth-title">Welcome Back</h2>
            <div className="auth-field">
              <label>Email or Phone Number</label>
              <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus />
            </div>
            <div className="auth-field">
              <label>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
              {submitting ? 'Logging in…' : 'Login'}
            </button>
            <button type="button" className="auth-link" onClick={() => switchView('forgot')}>
              Forgot Password?
            </button>
            {GOOGLE_CLIENT_ID && (
              <>
                <div className="auth-divider"><span>OR</span></div>
                <div className="auth-google-slot"><GoogleButton onError={setError} /></div>
              </>
            )}
          </form>
        )}

        {/* ---------- SIGN UP ---------- */}
        {view === 'signup' && (
          <form className="auth-form" onSubmit={handleSignup}>
            <h2 className="auth-title">Create Account</h2>
            <div className="auth-field">
              <label>Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoFocus />
            </div>
            <div className="auth-field">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="auth-field">
              <label>Phone Number <span className="auth-optional">(optional)</span></label>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="10-digit mobile"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </div>
            <div className="auth-field">
              <label>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </div>
            <div className="auth-field">
              <label>Confirm Password</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
              {submitting ? 'Creating…' : 'Continue'}
            </button>
            {GOOGLE_CLIENT_ID && (
              <>
                <div className="auth-divider"><span>OR</span></div>
                <div className="auth-google-slot"><GoogleButton onError={setError} /></div>
              </>
            )}
          </form>
        )}

        {/* ---------- FORGOT PASSWORD ---------- */}
        {view === 'forgot' && (
          <form className="auth-form" onSubmit={handleForgot}>
            <h2 className="auth-title">Forgot Password</h2>
            <p className="auth-subtext">Enter your email and we'll send you a reset link.</p>
            <div className="auth-field">
              <label>Email</label>
              <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required autoFocus />
            </div>
            <button type="submit" className="btn btn-primary auth-submit" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send Reset Link'}
            </button>
            <button type="button" className="auth-link" onClick={() => switchView('login')}>
              ‹ Back to Login
            </button>
          </form>
        )}
      </div>
    </div>
  );
}