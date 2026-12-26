import React, { useState, useEffect, useRef } from 'react';
import { X, Phone, ArrowLeft, ShieldCheck, AlertCircle, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isWavrApp } from '../utils/platform';

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+971', label: '🇦🇪 +971' },
  { code: '+61', label: '🇦🇺 +61' },
  { code: '+65', label: '🇸🇬 +65' },
  { code: '+92', label: '🇵🇰 +92' },
  { code: '+880', label: '🇧🇩 +880' },
  { code: '+977', label: '🇳🇵 +977' },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z" />
      <path fill="#34A853" d="M3.6 7.3l3.2 2.3C7.6 7.4 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2-8.4 4.8z" opacity="0" />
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
    authInitialMode,
    closeAuthModal,
    signInWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
    signOutUser,
  } = useAuth();

  const [step, setStep] = useState('options'); // 'options' | 'phone' | 'otp'
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const otpInputRef = useRef(null);

  useEffect(() => {
    if (authModalOpen) {
      setStep(authInitialMode === 'phone' ? 'phone' : 'options');
      setError('');
      setOtpCode('');
      setBusy(false);
      setResendIn(0);
    }
  }, [authModalOpen, authInitialMode]);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'otp' && otpInputRef.current) {
      otpInputRef.current.focus();
    }
  }, [step]);

  // Attempt WebOTP auto-read on Android Chrome when SMS OTP arrives
  useEffect(() => {
    if (step !== 'otp' || typeof window === 'undefined' || !('OTPCredential' in window)) return undefined;
    const ac = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ['sms'] }, signal: ac.signal })
      .then((cred) => {
        if (cred?.code) {
          setOtpCode(String(cred.code).replace(/\D/g, '').slice(0, 6));
        }
      })
      .catch(() => {});
    return () => ac.abort();
  }, [step]);

  if (!authModalOpen) return null;

  const fullPhone = `${countryCode}${phoneDigits.replace(/\D/g, '')}`;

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

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    const digits = phoneDigits.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 13) {
      setError('Enter a valid mobile number (e.g. 10 digits for India).');
      return;
    }
    setBusy(true);
    try {
      await sendPhoneOtp(fullPhone, 'wavr-recaptcha-container');
      setStep('otp');
      setResendIn(30);
    } catch (err) {
      setError(err?.message || 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await verifyPhoneOtp(otpCode);
    } catch (err) {
      setError(err?.message || 'Invalid OTP code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeAuthModal}>
      <div className="modal-card auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {!user && step !== 'options' && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setError('');
                  setStep(step === 'otp' ? 'phone' : 'options');
                }}
                aria-label="Back"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <div>
              <span className="wavr-wordmark" style={{ fontSize: 24, display: 'block', lineHeight: 1 }}>
                wavr
              </span>
              <div style={{ fontSize: 12, color: 'var(--text-subdued)', marginTop: 4 }}>
                {user
                  ? 'Your Account'
                  : step === 'otp'
                  ? `Enter OTP sent to ${fullPhone}`
                  : step === 'phone'
                  ? 'Sign in with Phone OTP'
                  : 'Sign in to sync your vibe'}
              </div>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={closeAuthModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Already signed in view */}
        {user ? (
          <div className="auth-signed-in">
            <div className="auth-profile-row">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName || 'Profile'} className="auth-avatar-lg" />
              ) : (
                <div className="auth-avatar-lg auth-avatar-fallback">
                  {(user.displayName || user.email || user.phoneNumber || 'W')[0].toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#f5f2eb', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.displayName || user.phoneNumber || 'wavr Listener'}
                  </span>
                  <CheckCircle2 size={15} color="#e3d5b8" />
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-subdued)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.email || user.phoneNumber || 'Connected'}
                </div>
                <div style={{ fontSize: 11, color: '#e3d5b8', marginTop: 4, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {user.provider === 'phone' ? 'Phone OTP Verified' : 'Google Account'}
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
          <>
            {!isConfigured && (
              <div className="auth-alert warn">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Firebase setup pending:</strong> Add your <code>VITE_FIREBASE_*</code> keys on Vercel and enable{' '}
                  <strong>Google</strong> &amp; <strong>Phone</strong> providers in Firebase Console to activate live Sign-In &amp; SMS OTP.
                </div>
              </div>
            )}

            {error && (
              <div className="auth-alert error">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            {step === 'options' && (
              <div className="auth-stack">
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
                    Note: Google blocks sign-in inside Android WebView, so Google opens in Chrome. Phone OTP works directly here!
                  </div>
                )}

                <div className="auth-divider">
                  <span>or</span>
                </div>

                <button
                  type="button"
                  className="auth-btn-gold"
                  onClick={() => {
                    setError('');
                    setStep('phone');
                  }}
                >
                  <Phone size={17} />
                  <span>Continue with Phone OTP</span>
                </button>

                <div className="auth-footnote">
                  <ShieldCheck size={14} color="#e3d5b8" />
                  <span>Real SMS OTP &amp; Google OAuth powered by Firebase Authentication.</span>
                </div>
              </div>
            )}

            {step === 'phone' && (
              <form className="auth-stack" onSubmit={handleSendOtp}>
                <div className="form-field">
                  <label className="form-label" htmlFor="wavr-phone-input">Mobile Number</label>
                  <div className="auth-phone-row">
                    <select
                      className="form-input auth-cc-select"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Country code"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="wavr-phone-input"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      className="form-input"
                      placeholder="98765 43210"
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(e.target.value.replace(/[^\d\s]/g, '').slice(0, 14))}
                      autoFocus
                    />
                  </div>
                </div>

                {/* Visible Firebase reCAPTCHA widget container (required for real SMS OTP!) */}
                <div id="wavr-recaptcha-container" className="auth-recaptcha-wrap" />

                <button
                  type="submit"
                  className="auth-btn-gold"
                  disabled={busy}
                >
                  {busy ? 'Sending OTP...' : 'Send OTP SMS'}
                </button>

                <div className="auth-hint">
                  An SMS with a 6-digit verification code will be sent directly to your phone number.
                </div>
              </form>
            )}

            {step === 'otp' && (
              <form className="auth-stack" onSubmit={handleVerifyOtp}>
                <div className="form-field">
                  <label className="form-label" htmlFor="wavr-otp-input">6-Digit OTP Code</label>
                  <input
                    ref={otpInputRef}
                    id="wavr-otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="form-input auth-otp-input"
                    placeholder="• • • • • •"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>

                <button
                  type="submit"
                  className="auth-btn-gold"
                  disabled={busy || otpCode.length !== 6}
                >
                  {busy ? 'Verifying...' : 'Verify & Sign In'}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => {
                      setError('');
                      setOtpCode('');
                      setStep('phone');
                    }}
                  >
                    Change number
                  </button>
                  <button
                    type="button"
                    className="auth-link-btn"
                    disabled={resendIn > 0 || busy}
                    onClick={handleSendOtp}
                  >
                    {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
