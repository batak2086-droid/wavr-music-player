import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from 'firebase/auth';
import {
  getFirebaseAuth,
  createGoogleProvider,
  isFirebaseConfigured,
  getFriendlyAuthError,
} from '../lib/firebase';
import { loadStore, saveStore } from '../utils/storage';
import { isWavrApp } from '../utils/platform';
import { useLibrary } from './LibraryContext';

const AuthContext = createContext(null);

const USER_CACHE_KEY = 'auth_user';

function serializeUser(fbUser) {
  if (!fbUser) return null;
  const providerId = fbUser.providerData?.[0]?.providerId || (fbUser.phoneNumber ? 'phone' : 'google.com');
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName || '',
    email: fbUser.email || '',
    phoneNumber: fbUser.phoneNumber || '',
    photoURL: fbUser.photoURL || '',
    provider: providerId,
  };
}

export function AuthProvider({ children }) {
  const { showToast } = useLibrary();
  const [user, setUser] = useState(() => loadStore(USER_CACHE_KEY, null));
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState('options'); // 'options' | 'phone'

  const recaptchaRef = useRef(null);
  const confirmationRef = useRef(null);

  const clearRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthLoading(false);
      return;
    }
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    // Complete redirect sign-in on mobile browsers if popup was blocked
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          const data = serializeUser(res.user);
          setUser(data);
          saveStore(USER_CACHE_KEY, data);
          showToast(`Signed in as ${data.displayName || data.email || data.phoneNumber}`, 'success');
        }
      })
      .catch((err) => {
        if (err?.code) showToast(getFriendlyAuthError(err), 'error');
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const data = serializeUser(fbUser);
        setUser(data);
        saveStore(USER_CACHE_KEY, data);
      } else if (typeof navigator === 'undefined' || navigator.onLine) {
        setUser(null);
        saveStore(USER_CACHE_KEY, null);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, [showToast]);

  const openAuthModal = useCallback((mode = 'options') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    clearRecaptcha();
  }, [clearRecaptcha]);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase Auth keys are not configured yet on this deployment.');
    }

    // Google blocks OAuth inside embedded Android WebView (Error 403: disallowed_useragent)
    if (isWavrApp()) {
      const targetUrl = 'https://wavr-music-player.vercel.app/?openAuth=google';
      try {
        if (window.WavrNative?.openExternal) {
          window.WavrNative.openExternal(targetUrl);
        } else {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      } catch {
        // Ignore
      }
      throw new Error('Google Sign-In opened in your browser (Google blocks login inside WebView). Phone OTP works directly here!');
    }

    const auth = getFirebaseAuth();
    const provider = createGoogleProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const data = serializeUser(result.user);
      setUser(data);
      saveStore(USER_CACHE_KEY, data);
      setAuthModalOpen(false);
      showToast(`Welcome, ${data.displayName || data.email}!`, 'success');
      return data;
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw new Error(getFriendlyAuthError(err));
    }
  }, [showToast]);

  const sendPhoneOtp = useCallback(async (fullPhoneNumber, containerId = 'wavr-recaptcha-container') => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase Auth keys are not configured yet on this deployment.');
    }
    const auth = getFirebaseAuth();
    const cleaned = String(fullPhoneNumber || '').replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
      throw new Error('Enter a valid phone number with country code (e.g. +919876543210).');
    }

    const el = document.getElementById(containerId);
    if (!el) {
      throw new Error('Verification widget failed to mount. Please reopen the sign-in modal.');
    }

    // Reset container if re-sending OTP
    clearRecaptcha();
    el.innerHTML = '';

    try {
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: 'normal',
        theme: 'dark',
      });
      recaptchaRef.current = verifier;
      await verifier.render();
      const confirmation = await signInWithPhoneNumber(auth, cleaned, verifier);
      confirmationRef.current = confirmation;
      showToast(`OTP sent to ${cleaned}`, 'success');
      return true;
    } catch (err) {
      clearRecaptcha();
      throw new Error(getFriendlyAuthError(err));
    }
  }, [clearRecaptcha, showToast]);

  const verifyPhoneOtp = useCallback(async (code) => {
    const otp = String(code || '').replace(/\D/g, '');
    if (otp.length !== 6) {
      throw new Error('Enter the 6-digit OTP code sent to your phone.');
    }
    if (!confirmationRef.current) {
      throw new Error('Please request an OTP first.');
    }
    try {
      const result = await confirmationRef.current.confirm(otp);
      const data = serializeUser(result.user);
      setUser(data);
      saveStore(USER_CACHE_KEY, data);
      confirmationRef.current = null;
      clearRecaptcha();
      setAuthModalOpen(false);
      showToast(`Signed in with ${data.phoneNumber}!`, 'success');
      return data;
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    }
  }, [clearRecaptcha, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      if (isFirebaseConfigured) {
        const auth = getFirebaseAuth();
        if (auth) await signOut(auth);
      }
    } catch {
      // Clear local session even if offline
    }
    confirmationRef.current = null;
    clearRecaptcha();
    setUser(null);
    saveStore(USER_CACHE_KEY, null);
    showToast('Signed out', 'success');
  }, [clearRecaptcha, showToast]);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      isConfigured: isFirebaseConfigured,
      authModalOpen,
      authInitialMode,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOutUser,
    }),
    [
      user,
      authLoading,
      authModalOpen,
      authInitialMode,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
