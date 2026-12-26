import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const env = import.meta.env || {};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

let cachedApp = null;
let cachedAuth = null;

export function getFirebaseAuth() {
  if (!isFirebaseConfigured) return null;
  if (cachedAuth) return cachedAuth;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  cachedAuth = getAuth(cachedApp);
  cachedAuth.useDeviceLanguage();
  return cachedAuth;
}

export function createGoogleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function getFriendlyAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in cancelled before finishing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open.';
    case 'auth/unauthorized-domain':
      return 'Domain not authorized in Firebase Console. Add wavr-music-player.vercel.app under Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-phone-number':
      return 'Please enter a valid phone number with country code (e.g. +91 9876543210).';
    case 'auth/missing-phone-number':
      return 'Please enter your mobile number first.';
    case 'auth/too-many-requests':
      return 'Too many OTP attempts. Please wait a few minutes and try again.';
    case 'auth/quota-exceeded':
      return 'Daily SMS OTP quota reached on Firebase. Try Google Sign-In or upgrade SMS quota.';
    case 'auth/billing-not-enabled':
      return 'Firebase SMS OTP requires Blaze billing plan enabled on the Firebase project (includes free daily tier).';
    case 'auth/invalid-verification-code':
      return 'Incorrect OTP code. Please check your SMS and try again.';
    case 'auth/code-expired':
      return 'OTP expired. Tap Resend OTP to get a new code.';
    case 'auth/captcha-check-failed':
      return 'Verification check failed. Please complete the checkbox and try again.';
    case 'auth/network-request-failed':
      return 'No internet connection. Check your data/Wi-Fi and try again.';
    case 'auth/invalid-api-key':
      return 'Firebase API key is invalid. Check your VITE_FIREBASE_* settings.';
    default:
      return err?.message || 'Sign-in failed. Please try again.';
  }
}
