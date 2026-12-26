import React, { useEffect, useState } from 'react';
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
} from 'firebase/auth';
import { CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import {
  getFirebaseAuth,
  createGoogleProvider,
  getFriendlyAuthError,
} from '../lib/firebase';

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z" />
      <path fill="#4285F4" d="M21.6 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.4-1.2 2.6-2.5 3.4l3.1 2.4c1.8-1.7 3.5-4.4 3.5-8.4z" />
      <path fill="#FBBC05" d="M6.8 14.4c-.3-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4L3.6 7.1C2.9 8.6 2.5 10.2 2.5 12s.4 3.4 1.1 4.9l3.2-2.5z" />
      <path fill="#34A853" d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 1-3.3 1-2.5 0-4.7-1.7-5.4-4l-3.2 2.5c1.6 3.1 4.8 5.3 8.6 5.3z" />
    </svg>
  );
}

function buildDeepLinkFromResult(res) {
  const cred = GoogleAuthProvider.credentialFromResult(res);
  const params = new URLSearchParams();
  if (cred?.idToken) params.set('idToken', cred.idToken);
  if (cred?.accessToken) params.set('accessToken', cred.accessToken);
  if (res?.user?.displayName) params.set('name', res.user.displayName);
  if (res?.user?.email) params.set('email', res.user.email);
  if (res?.user?.photoURL) params.set('photo', res.user.photoURL);
  return `wavr://auth?${params.toString()}`;
}

export function NativeAuthScreen() {
  const [status, setStatus] = useState('ready'); // ready | busy | done | error
  const [returnUrl, setReturnUrl] = useState('');
  const [error, setError] = useState('');
  const [userName, setUserName] = useState('');

  const completeReturn = (res) => {
    const link = buildDeepLinkFromResult(res);
    setUserName(res?.user?.displayName || res?.user?.email || 'wavr Listener');
    setReturnUrl(link);
    setStatus('done');
    sessionStorage.removeItem('wavr_native_auth');
    try {
      window.location.replace(link);
    } catch {
      // User can tap Return to wavr button below
    }
  };

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError('Firebase auth is not configured.');
      setStatus('error');
      return;
    }

    sessionStorage.setItem('wavr_native_auth', '1');

    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          completeReturn(res);
        }
      })
      .catch((err) => {
        setError(getFriendlyAuthError(err));
        setStatus('error');
      });
  }, []);

  const handleGoogleTap = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    setError('');
    setStatus('busy');
    const provider = createGoogleProvider();
    try {
      const res = await signInWithPopup(auth, provider);
      if (res?.user) {
        completeReturn(res);
      }
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
        return;
      }
      setError(getFriendlyAuthError(err));
      setStatus('error');
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'radial-gradient(circle at top, rgba(227,213,184,0.14) 0%, #070706 55%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        color: '#f5f2eb',
      }}
    >
      <div className="modal-card auth-modal-card" style={{ textAlign: 'center', gap: 18 }}>
        <div>
          <span className="wavr-wordmark" style={{ fontSize: 34, display: 'block' }}>
            wavr
          </span>
          <div style={{ fontSize: 13, color: 'var(--text-subdued)', marginTop: 6 }}>
            In-App Google Sign-In
          </div>
        </div>

        {status === 'done' ? (
          <div className="auth-stack">
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <CheckCircle2 size={44} color="#e3d5b8" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>Signed in as {userName}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-subdued)' }}>
              Returning straight into wavr app...
            </div>
            <a
              href={returnUrl}
              className="auth-btn-gold"
              style={{ textDecoration: 'none' }}
            >
              <ArrowLeft size={16} />
              <span>Return to wavr App</span>
            </a>
          </div>
        ) : (
          <div className="auth-stack">
            {error && (
              <div className="auth-alert error" style={{ textAlign: 'left' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="auth-btn-google"
              disabled={status === 'busy'}
              onClick={handleGoogleTap}
            >
              <GoogleIcon />
              <span>{status === 'busy' ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>

            <div className="auth-hint">
              Pick your Google account — you will return straight back inside the wavr app automatically.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
