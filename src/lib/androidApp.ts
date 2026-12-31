/**
 * Detects whether the site is running inside the Google Play Android app (Trusted Web Activity).
 *
 * A TWA launch sets `document.referrer` to `android-app://<package-name>`. The result is kept in
 * sessionStorage (per tab/session, NOT localStorage) so it survives in-app navigation and reloads
 * but never leaks into the regular Chrome browser on the same phone.
 *
 * Used to hide paid digital-goods UI (Gold Tick purchase) in the Play Store app until Google Play
 * Billing is integrated, as required by Google Play's Payments policy.
 */
const KEY = 'mh-android-app'

export function isAndroidApp(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (document.referrer.startsWith('android-app://')) {
      sessionStorage.setItem(KEY, '1')
      return true
    }
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return document.referrer.startsWith('android-app://')
  }
}
