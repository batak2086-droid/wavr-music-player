import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, AlertCircle, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isWavrApp } from '../utils/platform';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z" />
      <path fill="#4285F4" d="M21.6 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.4-1.2 2.6-2.5 3.4l3.1 2.4c1.8-1.7 3.5-4.4 3.5-8.4z" />
      <path fill="#FBBC05" d="M6.8 14.4c-.3-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4L3.6 7.1C2.9 8.6 2.5 10.2 2.5 12s.4 3.4 1.1 4.9l3.2-2.5z" />
      <path fill="#34A853" d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 1-3.3 1-2.5 0-4.7-1.7-5.4-4l-3.2 2.5c1.6 3.1 4.8 5.3 8.6 5.3z" />
    </svg>
  );
}

export function AuthModal() {
  const {
    user,
    isConfigured,
    authModalOpen,
    closeAuthModal,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authModalOpen) {
      setError('');
      setBusy(false);
    }
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ flexDirection: 'column', gap: 14 }} onClick={closeAuthModal}>
      <div className="modal-card auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="wavr-wordmark" style={{ fontSize: 26, display: 'block', lineHeight: 1 }}>
              wavr
            </span>
            <div style={{ fontSize: 12.5, color: 'var(--text-subdued)', marginTop: 5 }}>
              {user ? 'Your Google Account' : 'Sign in with Google'}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={closeAuthModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {user ? (
          <div className="auth-signed-in">
            <div className="auth-profile-row">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'Profile'} className="auth-avatar-lg" />
              ) : (
                <div className="auth-avatar-lg auth-avatar-fallback">
                  {(user.displayName || user.email || 'W')[0].toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#f5f2f2', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.displayName || 'wavr Listener'}
                  </span>
                  <CheckCircle2 size={15} color="#e52e3d" />
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-subdued)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.email || 'Connected via Google'}
                </div>
                <div style={{ fontSize: 11, color: '#e52e3d', marginTop: 4, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Google Account
                </div>
              </div>
            </div>
            <button
              type="button"
              className="auth-btn-secondary"
              style={{ color: '#ff7a85', borderColor: 'rgba(255,122,133,0.35)' }}
              onClick={async () => {
                await signOutUser();
                closeAuthModal();
              }}
            >
              <LogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="auth-stack">
            {!isConfigured && (
              <div className="auth-alert warn">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>One step left:</strong> Add your free Firebase project&apos;s{' '}
                  <code>VITE_FIREBASE_*</code> keys on Vercel and enable <strong>Google</strong> in Firebase Console to activate live sign-in.
                </div>
              </div>
            )}

            {error && (
              <div className="auth-alert error">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="auth-btn-google"
              disabled={busy}
              onClick={handleGoogle}
            >
              <GoogleIcon />
              <span>{busy ? 'Opening Google...' : 'Continue with Google'}</span>
            </button>

            {isWavrApp() && (
              <div className="auth-hint">
                Pick your Google account directly inside wavr — no browser redirect.
              </div>
            )}

            <div className="auth-footnote">
              <ShieldCheck size={14} color="#e52e3d" />
              <span>100% Free &amp; Secure Google OAuth via Firebase Authentication.</span>
            </div>
          </div>
        )}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: '0.03em',
          color: 'rgba(245, 242, 235, 0.78)',
        }}
      >
        Made by <strong style={{ color: '#e52e3d', fontWeight: 800 }}>Harsh Tiwari</strong>
      </div>
    </div>
  );
}
