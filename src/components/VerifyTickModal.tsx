import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { CheckCircle2, CreditCard, ShieldCheck, X } from 'lucide-react'
import { VerificationTick } from '@/components/VerificationTick'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { db, getFirebaseErrorMessage } from '@/lib/firebase'
import { isAndroidApp } from '@/lib/androidApp'
import type { BlueTickRequest, PublicWorkerProfile } from '@/lib/workers'

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js'
const VERIFICATION_AMOUNT_INR = 399
const VERIFICATION_AMOUNT_PAISE = VERIFICATION_AMOUNT_INR * 100

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void
      on: (event: string, handler: (response: RazorpayFailureResponse) => void) => void
    }
  }
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string
  razorpay_order_id?: string
  razorpay_signature?: string
}

interface RazorpayFailureResponse {
  error?: { description?: string; reason?: string }
}

interface RazorpayOptions {
  key: string
  amount: number
  currency: string
  name: string
  description: string
  image?: string
  prefill?: { name?: string; email?: string; contact?: string }
  notes?: Record<string, string>
  theme?: { color?: string }
  handler: (response: RazorpaySuccessResponse) => void
  modal?: { ondismiss?: () => void }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (window.Razorpay) return Promise.resolve(true)
  return new Promise(resolve => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT_URL}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true })
      existing.addEventListener('error', () => resolve(false), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = RAZORPAY_SCRIPT_URL
    script.async = true
    script.onload = () => resolve(Boolean(window.Razorpay))
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export interface VerifyTickModalProps {
  open: boolean
  onClose: () => void
  hi: boolean
  userId?: string
  workerName: string
  workerTrade?: string
  workerDistrict?: string
  userEmail?: string
  userPhone?: string
  isDemo?: boolean
  existingRequest?: BlueTickRequest | null
  hasWorkerDoc?: boolean
  onSubmitted?: (req: BlueTickRequest, message: string) => void
}

export function VerifyTickModal({
  open,
  onClose,
  hi,
  userId,
  workerName,
  workerTrade = '',
  workerDistrict = '',
  userEmail = '',
  userPhone = '',
  isDemo = false,
  existingRequest = null,
  hasWorkerDoc = true,
  onSubmitted,
}: VerifyTickModalProps) {
  const [busy, setBusy] = useState(false)
  const [showManual, setShowManual] = useState(false)
  const [paymentRef, setPaymentRef] = useState(existingRequest?.paymentRef ?? '')
  const [statusMessage, setStatusMessage] = useState('')
  const [isError, setIsError] = useState(false)

  // Public Razorpay Checkout Key ID only (never place RAZORPAY_KEY_SECRET in frontend code).
  // Override anytime via VITE_RAZORPAY_KEY_ID in Vercel Project Settings → Environment Variables.
  const DEFAULT_RAZORPAY_KEY_ID = 'rzp_live_UHmoti3LVHWnhv'
  const razorpayKeyId = (import.meta.env.VITE_RAZORPAY_KEY_ID || DEFAULT_RAZORPAY_KEY_ID).trim()

  useEffect(() => {
    if (!open) return
    setPaymentRef(existingRequest?.paymentRef ?? '')
    setStatusMessage('')
    setIsError(false)
    setShowManual(false)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, existingRequest?.paymentRef, onClose])

  if (!open) return null

  async function saveVerificationRequest(cleanRef: string, sourceLabel: string) {
    if (!userId) {
      setIsError(true)
      setStatusMessage(hi ? 'कृपया पहले लॉगिन करें।' : 'Please sign in first.')
      return false
    }
    let resolvedName = workerName.trim()
    let resolvedTrade = workerTrade.trim()
    let resolvedDistrict = workerDistrict.trim()

    if (!resolvedTrade || !resolvedDistrict || !resolvedName) {
      const snap = await getDoc(doc(db, 'workers', userId))
      if (!snap.exists()) {
        setIsError(true)
        setStatusMessage(
          hi
            ? 'भुगतान रेफरेंस सेव करने से पहले कृपया अपनी कारीगर प्रोफ़ाइल पूरी करें।'
            : 'Please complete your worker profile before saving the verification request.',
        )
        return false
      }
      const data = snap.data() as PublicWorkerProfile
      resolvedName = data.name || resolvedName || 'Worker'
      resolvedTrade = data.trade || resolvedTrade || 'Mason'
      resolvedDistrict = data.district || resolvedDistrict || 'भीलवाड़ा'
    }

    const reqRef = doc(db, 'blueTickRequests', userId)
    const existingSnap = await getDoc(reqRef)
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Partial<BlueTickRequest>
      if (existingData.status === 'pending' || existingData.status === 'rejected') {
        await updateDoc(reqRef, {
          workerName: resolvedName.slice(0, 120),
          trade: resolvedTrade.slice(0, 80),
          district: resolvedDistrict.slice(0, 60),
          paymentRef: cleanRef.slice(0, 80),
          status: 'pending',
          updatedAt: serverTimestamp(),
        })
      }
    } else {
      await setDoc(reqRef, {
        uid: userId,
        workerName: resolvedName.slice(0, 120),
        trade: resolvedTrade.slice(0, 80),
        district: resolvedDistrict.slice(0, 60),
        amountInr: VERIFICATION_AMOUNT_INR,
        paymentRef: cleanRef.slice(0, 80),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }

    const savedReq: BlueTickRequest = {
      uid: userId,
      workerName: resolvedName,
      trade: resolvedTrade,
      district: resolvedDistrict,
      amountInr: VERIFICATION_AMOUNT_INR,
      paymentRef: cleanRef,
      status: 'pending',
    }
    const successMsg = hi
      ? `${sourceLabel} भुगतान रेफरेंस (${cleanRef}) जमा हो गया है! एडमिन / सर्वर सत्यापन के बाद आपकी प्रोफ़ाइल और होम पेज पर Gold Tick सक्रिय हो जाएगा।`
      : `${sourceLabel} payment reference (${cleanRef}) saved! Your Gold Tick activates after admin/server verification.`
    setIsError(false)
    setStatusMessage(successMsg)
    onSubmitted?.(savedReq, successMsg)
    return true
  }

  async function handleRazorpayPay() {
    if (isDemo) {
      setIsError(true)
      setStatusMessage(
        hi
          ? 'यह नमूना प्रोफ़ाइल है। असली ₹399 Gold Tick खरीदने के लिए अपने पंजीकृत खाते से लॉगिन करें।'
          : 'This is a demo profile. Sign in with your registered account to buy the ₹399 Gold Tick.',
      )
      return
    }
    if (!userId) {
      setIsError(true)
      setStatusMessage(hi ? 'कृपया पहले लॉगिन करें।' : 'Please sign in first.')
      return
    }
    if (!hasWorkerDoc) {
      setIsError(true)
      setStatusMessage(
        hi
          ? 'पहले अपनी कारीगर प्रोफ़ाइल पूरी करें, फिर ₹399 Gold Tick खरीदें।'
          : 'Please complete your worker profile first, then buy the ₹399 Gold Tick.',
      )
      return
    }
    if (!razorpayKeyId) {
      setIsError(false)
      setShowManual(true)
      setStatusMessage(
        hi
          ? 'ऑनलाइन Razorpay गेटवे चालू करने के लिए Vercel Environment Variables में public Key ID (VITE_RAZORPAY_KEY_ID) जोड़ें। तब तक आप नीचे ₹399 UPI / UTR रेफरेंस भी जमा कर सकते हैं।'
          : 'To launch Razorpay Checkout, add your public Key ID (VITE_RAZORPAY_KEY_ID) in Vercel Environment Variables. You can also submit a manual ₹399 UPI / UTR reference below.',
      )
      return
    }

    setBusy(true)
    setIsError(false)
    setStatusMessage(hi ? 'Razorpay भुगतान विंडो खुल रही है…' : 'Opening Razorpay Checkout…')

    const loaded = await loadRazorpayScript()
    if (!loaded || !window.Razorpay) {
      setBusy(false)
      setIsError(true)
      setStatusMessage(
        hi
          ? 'Razorpay लोड नहीं हो सका। कृपया इंटरनेट जाँचें या नीचे मैन्युअल UTR रेफरेंस जमा करें।'
          : 'Could not load Razorpay Checkout. Check your connection or submit a manual UTR reference below.',
      )
      setShowManual(true)
      return
    }

    const rzp = new window.Razorpay({
      key: razorpayKeyId,
      amount: VERIFICATION_AMOUNT_PAISE,
      currency: 'INR',
      name: 'Mason & Helper',
      description: hi ? '₹399 Verified Gold Tick' : '₹399 Verified Gold Tick',
      image: '/favicon.svg',
      prefill: {
        name: workerName || undefined,
        email: userEmail || undefined,
        contact: userPhone || undefined,
      },
      notes: {
        uid: userId,
        plan: 'gold_tick_399',
        website: 'www.masonhelpernearby.site',
      },
      theme: { color: '#07243D' },
      handler: response => {
        // Security: Never set blueTick: true directly from browser JS.
        // Save the Razorpay payment ID to blueTickRequests/{uid} for admin/server HMAC verification.
        void (async () => {
          try {
            await saveVerificationRequest(response.razorpay_payment_id, 'Razorpay')
          } catch (error) {
            setIsError(true)
            setStatusMessage(getFirebaseErrorMessage(error, hi))
          } finally {
            setBusy(false)
          }
        })()
      },
      modal: {
        ondismiss: () => {
          setBusy(false)
          setIsError(false)
          setStatusMessage(hi ? 'भुगतान रद्द किया गया।' : 'Payment cancelled.')
        },
      },
    })

    rzp.on('payment.failed', failure => {
      setBusy(false)
      setIsError(true)
      setStatusMessage(
        failure.error?.description ||
          (hi ? 'भुगतान असफल रहा। कृपया फिर कोशिश करें।' : 'Payment failed. Please try again.'),
      )
    })

    try {
      rzp.open()
    } catch {
      setBusy(false)
      setIsError(true)
      setStatusMessage(hi ? 'Razorpay विंडो खुल नहीं सकी।' : 'Could not open Razorpay Checkout.')
    }
  }

  async function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isDemo) {
      setIsError(true)
      setStatusMessage(hi ? 'नमूना प्रोफ़ाइल के लिए भुगतान आवेदन उपलब्ध नहीं है।' : 'Not available for demo profiles.')
      return
    }
    const cleanRef = paymentRef.trim()
    if (cleanRef.length < 6 || cleanRef.length > 80) {
      setIsError(true)
      setStatusMessage(
        hi
          ? 'कृपया सही UPI / UTR / भुगतान रेफरेंस (कम से कम 6 अक्षर) दर्ज करें।'
          : 'Please enter a valid UPI / UTR reference (at least 6 characters).',
      )
      return
    }
    setBusy(true)
    setStatusMessage('')
    try {
      await saveVerificationRequest(cleanRef, 'UPI / UTR')
    } catch (error) {
      setIsError(true)
      setStatusMessage(getFirebaseErrorMessage(error, hi))
    } finally {
      setBusy(false)
    }
  }

  if (isAndroidApp()) return null

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#04182a]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-tick-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[1.5rem] border border-[var(--border)] bg-white shadow-[0_24px_64px_rgba(4,24,42,0.35)]"
        onClick={event => event.stopPropagation()}
      >
        {/* Top Navy Header */}
        <div className="relative bg-gradient-to-br from-[#07243D] via-[#0b3559] to-[#007B94] px-6 pb-6 pt-7 text-center text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label={hi ? 'बंद करें' : 'Close'}
            className="absolute right-3.5 top-3.5 grid size-9 cursor-pointer place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
          <div className="mx-auto grid size-16 place-items-center rounded-full border-2 border-[#fbbf24]/80 bg-white/10 shadow-lg">
            <VerificationTick verified size="xl" hi={hi} />
          </div>
          <h2 id="verify-tick-modal-title" className="mt-4 font-display text-2xl font-bold tracking-wide">
            {hi ? 'Gold Verified Tick खरीदें' : 'Buy Gold Verified Tick'}
          </h2>
          <p className="mt-1 text-sm text-white/85">
            {hi ? 'सिर्फ ₹399 (एक बार भुगतान)' : 'Only ₹399 (one-time verification)'}
          </p>
        </div>

        {/* Body */}
        <div className="p-6">
          <ul className="grid gap-2.5 text-sm text-[var(--brand-navy)]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#d97706]" aria-hidden="true" />
              <span>{hi ? 'होम पेज और प्रोफ़ाइल पर आपके नाम के पीछे Gold Tick दिखेगा।' : 'Gold Tick appears next to your name on Home and your Profile.'}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
              <span>{hi ? 'ग्राहकों का भरोसा बढ़ता है और आपकी प्रोफ़ाइल सत्यापित दिखती है।' : 'Builds instant trust with customers and highlights verified status.'}</span>
            </li>
          </ul>

          {existingRequest?.status === 'pending' && (
            <p className="mt-4 rounded-xl border border-[#f59e0b]/40 bg-[#fffbeb] px-3.5 py-2.5 text-xs font-medium text-[#92400e]">
              {hi
                ? `आपका आवेदन (${existingRequest.paymentRef}) अभी सत्यापन के लिए लंबित है।`
                : `Your request (${existingRequest.paymentRef}) is currently pending verification.`}
            </p>
          )}

          {!isDemo && userId && !hasWorkerDoc && (
            <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--brand-cyan-soft)] p-3 text-xs text-[var(--brand-navy)]">
              <p>{hi ? 'सत्यापन से पहले अपनी कारीगर प्रोफ़ाइल पूरी करना ज़रूरी है।' : 'Please complete your worker profile before verification.'}</p>
              <Button asChild size="sm" className="mt-2.5">
                <Link to="/edit-profile" onClick={onClose}>{hi ? 'प्रोफ़ाइल पूरी करें' : 'Complete profile'}</Link>
              </Button>
            </div>
          )}

          {statusMessage && (
            <p
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                isError
                  ? 'border-destructive/30 bg-destructive/10 text-destructive'
                  : 'border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan-soft)] text-[var(--brand-navy)]'
              }`}
              role={isError ? 'alert' : 'status'}
            >
              {statusMessage}
            </p>
          )}

          <div className="mt-5 grid gap-2.5">
            <Button
              type="button"
              disabled={busy}
              onClick={() => void handleRazorpayPay()}
              className="cta-shine min-h-12 w-full bg-gradient-to-r from-[#07243D] to-[#007B94] text-base font-bold text-white shadow-md hover:from-[#007B94] hover:to-[#07243D]"
            >
              <CreditCard className="size-4" aria-hidden="true" />
              {busy
                ? (hi ? 'कृपया प्रतीक्षा करें…' : 'Please wait…')
                : (hi ? '₹399 भुगतान करें (Razorpay)' : 'Pay ₹399 via Razorpay')}
            </Button>

            {!isDemo && (
              <button
                type="button"
                onClick={() => setShowManual(openForm => !openForm)}
                className="cursor-pointer py-1.5 text-center text-xs font-semibold text-[var(--brand-cyan-dark)] underline-offset-4 hover:underline"
              >
                {showManual
                  ? (hi ? 'मैन्युअल UTR फ़ॉर्म छुपाएँ' : 'Hide manual UTR form')
                  : (hi ? 'पहले ही ₹399 UPI से भेज दिए? UTR रेफरेंस दर्ज करें' : 'Already paid ₹399 via UPI? Enter UTR reference')}
              </button>
            )}
          </div>

          {showManual && !isDemo && (
            <form className="mt-3 grid gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3.5" onSubmit={event => void handleManualSubmit(event)}>
              <Label htmlFor="modal-utr-ref" className="text-xs font-semibold text-[var(--brand-navy)]">
                {hi ? '₹399 UPI / UTR / Razorpay Payment ID' : '₹399 UPI / UTR / Razorpay Payment ID'}
              </Label>
              <Input
                id="modal-utr-ref"
                required
                minLength={6}
                maxLength={80}
                value={paymentRef}
                onChange={event => setPaymentRef(event.target.value)}
                placeholder={hi ? 'उदा. pay_Px123... या 412345678901' : 'e.g. pay_Px123... or 412345678901'}
                className="min-h-10 rounded-full bg-white px-4 text-sm"
              />
              <Button type="submit" size="sm" disabled={busy} className="min-h-10 w-full">
                {busy ? (hi ? 'जमा हो रहा है…' : 'Submitting…') : (hi ? 'रेफरेंस जमा करें' : 'Submit reference')}
              </Button>
            </form>
          )}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
            {hi
              ? 'सुरक्षित भुगतान • सत्यापन के बाद Gold Tick तुरंत दिखने लगेगा।'
              : 'Secure checkout • Gold Tick appears after payment verification.'}
          </p>
        </div>
      </div>
    </div>
  )
}
