import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from 'firebase/app-check'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

// Public Firebase web app configuration (project: fir-testing-1abed).
// Values can be overridden via VITE_FIREBASE_* environment variables in .env / Vercel.
// Never place service account keys or private server secrets in this file.
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyA5Kv1GtycojYXm985g9Cwo8wwGVurBZDw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'fir-testing-1abed.firebaseapp.com',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://fir-testing-1abed-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'fir-testing-1abed',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'fir-testing-1abed.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1078960210053',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1078960210053:web:93144dc2b81d809e9ae9ec',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-408JCZW1KB',
} as const

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId,
)

// Guard against duplicate initialization during Vite HMR reloads.
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)

// Initialize Firebase App Check automatically using the public Google Cloud
// Fraud Defense (reCAPTCHA Enterprise) site key for fir-testing-1abed.
// Can be overridden via VITE_RECAPTCHA_ENTERPRISE_SITE_KEY or VITE_RECAPTCHA_V3_SITE_KEY.
const DEFAULT_RECAPTCHA_ENTERPRISE_SITE_KEY = '6Lc_T1EuAAAAAAY0KqbXw8wfrEQFN1Tc37cDdEN1'
const recaptchaV3Key = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY
const recaptchaEnterpriseKey =
  import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY ||
  (!recaptchaV3Key ? DEFAULT_RECAPTCHA_ENTERPRISE_SITE_KEY : '')
const appCheckGlobal = globalThis as typeof globalThis & { __MASON_APP_CHECK_INIT__?: boolean }
if (typeof window !== 'undefined' && !appCheckGlobal.__MASON_APP_CHECK_INIT__ && (recaptchaEnterpriseKey || recaptchaV3Key)) {
  if (import.meta.env.DEV) {
    ;(self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true
  }
  initializeAppCheck(app, {
    provider: recaptchaEnterpriseKey
      ? new ReCaptchaEnterpriseProvider(recaptchaEnterpriseKey)
      : new ReCaptchaV3Provider(recaptchaV3Key),
    isTokenAutoRefreshEnabled: true,
  })
  appCheckGlobal.__MASON_APP_CHECK_INIT__ = true
}

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

export const firebaseStatus = 'Firebase modular SDK (App, App Check, Auth, Firestore, Storage) initialized.'

export function getFirebaseErrorMessage(error: unknown, hi: boolean): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : ''

  switch (code) {
    case 'auth/email-already-in-use':
      return hi
        ? 'यह ईमेल पहले से पंजीकृत है। कृपया लॉगिन करें।'
        : 'This email is already registered. Please log in instead.'
    case 'auth/invalid-email':
      return hi
        ? 'कृपया सही ईमेल पता दर्ज करें।'
        : 'Please enter a valid email address.'
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return hi
        ? 'ईमेल या पासवर्ड गलत है।'
        : 'Incorrect email or password.'
    case 'auth/weak-password':
      return hi
        ? 'पासवर्ड कमजोर है। कम से कम 8 अक्षर और संख्या उपयोग करें।'
        : 'Password is too weak. Use at least 8 characters with letters and numbers.'
    case 'auth/operation-not-allowed':
      return hi
        ? 'Firebase Console में Email/Password Sign-In अभी सक्षम नहीं है। कृपया Authentication → Sign-in method में इसे Enable करें।'
        : 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method).'
    case 'auth/unauthorized-domain':
      return hi
        ? 'यह डोमेन Firebase Authorized Domains में नहीं जुड़ा है। कृपया Authentication → Settings → Authorized domains में इसे जोड़ें।'
        : 'This domain is not listed under Firebase Console → Authentication → Settings → Authorized domains.'
    case 'auth/firebase-app-check-token-is-invalid.':
    case 'auth/firebase-app-check-token-is-invalid':
      return hi
        ? 'Firebase App Check अवरोधित कर रहा है: Firebase Console → App Check → APIs में Authentication को Unenforce करें, या Vercel में VITE_RECAPTCHA_ENTERPRISE_SITE_KEY / VITE_RECAPTCHA_V3_SITE_KEY जोड़कर redeploy करें।'
        : 'Blocked by Firebase App Check: unenforce Authentication under Firebase Console → App Check → APIs, or add VITE_RECAPTCHA_ENTERPRISE_SITE_KEY / VITE_RECAPTCHA_V3_SITE_KEY in Vercel and redeploy.'
    case 'auth/popup-closed-by-user':
      return hi
        ? 'Google लॉगिन विंडो बंद कर दी गई। कृपया दोबारा कोशिश करें।'
        : 'Google sign-in popup was closed. Please try again.'
    case 'auth/popup-blocked':
      return hi
        ? 'ब्राउज़र ने Google लॉगिन पॉपअप रोक दिया। कृपया पॉपअप अनुमति दें और फिर कोशिश करें।'
        : 'Your browser blocked the Google sign-in popup. Please allow popups and try again.'
    case 'auth/account-exists-with-different-credential':
      return hi
        ? 'यह ईमेल दूसरे लॉगिन तरीके से जुड़ा है। कृपया ईमेल और पासवर्ड से लॉगिन करें।'
        : 'This email is linked to a different sign-in method. Please sign in with email and password.'
    case 'auth/too-many-requests':
      return hi
        ? 'बहुत अधिक प्रयास हो गए हैं। कृपया थोड़ी देर बाद फिर कोशिश करें।'
        : 'Too many attempts. Please wait a moment and try again.'
    case 'auth/network-request-failed':
      return hi
        ? 'इंटरनेट या नेटवर्क त्रुटि। कृपया कनेक्शन जाँचें।'
        : 'Network error. Please check your internet connection.'
    case 'auth/billing-not-enabled':
      return hi
        ? 'SMS OTP के लिए Firebase project पर Blaze (pay-as-you-go) plan चालू करना ज़रूरी है।'
        : 'Firebase Phone OTP requires upgrading this project to the Blaze (pay-as-you-go) plan.'
    case 'auth/invalid-phone-number':
      return hi
        ? 'कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।'
        : 'Please enter a valid 10-digit Indian mobile number.'
    case 'auth/invalid-verification-code':
      return hi
        ? 'दर्ज किया गया OTP गलत है। कृपया दोबारा जाँचें।'
        : 'The verification code (OTP) is incorrect. Please check and try again.'
    case 'auth/code-expired':
      return hi
        ? 'OTP की समय-सीमा समाप्त हो गई है। कृपया नया OTP मंगाएँ।'
        : 'The OTP has expired. Please request a new code.'
    case 'auth/quota-exceeded':
      return hi
        ? 'आज की SMS OTP सीमा पूरी हो गई है। कृपया बाद में कोशिश करें।'
        : 'SMS OTP quota exceeded for today. Please try again later.'
    case 'auth/captcha-check-failed':
      return hi
        ? 'reCAPTCHA सत्यापन विफल रहा। कृपया पेज रीफ्रेश करके फिर कोशिश करें।'
        : 'reCAPTCHA verification failed. Please refresh and try again.'
    case 'storage/unauthorized':
      return hi
        ? 'फोटो अपलोड अनुमति अस्वीकृत (storage/unauthorized)। Firebase Console में Storage (Blaze plan) चालू करें और storage.rules Publish करें।'
        : 'Photo upload denied (storage/unauthorized). Enable Firebase Storage (Blaze plan) and publish storage.rules in Firebase Console.'
    case 'storage/quota-exceeded':
      return hi
        ? 'Firebase Storage की सीमा पूरी हो गई है।'
        : 'Firebase Storage quota has been exceeded.'
    case 'storage/canceled':
      return hi
        ? 'फोटो अपलोड रद्द कर दिया गया।'
        : 'Photo upload was canceled.'
    case 'storage/retry-limit-exceeded':
      return hi
        ? 'नेटवर्क धीमा है — अपलोड पूरा नहीं हो सका। कृपया दोबारा कोशिश करें।'
        : 'Network timed out while uploading. Please try again.'
    case 'permission-denied':
      return hi
        ? 'Firestore अनुमति अस्वीकृत (permission-denied)। कृपया Firestore Database बनाएं और firestore.rules deploy करें।'
        : 'Firestore permission denied. Please create the Firestore database and deploy firestore.rules.'
    case 'unavailable':
      return hi
        ? 'Firestore अभी उपलब्ध नहीं है। कृपया कुछ देर बाद प्रयास करें।'
        : 'Firestore is currently unavailable. Please try again shortly.'
    default: {
      const detail =
        error instanceof Error ? error.message : String(error ?? '')
      return hi
        ? `Firebase त्रुटि${code ? ` (${code})` : ''}: ${detail || 'अनुरोध पूरा नहीं हो सका।'}`
        : `Firebase error${code ? ` (${code})` : ''}: ${detail || 'Could not complete the request.'}`
    }
  }
}
