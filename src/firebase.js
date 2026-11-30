import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as fbSignOut,
  updateProfile
} from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const env = import.meta.env;

export const hasConfig = Boolean(
  env.VITE_FB_API_KEY && env.VITE_FB_PROJECT_ID && env.VITE_FB_APP_ID
);

export const firebaseConfig = {
  apiKey: env.VITE_FB_API_KEY || 'demo',
  authDomain: env.VITE_FB_AUTH_DOMAIN || 'demo.firebaseapp.com',
  projectId: env.VITE_FB_PROJECT_ID || 'demo',
  storageBucket: env.VITE_FB_STORAGE_BUCKET || 'demo.appspot.com',
  messagingSenderId: env.VITE_FB_MESSAGING_SENDER_ID || '0',
  appId: env.VITE_FB_APP_ID || 'demo'
};

export const app = initializeApp(firebaseConfig);

/**
 * Firebase App Check — REQUIRED by Firebase AI Logic.
 * In dev (or when VITE_APPCHECK_DEBUG=true) the debug provider is used;
 * safelist the debug token printed in the browser console.
 * Debug tokens are accepted for #BuildHybridAI submissions.
 */
if (import.meta.env.DEV || env.VITE_APPCHECK_DEBUG === 'true') {
  // A fixed token value (VITE_APPCHECK_DEBUG_TOKEN) may be baked into a
  // hosted demo build so the token registered in the console matches every
  // browser that loads the build — the hackathon debug token route.
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = env.VITE_APPCHECK_DEBUG_TOKEN || true;
}

export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaV3Provider(env.VITE_RECAPTCHA_SITE_KEY || 'not-a-real-key-debug-mode'),
  isTokenAutoRefreshEnabled: true
});

export const auth = getAuth(app);
export const watchAuth = (cb) => onAuthStateChanged(auth, cb);

export const guestSignIn = () => signInAnonymously(auth);
export const emailSignIn = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export const emailSignUp = (name, email, pw) =>
  createUserWithEmailAndPassword(auth, email, pw).then((cred) =>
    name ? updateProfile(cred.user, { displayName: name }) : cred
  );
export const googleSignIn = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
};
export const signOut = () => fbSignOut(auth);

/** Human-readable messages for the common Firebase auth error codes. */
export function authErrorMessage(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-email': 'That email address doesn\u2019t look right.',
    'auth/missing-password': 'Enter a password.',
    'auth/weak-password': 'Passwords need at least 6 characters.',
    'auth/wrong-password': 'Wrong password for that account.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account with that email \u2014 create one below.',
    'auth/email-already-in-use': 'That email already has an account \u2014 sign in instead.',
    'auth/too-many-requests': 'Too many attempts \u2014 wait a minute and try again.',
    'auth/popup-closed-by-user': 'The Google window closed before finishing.',
    'auth/popup-blocked': 'Your browser blocked the popup \u2014 allow popups and retry.',
    'auth/operation-not-allowed': 'This sign-in method isn\u2019t enabled yet in the Firebase console (Authentication \u2192 Sign-in method).',
    'auth/unauthorized-domain': 'This domain isn\u2019t authorized \u2014 add it under Authentication \u2192 Settings \u2192 Authorized domains.',
    'auth/network-request-failed': 'Network problem \u2014 check your connection and retry.'
  };
  return map[code] || err?.message?.replace('Firebase: ', '') || 'Sign-in failed \u2014 try again.';
}

/**
 * Firestore with persistent local cache: writes made offline are queued on
 * device and replayed when connectivity returns — the offline half of the
 * hybrid story, no extra code.
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
