import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { API_URL } from '../../config';
import './MyProfile.css';

type Msg = { type: 'ok' | 'err'; text: string } | null;

export default function MyProfile() {
  const { isAuthenticated, loading: authLoading, user, openAuth, reloadUser } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<Msg>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<Msg>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      openAuth();
      return;
    }
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
    }
  }, [authLoading, isAuthenticated, user, openAuth]);

  const token = () => localStorage.getItem('user_token');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ full_name: fullName.trim() || null, phone: phone.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setProfileMsg({ type: 'ok', text: 'Profile updated.' });
        await reloadUser();
      } else {
        setProfileMsg({ type: 'err', text: typeof data.detail === 'string' ? data.detail : 'Could not update profile.' });
      }
    } catch {
      setProfileMsg({ type: 'err', text: 'Could not reach the server. Please try again.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 8) {
      setPwMsg({ type: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/me/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ current_password: currentPw || null, new_password: newPw }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPwMsg({ type: 'ok', text: data.message || 'Password changed successfully.' });
        setCurrentPw('');
        setNewPw('');
        setConfirmPw('');
      } else {
        setPwMsg({ type: 'err', text: typeof data.detail === 'string' ? data.detail : 'Could not change password.' });
      }
    } catch {
      setPwMsg({ type: 'err', text: 'Could not reach the server. Please try again.' });
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-inner container">
        <div className="profile-header">
          <div>
            <button className="btn-ghost" onClick={() => navigate('/')}>‹ Back to Home</button>
            <h2 className="profile-title">My <em>Profile</em></h2>
          </div>
          <button className="btn btn-outline" onClick={() => navigate('/account')}>My Orders</button>
        </div>

        {!isAuthenticated && !authLoading ? (
          <div className="profile-empty">
            <p>Please log in to view your profile.</p>
            <button className="btn btn-primary" onClick={() => openAuth()}>Login / Sign Up</button>
          </div>
        ) : (
          <div className="profile-grid">
            {/* Account details + edit */}
            <div className="profile-card">
              <h3 className="profile-card-title">Account details</h3>
              <div className="profile-readonly">
                <span>Email</span>
                <strong>{user?.email}</strong>
              </div>
              <form onSubmit={saveProfile} className="profile-form">
                <label>
                  Full name
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={255} placeholder="Your name" />
                </label>
                <label>
                  Phone
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 98XXXXXXXX" />
                </label>
                <button className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving…' : 'Save changes'}
                </button>
                {profileMsg && <p className={`profile-msg profile-msg--${profileMsg.type}`}>{profileMsg.text}</p>}
              </form>
            </div>

            {/* Change password */}
            <div className="profile-card">
              <h3 className="profile-card-title">Change password</h3>
              <form onSubmit={changePassword} className="profile-form">
                <label>
                  Current password
                  <input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Leave blank if you signed in with Google"
                  />
                </label>
                <label>
                  New password
                  <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 8 characters" />
                </label>
                <label>
                  Confirm new password
                  <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
                </label>
                <button className="btn btn-primary" disabled={savingPw}>
                  {savingPw ? 'Updating…' : 'Update password'}
                </button>
                {pwMsg && <p className={`profile-msg profile-msg--${pwMsg.type}`}>{pwMsg.text}</p>}
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
