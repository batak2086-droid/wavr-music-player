import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  GoogleAuthProvider,
  getRedirectResult,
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
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName || '',
    email: fbUser.email || '',
    photoURL: fbUser.photoURL || '',
    provider: 'google.com',
  };
}

export function AuthProvider({ children }) {
  const { showToast } = useLibrary();
  const [user, setUser] = useState(() => loadStore(USER_CACHE_KEY, null));
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const autoPromptedRef = useRef(false);

  // Automatically show the Sign-In popup on launch whenever user is signed out (and online)
  useEffect(() => {
    if (authLoading || user || autoPromptedRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    autoPromptedRef.current = true;
    setAuthModalOpen(true);
  }, [authLoading, user]);

  // Receive Google OAuth tokens returned from the in-app Android Custom Tab sheet (wavr://auth)
  useEffect(() => {
    const handleNativeAuth = async (payload) => {
      if (!payload) return;
      if (payload.error) {
        showToast(payload.error, 'error');
        return;
      }
      if (!payload.idToken && !payload.accessToken) {
        showToast('Could not complete Google Sign-In. Please try again.', 'error');
        return;
      }
      const auth = getFirebaseAuth();
      if (!auth) return;
      try {
        const cred = GoogleAuthProvider.credential(
          payload.idToken || null,
          payload.accessToken || null
        );
        const result = await signInWithCredential(auth, cred);
        const data = serializeUser(result.user);
        setUser(data);
        saveStore(USER_CACHE_KEY, data);
        setAuthModalOpen(false);
        showToast(`Welcome, ${data.displayName || data.email}!`, 'success');
      } catch (err) {
        showToast(getFriendlyAuthError(err), 'error');
      }
    };

    window.onWavrNativeAuth = handleNativeAuth;
    return () => {
      if (window.onWavrNativeAuth === handleNativeAuth) {
        delete window.onWavrNativeAuth;
      }
    };
  }, [showToast]);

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

    // Skip redirect handler here when dedicated NativeAuthScreen is active inside Custom Tab
    const isNativeAuthRoute =
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).get('nativeAuth') === '1' ||
        sessionStorage.getItem('wavr_native_auth') === '1');

    if (!isNativeAuthRoute) {
      getRedirectResult(auth)
        .then((res) => {
          if (res?.user) {
            const data = serializeUser(res.user);
            setUser(data);
            saveStore(USER_CACHE_KEY, data);
            showToast(`Signed in as ${data.displayName || data.email}`, 'success');
          }
        })
        .catch((err) => {
          if (err?.code) showToast(getFriendlyAuthError(err), 'error');
        });
    }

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

  const openAuthModal = useCallback(() => {
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured) {
      throw new Error('Google Sign-In is almost ready — Firebase config keys need to be added on Vercel.');
    }

    // Inside Android APK: open official in-app Custom Tab sheet that returns straight into wavr via wavr://auth!
    if (isWavrApp()) {
      if (window.WavrNative?.startGoogleAuth) {
        window.WavrNative.startGoogleAuth();
        return null;
      }
      // Fallback hint for older APK < v2.5.0
      throw new Error('Please update to wavr v2.5 APK for seamless in-app Google Sign-In!');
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

  const signOutUser = useCallback(async () => {
    try {
      if (isFirebaseConfigured) {
        const auth = getFirebaseAuth();
        if (auth) await signOut(auth);
      }
    } catch {
      // Clear local session even if offline
    }
    setUser(null);
    saveStore(USER_CACHE_KEY, null);
    showToast('Signed out', 'success');
  }, [showToast]);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      isConfigured: isFirebaseConfigured,
      authModalOpen,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signOutUser,
    }),
    [user, authLoading, authModalOpen, openAuthModal, closeAuthModal, signInWithGoogle, signOutUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
