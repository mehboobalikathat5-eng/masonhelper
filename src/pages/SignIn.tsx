import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { Brand } from '@/components/Brand'
import { VerificationTick } from '@/components/VerificationTick'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSiteLanguage } from '@/App'
import { auth, db, getFirebaseErrorMessage } from '@/lib/firebase'
import { formatDistrict } from '@/lib/locations'
import { TRADE_OPTIONS, normalizeLocationKey } from '@/lib/workers'

export default function SignIn({ language }: { language: 'hi' | 'en' }) {
  const { setLanguage } = useSiteLanguage()
  const hi = language === 'hi'
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'register' | 'login' | 'phone'>(() => {
    const param = new URLSearchParams(location.search).get('mode')
    if (param === 'login') return 'login'
    if (param === 'phone') return 'phone'
    return 'register'
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState<'info' | 'success' | 'error'>('info')
  const [submitting, setSubmitting] = useState(false)
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [selectedTrade, setSelectedTrade] = useState('')
  const [selectedState, setSelectedState] = useState('राजस्थान')
  const [selectedDistrict, setSelectedDistrict] = useState('')
  const [selectedSamiti, setSelectedSamiti] = useState('')
  const [selectedGramPanchayat, setSelectedGramPanchayat] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null)
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null)
  const [savedNotice, setSavedNotice] = useState('')
  const [previewProfile, setPreviewProfile] = useState<{ name: string; trade: string; state: string; district: string; samiti: string; gram: string; uid?: string } | null>(null)

  useEffect(() => {
    const param = new URLSearchParams(location.search).get('mode')
    if (param === 'login') setMode('login')
    else if (param === 'phone') setMode('phone')
    else if (param === 'register') setMode('register')
  }, [location.search])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, user => {
      setCurrentUser(user)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear()
        recaptchaVerifierRef.current = null
      }
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mode === 'phone') {
      if (confirmationResult) {
        await handleVerifyOtp()
      } else {
        await handleSendOtp()
      }
      return
    }
    setNotice('')
    setSavedNotice('')
    const form = event.currentTarget
    const data = new FormData(form)

    if (mode === 'login') {
      const identifier = String(data.get('login-identifier') ?? '').trim()
      const password = String(data.get('password') ?? '')
      if (!identifier.includes('@')) {
        setNoticeType('error')
        setNotice(
          hi
            ? 'कृपया अपना पंजीकृत ईमेल पता (Gmail ID) दर्ज करें। फोन नंबर OTP से लॉगिन करने के लिए ऊपर OTP टैब चुनें।'
            : 'Please enter your registered email address. Use the OTP tab above for phone login.',
        )
        return
      }
      setSubmitting(true)
      try {
        await signInWithEmailAndPassword(auth, identifier, password)
        navigate('/', { replace: true })
        return
      } catch (error) {
        setNoticeType('error')
        setNotice(getFirebaseErrorMessage(error, hi))
      } finally {
        setSubmitting(false)
      }
      return
    }

    const firstName = String(data.get('first-name') ?? '').trim()
    const middleName = String(data.get('middle-name') ?? '').trim()
    const lastName = String(data.get('last-name') ?? '').trim()
    const contactNumber = String(data.get('contact-number') ?? '').trim()
    const email = String(data.get('gmail-id') ?? '').trim()
    const dateOfBirth = String(data.get('date-of-birth') ?? '').trim()
    const gender = String(data.get('gender') ?? 'male').trim()
    const password = String(data.get('password') ?? '')
    const confirmPassword = String(data.get('confirm-password') ?? '')

    if (password !== confirmPassword) {
      setNoticeType('error')
      setNotice(hi ? 'दोनों पासवर्ड मेल नहीं खाते। कृपया पुष्टि पासवर्ड जाँचें।' : 'Passwords do not match. Please check the confirmation password.')
      return
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=]{8,}$/.test(password)) {
      setNoticeType('error')
      setNotice(hi ? 'Password कम से कम 8 characters का हो और उसमें letters तथा numbers हों।' : 'Password must be at least 8 characters and include letters and numbers.')
      return
    }

    const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ')
    const normalizedSamiti = normalizeLocationKey(selectedSamiti)
    const normalizedGram = normalizeLocationKey(selectedGramPanchayat)

    setSubmitting(true)
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password)
      const user = credential.user
      await updateProfile(user, { displayName: fullName })

      const batch = writeBatch(db)
      batch.set(doc(db, 'users', user.uid), {
        uid: user.uid,
        name: fullName,
        firstName,
        middleName,
        lastName,
        email,
        contactNumber,
        dateOfBirth,
        gender,
        trade: selectedTrade,
        state: selectedState,
        district: selectedDistrict,
        panchayatSamiti: normalizedSamiti,
        gramPanchayat: normalizedGram,
        plan: 'free',
        blueTick: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      batch.set(doc(db, 'workers', user.uid), {
        uid: user.uid,
        name: fullName,
        nameLower: fullName.toLocaleLowerCase(),
        trade: selectedTrade,
        state: selectedState,
        district: selectedDistrict,
        panchayatSamiti: normalizedSamiti,
        gramPanchayat: normalizedGram,
        blueTick: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      await batch.commit()

      setPreviewProfile({
        uid: user.uid,
        name: fullName,
        trade: selectedTrade,
        state: selectedState,
        district: selectedDistrict,
        samiti: selectedSamiti,
        gram: selectedGramPanchayat,
      })
      setNoticeType('success')
      setSavedNotice(hi ? 'Firebase में प्रोफ़ाइल सेव हो गई' : 'Profile saved to Firebase')
      setNotice(
        hi
          ? 'पंजीकरण सफल! आपका खाता बन गया है और सार्वजनिक प्रोफ़ाइल निर्देशिका में जोड़ दी गई है।'
          : 'Registration complete! Your account was created and your public profile is now listed in the directory.',
      )
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleForgotPassword() {
    const email = loginEmail.trim()
    if (!email || !email.includes('@')) {
      setNoticeType('error')
      setNotice(
        hi
          ? 'पासवर्ड रीसेट लिंक भेजने के लिए ऊपर पहले अपना सही ईमेल पता दर्ज करें।'
          : 'Enter your registered email address above before requesting a password reset link.',
      )
      return
    }
    setSubmitting(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setNoticeType('success')
      setNotice(
        hi
          ? `${email} पर पासवर्ड रीसेट लिंक भेज दिया गया है। अपना इनबॉक्स और स्पैम फ़ोल्डर जाँचें।`
          : `A password reset link has been sent to ${email}. Check your inbox and spam folder.`,
      )
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignOut() {
    setSubmitting(true)
    try {
      await signOut(auth)
      setNoticeType('info')
      setNotice(hi ? 'आप सफलतापूर्वक लॉगआउट हो गए हैं।' : 'You have signed out.')
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    setNotice('')
    setSubmitting(true)
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      const result = await signInWithPopup(auth, provider)
      const user = result.user
      const userSnap = await getDoc(doc(db, 'users', user.uid))
      if (!userSnap.exists()) {
        navigate('/edit-profile', { replace: true })
        return
      }
      navigate('/', { replace: true })
      return
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  function clearRecaptcha() {
    if (recaptchaVerifierRef.current) {
      recaptchaVerifierRef.current.clear()
      recaptchaVerifierRef.current = null
    }
  }

  async function handleSendOtp() {
    setNotice('')
    const digits = phoneNumber.replace(/[^\d+]/g, '')
    const formatted = digits.startsWith('+')
      ? digits
      : digits.length === 10
        ? `+91${digits}`
        : digits.length === 12 && digits.startsWith('91')
          ? `+${digits}`
          : ''

    if (!/^\+\d{10,15}$/.test(formatted)) {
      setNoticeType('error')
      setNotice(
        hi
          ? 'कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें (उदा. 9876543210)।'
          : 'Please enter a valid 10-digit Indian mobile number (e.g. 9876543210).',
      )
      return
    }

    setSubmitting(true)
    try {
      clearRecaptcha()
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', { size: 'invisible' })
      recaptchaVerifierRef.current = verifier
      const result = await signInWithPhoneNumber(auth, formatted, verifier)
      setConfirmationResult(result)
      setOtpCode('')
      setNoticeType('success')
      setNotice(
        hi
          ? `${formatted} पर 6 अंकों का OTP भेज दिया गया है।`
          : `A 6-digit OTP has been sent to ${formatted}.`,
      )
    } catch (error) {
      clearRecaptcha()
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerifyOtp() {
    setNotice('')
    if (!confirmationResult) {
      setNoticeType('error')
      setNotice(hi ? 'पहले OTP मंगाएँ।' : 'Please request an OTP first.')
      return
    }
    const code = otpCode.trim()
    if (!/^\d{6}$/.test(code)) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया 6 अंकों का सही OTP दर्ज करें।' : 'Please enter the 6-digit OTP.')
      return
    }

    setSubmitting(true)
    try {
      const credential = await confirmationResult.confirm(code)
      const user = credential.user
      clearRecaptcha()
      const userSnap = await getDoc(doc(db, 'users', user.uid))
      if (!userSnap.exists()) {
        navigate('/edit-profile', { replace: true })
        return
      }
      setConfirmationResult(null)
      setOtpCode('')
      navigate('/', { replace: true })
      return
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSubmitting(false)
    }
  }

  const stateOptions = [
    ['आंध्र प्रदेश', 'Andhra Pradesh'], ['अरुणाचल प्रदेश', 'Arunachal Pradesh'], ['असम', 'Assam'], ['बिहार', 'Bihar'], ['छत्तीसगढ़', 'Chhattisgarh'], ['गोवा', 'Goa'], ['गुजरात', 'Gujarat'], ['हरियाणा', 'Haryana'], ['हिमाचल प्रदेश', 'Himachal Pradesh'], ['झारखंड', 'Jharkhand'], ['कर्नाटक', 'Karnataka'], ['केरल', 'Kerala'], ['मध्य प्रदेश', 'Madhya Pradesh'], ['महाराष्ट्र', 'Maharashtra'], ['मणिपुर', 'Manipur'], ['मेघालय', 'Meghalaya'], ['मिज़ोरम', 'Mizoram'], ['नागालैंड', 'Nagaland'], ['ओडिशा', 'Odisha'], ['पंजाब', 'Punjab'], ['राजस्थान', 'Rajasthan'], ['सिक्किम', 'Sikkim'], ['तमिलनाडु', 'Tamil Nadu'], ['तेलंगाना', 'Telangana'], ['त्रिपुरा', 'Tripura'], ['उत्तर प्रदेश', 'Uttar Pradesh'], ['उत्तराखंड', 'Uttarakhand'], ['पश्चिम बंगाल', 'West Bengal'],
  ]
  const districtOptions = [
    ['अजमेर', 'Ajmer'], ['अलवर', 'Alwar'], ['बालोतरा', 'Balotra'], ['बांसवाड़ा', 'Banswara'], ['बारां', 'Baran'], ['बाड़मेर', 'Barmer'], ['ब्यावर', 'Beawar'], ['भरतपुर', 'Bharatpur'], ['भीलवाड़ा', 'Bhilwara'], ['बीकानेर', 'Bikaner'], ['बूंदी', 'Bundi'], ['चित्तौड़गढ़', 'Chittorgarh'], ['चूरू', 'Churu'], ['दौसा', 'Dausa'], ['डीग', 'Deeg'], ['धौलपुर', 'Dholpur'], ['डीडवाना-कुचामन', 'Didwana-Kuchaman'], ['डूंगरपुर', 'Dungarpur'], ['हनुमानगढ़', 'Hanumangarh'], ['जयपुर', 'Jaipur'], ['जैसलमेर', 'Jaisalmer'], ['जालोर', 'Jalore'], ['झालावाड़', 'Jhalawar'], ['झुंझुनूं', 'Jhunjhunu'], ['जोधपुर', 'Jodhpur'], ['करौली', 'Karauli'], ['खैरथल-तिजारा', 'Khairthal-Tijara'], ['कोटा', 'Kota'], ['कोटपूतली-बहरोड़', 'Kotputli-Behror'], ['नागौर', 'Nagaur'], ['पाली', 'Pali'], ['फलोदी', 'Phalodi'], ['प्रतापगढ़', 'Pratapgarh'], ['राजसमंद', 'Rajsamand'], ['सलूम्बर', 'Salumbar'], ['सवाई माधोपुर', 'Sawai Madhopur'], ['सीकर', 'Sikar'], ['सिरोही', 'Sirohi'], ['श्रीगंगानगर', 'Sri Ganganagar'], ['टोंक', 'Tonk'], ['उदयपुर', 'Udaipur'],
  ]
  const bhilwaraSamitis = [
    ['आसीन्द', 'Asind', ['बराणा / Barana', 'सुलवाड़ा / Sulwada', 'बोरेला / Borela', 'बामणी / Bamani', 'दांतड़ा / Dantra', 'दड़ावट / Darawat', 'जालरिया / Jalariya', 'पाण्डरू / Pandaru', 'करजालिया / Karjaliya', 'कटार / Katar', 'मोड़ का निम्बाहेड़ा / Mod Ka Nimbaheda', 'जीवलिया / Jivliya', 'नेगड़िया / Negariya', 'पालड़ी / Paladi', 'रघुनाथपुरा / Raghunathpura', 'झालरा / Jhalara', 'रूपपुरा / Rooppura', 'बागमाली / Bagmali', 'तिलोली / Tiloli', 'राजपुरा / Rajpura', 'मालासेरी / Malaseri', 'कांवलास / Kanwlas', 'ब्राह्मणों की सरेरी / Brahamano ki Sareri', 'दौलतगढ़ / Daulatgarh', 'जिन्द्रास / Jindras', 'लाछुड़ा / Lachhura', 'रतनपुरा (लाछुड़ा) / Ratanpura (Lachhura)']],
    ['करेड़ा', 'Kareda', ['थाणा / Thana', 'धापडा / Dhapada', 'शिवपुर / Shivpur', 'गाजुणा / Gajuna', 'किड़ीमाल / Kidimal', 'नारेली / Nareli', 'चानसेन / Chansen', 'ज्ञानगढ़ / Gyangarh', 'मोटा का खेड़ा / Mota Ka Khera', 'गोरधनपुरा / Gordhanpura', 'सुलिया / Suliya', 'चिताम्बा / Chitamba', 'धुंवाला (क.) / Dhunwala (Kareda)', 'दन्तेड़ी / Dantedi', 'गोरख्या / Gorkhya', 'उदयरामजी का गुढा / Udairamji ka Guda', 'डोडखेड़ा / Dodkheda', 'भभाणा / Bhabhana', 'अलगवास / Alagwas', 'सेहणून्दा / Sehnunda', 'बढ्ढू / Baddhu', 'आमदला / Amdala', 'दहीमथा / Dahimatha', 'जालमपुरा / Jalampura', 'करेड़ा / Karera', 'निम्बाहेड़ा जाटान / Nimbahera Jatan', 'भैरूखेडा उर्फ तख्तपुरा / Bherukheda urf Takhtpura', 'चिलेश्वर / Chileshwar', 'उमरी / Umari', 'रामपुरिया / Rampuriya', 'डेलास / Delas', 'चावण्ड़िया / Chawandiya', 'गोपालपुरा / Gopalpura', 'बेमाली / Bemali', 'लादूवास / Laduwas', 'गराडिया / Garadiya', 'गोविन्दपुरा / Govindpura']],
  ] as const
  const samitiOptions = selectedDistrict === 'भीलवाड़ा' ? bhilwaraSamitis : []
  const gramOptions = samitiOptions.find(([hiName, enName]) => selectedSamiti === hiName || selectedSamiti === enName)?.[2] ?? []

  const fields = [
    { id: 'first-name', name: 'first-name', label: hi ? 'पहला नाम' : 'First Name', autoComplete: 'given-name', type: 'text' },
    { id: 'middle-name', name: 'middle-name', label: hi ? 'मध्य नाम' : 'Middle Name', autoComplete: 'additional-name', type: 'text' },
    { id: 'last-name', name: 'last-name', label: hi ? 'उपनाम' : 'Last Name', autoComplete: 'family-name', type: 'text', required: true },
    { id: 'contact-number', name: 'contact-number', label: hi ? 'संपर्क नंबर' : 'Contact Number', autoComplete: 'tel', type: 'tel', required: true },
    { id: 'gmail-id', name: 'gmail-id', label: hi ? 'ईमेल पता' : 'Email address', autoComplete: 'email', type: 'email', required: true },
  ].map(field => ({ ...field, required: 'required' in field ? field.required : field.id === 'first-name' }))

  const noticeClass =
    noticeType === 'error'
      ? 'rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium leading-relaxed text-destructive'
      : noticeType === 'success'
        ? 'rounded-2xl border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan-soft)] px-4 py-3 text-xs font-medium leading-relaxed text-[var(--brand-navy)]'
        : 'rounded-2xl border border-border bg-secondary px-4 py-3 text-xs font-medium leading-relaxed text-foreground'

  const selectClass =
    'min-h-11 w-full rounded-full border border-input bg-[#f8fafc] px-4 text-sm text-foreground transition-colors focus-visible:border-[var(--brand-cyan)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-cyan)]/40 disabled:opacity-60'

  const inputClass =
    'min-h-11 rounded-full border-input bg-[#f8fafc] px-4 text-sm focus-visible:border-[var(--brand-cyan)] focus-visible:ring-[var(--brand-cyan)]/25'

  const switchMode = (nextMode: 'login' | 'register' | 'phone') => {
    clearRecaptcha()
    setConfirmationResult(null)
    setOtpCode('')
    setNotice('')
    setSavedNotice('')
    setMode(nextMode)
  }

  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(circle_at_12%_12%,#0d4a75_0%,#07243d_48%,#04182a_100%)] px-gutter py-5 sm:py-8">
      {/* Subtle live ambient glowing cyan orbs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 size-80 rounded-full bg-[#00a8c8]/25 blur-3xl motion-safe:animate-pulse" />
        <div className="absolute -bottom-32 -right-24 size-96 rounded-full bg-[#00a8c8]/20 blur-3xl" />
        <div className="absolute left-1/2 top-1/3 size-72 -translate-x-1/2 rounded-full bg-[#38bdf8]/10 blur-3xl" />
      </div>

      <div className={`relative z-10 mx-auto ${mode === 'register' ? 'max-w-[64rem]' : 'max-w-[56rem]'}`}>
        {/* Top Floating Glass Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            aria-label={hi ? 'Mason & Helper का होम पेज' : 'Mason & Helper home'}
            className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-cyan)]"
          >
            <Brand light />
          </Link>
          <div className="flex items-center gap-2.5">
            <label className="flex min-h-10 items-center text-sm font-medium">
              <span className="sr-only">{hi ? 'भाषा चुनें' : 'Choose language'}</span>
              <select
                aria-label={hi ? 'भाषा चुनें' : 'Choose language'}
                value={language}
                onChange={event => setLanguage(event.target.value as 'hi' | 'en')}
                className="min-h-10 cursor-pointer rounded-full border border-white/25 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-cyan)] [&>option]:bg-[#07243d] [&>option]:text-white"
              >
                <option value="hi">हिंदी</option>
                <option value="en">English</option>
              </select>
            </label>
            <Button
              variant="outline"
              asChild
              className="min-h-10 shrink-0 border-white/25 bg-white/10 text-white backdrop-blur-md hover:border-white/50 hover:bg-white hover:text-[#07243d]"
            >
              <Link to="/">
                <ArrowLeft aria-hidden="true" className="size-4" />
                {hi ? 'होम' : 'Home'}
              </Link>
            </Button>
          </div>
        </header>

        {/* Main Split Auth Card */}
        <section className="mt-6 grid overflow-hidden rounded-[1.5rem] border border-white/15 bg-white shadow-[0_28px_72px_rgba(4,24,42,0.5)] sm:mt-8 lg:grid-cols-[0.88fr_1.12fr]">
          <h1 className="sr-only">{hi ? 'पंजीकरण करें और लॉगिन' : 'Register and login'}</h1>

          {/* Left Visual Showcase Panel (rich Navy + Cyan live gradient over masonry photo) */}
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#07243d] p-8 text-white lg:flex">
            <img
              src="/images/hero-bricklaying.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover opacity-25 mix-blend-luminosity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(155deg,rgba(7,36,61,0.92)_0%,rgba(7,36,61,0.82)_48%,rgba(0,123,148,0.88)_100%)]"
            />
            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-[#9ce8f7] backdrop-blur-sm">
                www.masonhelpernearby.site
              </span>
              <h2 className="mt-5 font-display text-[2.05rem] font-bold leading-[1.16] tracking-tight text-white">
                {hi ? 'स्थानीय कारीगरों और ग्राहकों का भरोसेमंद मंच' : 'Trusted network for local masons & clients'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                {hi
                  ? 'चुनाई मिस्त्री, टाइल मिस्त्री, वेलदार और ठेकेदार — एक ही जगह पर सुरक्षित प्रोफ़ाइल और सीधी पहचान।'
                  : 'Masons, tile fitters, helpers and contractors — verified profiles and instant discovery in one place.'}
              </p>
            </div>

            <ul className="relative z-10 mt-8 grid gap-3.5 text-sm">
              <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <VerificationTick verified size="md" hi={hi} />
                <div>
                  <p className="font-semibold text-white">{hi ? 'Gold Verified Tick' : 'Gold Verified Tick'}</p>
                  <p className="text-xs text-white/75">{hi ? '₹399 सत्यापन से ज़्यादा भरोसा' : 'Build trust with ₹399 verification'}</p>
                </div>
              </li>
              <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--brand-cyan)]/30 text-[#7fe1f3]">
                  <Sparkles className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">{hi ? 'डिजिटल पहचान कार्ड' : 'Digital Worker ID Card'}</p>
                  <p className="text-xs text-white/75">{hi ? 'प्रोफ़ाइल फोटो, काम और 4 गैलरी तस्वीरें' : 'Profile photo, trade & work gallery'}</p>
                </div>
              </li>
              <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--brand-cyan)]/30 text-[#7fe1f3]">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">{hi ? 'पूरी गोपनीयता सुरक्षा' : 'Private & Protected'}</p>
                  <p className="text-xs text-white/75">{hi ? 'फ़ोन नंबर और ईमेल सार्वजनिक नहीं दिखते' : 'Phone and email stay owner-only'}</p>
                </div>
              </li>
            </ul>
          </aside>

          {/* Right Form Panel */}
          <div className="p-5 sm:p-7 lg:p-8">
            {/* Compact Mobile Accent Header */}
            <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#07243d] to-[#007b94] px-4 py-3 text-white lg:hidden">
              <div className="min-w-0">
                <p className="font-display text-base font-bold leading-tight">
                  {hi ? 'Mason & Helper' : 'Mason & Helper'}
                </p>
                <p className="truncate text-[11px] text-white/80">www.masonhelpernearby.site</p>
              </div>
              <VerificationTick verified size="md" hi={hi} />
            </div>

            {currentUser && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan-soft)] p-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CheckCircle2 className="size-5 shrink-0 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--brand-navy)]">{hi ? 'आप पहले से लॉगिन हैं' : 'Already signed in'}</p>
                    <p className="truncate text-xs text-muted-foreground">{currentUser.displayName ? `${currentUser.displayName} · ` : ''}{currentUser.email || currentUser.phoneNumber}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild size="sm" className="min-h-9">
                    <Link to="/">{hi ? 'होम पेज' : 'Home'}</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="min-h-9 bg-white">
                    <Link to={`/profile/${currentUser.uid}`}>{hi ? 'प्रोफ़ाइल' : 'Profile'}</Link>
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="min-h-9 border-destructive/30 bg-white text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={submitting} onClick={handleSignOut}>
                    <LogOut className="size-3.5" aria-hidden="true" />{hi ? 'लॉगआउट' : 'Log out'}
                  </Button>
                </div>
              </div>
            )}

            {/* Segmented Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[#eef4f8] p-1" role="tablist" aria-label={hi ? 'लॉगिन विकल्प' : 'Sign-in options'}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-10 cursor-pointer rounded-full px-3 text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-[#07243d] text-white shadow-sm'
                    : 'text-[var(--brand-navy)]/75 hover:text-[var(--brand-navy)]'
                }`}
              >
                {hi ? 'लॉगिन' : 'Login'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-10 cursor-pointer rounded-full px-3 text-sm font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-[#07243d] text-white shadow-sm'
                    : 'text-[var(--brand-navy)]/75 hover:text-[var(--brand-navy)]'
                }`}
              >
                {hi ? 'पंजीकरण' : 'Register'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'phone'}
                onClick={() => switchMode('phone')}
                className={`min-h-10 cursor-pointer rounded-full px-3 text-sm font-semibold transition-all ${
                  mode === 'phone'
                    ? 'bg-[#07243d] text-white shadow-sm'
                    : 'text-[var(--brand-navy)]/75 hover:text-[var(--brand-navy)]'
                }`}
              >
                {hi ? 'OTP' : 'OTP'}
              </button>
            </div>

            <form key={mode} className="mt-5 grid gap-4" onSubmit={handleSubmit}>
              {mode === 'register' ? (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold leading-tight text-[var(--brand-navy)] sm:text-[1.75rem]">
                      {hi ? 'नया खाता बनाएँ' : 'Create your account'}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {hi ? 'अपनी कारीगर जानकारी भरें और तुरंत निर्देशिका में जुड़ें।' : 'Add your worker details to join the directory.'}
                    </p>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {fields.map(field => (
                      <div key={field.id} className={`grid gap-1.5 ${field.id === 'gmail-id' ? 'sm:col-span-2' : ''}`}>
                        <Label htmlFor={field.id} className="text-xs font-semibold text-[var(--brand-navy)]">
                          {field.label}
                          {field.required && <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span>}
                        </Label>
                        <Input id={field.id} name={field.name} type={field.type} autoComplete={field.autoComplete} required={field.required} className={inputClass} />
                      </div>
                    ))}
                    <div className="grid gap-1.5">
                      <Label htmlFor="date-of-birth" className="text-xs font-semibold text-[var(--brand-navy)]">
                        {hi ? 'जन्मतिथि' : 'Date of Birth'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span>
                      </Label>
                      <Input id="date-of-birth" name="date-of-birth" type="date" required max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().slice(0, 10)} className={inputClass} />
                      <p className="text-[11px] text-muted-foreground">{hi ? 'न्यूनतम आयु 18 वर्ष।' : 'Must be at least 18 years old.'}</p>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="gender" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'लिंग' : 'Gender'}</Label>
                      <select id="gender" name="gender" defaultValue="male" className={selectClass}><option value="male">{hi ? 'पुरुष' : 'Male'}</option></select>
                    </div>
                  </div>
                  <fieldset className="grid gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--brand-cyan-soft)]/35 p-4 sm:grid-cols-2">
                    <legend className="px-2 text-xs font-bold uppercase tracking-wider text-[var(--brand-cyan-dark)]">{hi ? 'काम और क्षेत्र' : 'Work & area'}</legend>
                    <div className="grid gap-1.5 sm:col-span-2">
                      <Label htmlFor="work-type" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'काम का प्रकार' : 'Work type'}</Label>
                      <select id="work-type" name="work-type" required value={selectedTrade} onChange={event => setSelectedTrade(event.target.value)} className={selectClass}><option value="">{hi ? 'काम चुनें' : 'Choose work'}</option>{TRADE_OPTIONS.map(item => <option key={item.en} value={item.en}>{hi ? item.hi : item.en}</option>)}</select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="work-state" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'राज्य' : 'State'}</Label>
                      <select id="work-state" name="state" required value={selectedState} onChange={event => { setSelectedState(event.target.value); setSelectedDistrict(''); setSelectedSamiti(''); setSelectedGramPanchayat('') }} className={selectClass}><option value="">{hi ? 'राज्य चुनें' : 'Choose state'}</option>{stateOptions.map(([hindi, english]) => <option key={english} value={hindi}>{hi ? hindi : english}</option>)}</select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="work-district" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'ज़िला' : 'District'}</Label>
                      <select id="work-district" name="district" required value={selectedDistrict} onChange={event => { setSelectedDistrict(event.target.value); setSelectedSamiti(''); setSelectedGramPanchayat('') }} className={selectClass}><option value="">{hi ? 'ज़िला चुनें' : 'Choose district'}</option>{districtOptions.map(([hindi, english]) => <option key={english} value={hindi}>{`${hindi} (${english})`}</option>)}</select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="work-samiti" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'पंचायत समिति' : 'Panchayat Samiti'}</Label>
                      <select id="work-samiti" name="panchayat-samiti" required value={selectedSamiti} onChange={event => { setSelectedSamiti(event.target.value); setSelectedGramPanchayat('') }} disabled={!selectedDistrict || !samitiOptions.length} className={selectClass}><option value="">{hi ? (selectedDistrict === 'भीलवाड़ा' ? 'पंचायत समिति चुनें' : 'इस ज़िले की सूची अभी उपलब्ध नहीं') : (selectedDistrict === 'भीलवाड़ा' ? 'Choose panchayat samiti' : 'List not available for this district')}</option>{samitiOptions.map(([hindi, english]) => <option key={english} value={hindi}>{hi ? hindi : english}</option>)}</select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="work-gram" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'ग्राम पंचायत' : 'Gram Panchayat'}</Label>
                      <select id="work-gram" name="gram-panchayat" required value={selectedGramPanchayat} onChange={event => setSelectedGramPanchayat(event.target.value)} disabled={!selectedSamiti} className={selectClass}><option value="">{hi ? 'ग्राम पंचायत चुनें' : 'Choose gram panchayat'}</option>{gramOptions.map(item => { const [hindi, english] = item.split(' / '); return <option key={item} value={hindi}>{hi ? hindi : english}</option> })}</select>
                    </div>
                    {savedNotice && <p className="text-xs font-semibold text-[var(--brand-cyan-dark)] sm:col-span-2" role="status">{savedNotice}</p>}
                  </fieldset>
                  {previewProfile && (
                    <section className="rounded-2xl border border-[var(--brand-cyan)]/35 bg-[var(--brand-cyan-soft)] p-4" aria-labelledby="profile-preview-title">
                      <h3 id="profile-preview-title" className="font-display text-xl font-bold text-[var(--brand-navy)]">{hi ? 'दूसरे उपयोगकर्ताओं को ऐसा दिखेगा' : 'Public preview'}</h3>
                      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div><dt className="text-muted-foreground">{hi ? 'नाम' : 'Name'}</dt><dd className="font-semibold">{previewProfile.name}</dd></div>
                        <div><dt className="text-muted-foreground">{hi ? 'काम' : 'Work'}</dt><dd className="font-semibold">{previewProfile.trade}</dd></div>
                        <div><dt className="text-muted-foreground">{hi ? 'राज्य' : 'State'}</dt><dd>{previewProfile.state}</dd></div>
                        <div><dt className="text-muted-foreground">{hi ? 'ज़िला' : 'District'}</dt><dd>{formatDistrict(previewProfile.district)}</dd></div>
                        <div><dt className="text-muted-foreground">{hi ? 'समिति' : 'Samiti'}</dt><dd>{previewProfile.samiti}</dd></div>
                        <div><dt className="text-muted-foreground">{hi ? 'ग्राम' : 'Gram'}</dt><dd>{previewProfile.gram}</dd></div>
                      </dl>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button asChild size="sm" className="min-h-9"><Link to="/">{hi ? 'होम पेज पर जाएँ' : 'Go to Home'}</Link></Button>
                        {previewProfile.uid && <Button asChild size="sm" variant="outline" className="min-h-9 bg-white"><Link to={`/profile/${previewProfile.uid}`}>{hi ? 'प्रोफ़ाइल देखें' : 'View profile'}</Link></Button>}
                      </div>
                    </section>
                  )}
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="register-password" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'पासवर्ड सेट करें' : 'Set password'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                      <div className="relative">
                        <Input id="register-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} required className={`${inputClass} pr-11`} />
                        <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? (hi ? 'पासवर्ड छिपाएँ' : 'Hide password') : (hi ? 'पासवर्ड दिखाएँ' : 'Show password')} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground">{showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="confirm-password" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                      <div className="relative">
                        <Input id="confirm-password" name="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} required className={`${inputClass} pr-11`} />
                        <button type="button" onClick={() => setShowConfirmPassword(value => !value)} aria-label={showConfirmPassword ? (hi ? 'पुष्टि पासवर्ड छिपाएँ' : 'Hide confirmation password') : (hi ? 'पुष्टि पासवर्ड दिखाएँ' : 'Show confirmation password')} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground">{showConfirmPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button>
                      </div>
                    </div>
                  </div>
                </>
              ) : mode === 'phone' ? (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold leading-tight text-[var(--brand-navy)] sm:text-[1.75rem]">
                      {hi ? 'फोन OTP से लॉगिन' : 'Phone OTP Login'}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {hi ? '10 अंकों का भारतीय मोबाइल नंबर डालें — OTP से तुरंत लॉगिन होगा।' : 'Enter your 10-digit Indian mobile number to sign in with OTP.'}
                    </p>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="phone-number" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'मोबाइल नंबर (+91)' : 'Mobile number (+91)'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                    <div className="relative">
                      <Smartphone className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                      <Input
                        id="phone-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phoneNumber}
                        onChange={event => setPhoneNumber(event.target.value)}
                        disabled={Boolean(confirmationResult) || submitting}
                        className={`${inputClass} pl-11`}
                        placeholder="9876543210"
                      />
                    </div>
                  </div>
                  {confirmationResult && (
                    <div className="grid gap-1.5">
                      <Label htmlFor="otp-code" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? '6 अंकों का OTP' : '6-digit OTP'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                      <Input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otpCode}
                        onChange={event => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        className={`${inputClass} text-center font-mono text-base tracking-[0.35em]`}
                        placeholder="123456"
                      />
                    </div>
                  )}
                  <div id="recaptcha-container" />
                </>
              ) : (
                <>
                  <div>
                    <h2 className="font-display text-2xl font-bold leading-tight text-[var(--brand-navy)] sm:text-[1.75rem]">
                      {hi ? 'स्वागत है!' : 'Welcome back!'}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {hi ? 'अपने खाते में लॉगिन करें — लॉगिन होते ही होम पेज खुल जाएगा।' : 'Sign in to go straight to the homepage.'}
                    </p>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="login-identifier" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'ईमेल पता (Gmail ID)' : 'Email address (Gmail ID)'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                      <Input
                        id="login-identifier"
                        name="login-identifier"
                        type="email"
                        autoComplete="email"
                        required
                        value={loginEmail}
                        onChange={event => setLoginEmail(event.target.value)}
                        className={`${inputClass} pl-11`}
                        placeholder="example@gmail.com"
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="password" className="text-xs font-semibold text-[var(--brand-navy)]">{hi ? 'पासवर्ड' : 'Password'} <span className="ml-1 text-destructive" aria-label={hi ? 'अनिवार्य' : 'required'}>*</span></Label>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleForgotPassword}
                        className="cursor-pointer text-xs font-semibold text-[var(--brand-cyan-dark)] underline-offset-4 hover:underline"
                      >
                        {hi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                      </button>
                    </div>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                      <Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" minLength={8} required className={`${inputClass} pl-11 pr-11`} />
                      <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? (hi ? 'पासवर्ड छिपाएँ' : 'Hide password') : (hi ? 'पासवर्ड दिखाएँ' : 'Show password')} className="absolute inset-y-0 right-1 grid w-10 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground">{showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button>
                    </div>
                  </div>
                </>
              )}

              {notice && <p role="status" aria-live="polite" className={noticeClass}>{notice}</p>}

              {mode === 'register' ? (
                <Button type="submit" disabled={submitting} className="min-h-12 w-full bg-gradient-to-r from-[#07243d] to-[#007b94] text-sm font-bold text-white shadow-md hover:from-[#007b94] hover:to-[#07243d] cta-shine">
                  {submitting ? (hi ? 'पंजीकरण हो रहा है…' : 'Registering…') : (hi ? 'पंजीकरण पूरा करें' : 'Complete registration')}
                </Button>
              ) : mode === 'phone' ? (
                confirmationResult ? (
                  <div className="grid gap-2">
                    <Button type="button" disabled={submitting} onClick={() => void handleVerifyOtp()} className="min-h-12 w-full bg-gradient-to-r from-[#07243d] to-[#007b94] text-sm font-bold text-white shadow-md hover:from-[#007b94] hover:to-[#07243d] cta-shine">{submitting ? (hi ? 'सत्यापित हो रहा है…' : 'Verifying…') : (hi ? 'OTP सत्यापित करें और लॉगिन करें' : 'Verify OTP & Sign in')}</Button>
                    <Button type="button" variant="outline" disabled={submitting} onClick={() => { clearRecaptcha(); setConfirmationResult(null); setOtpCode(''); setNotice('') }} className="min-h-10 w-full">{hi ? 'नंबर बदलें / फिर से OTP भेजें' : 'Change number / Resend OTP'}</Button>
                  </div>
                ) : (
                  <Button type="button" disabled={submitting} onClick={() => void handleSendOtp()} className="min-h-12 w-full bg-gradient-to-r from-[#07243d] to-[#007b94] text-sm font-bold text-white shadow-md hover:from-[#007b94] hover:to-[#07243d] cta-shine">{submitting ? (hi ? 'OTP भेजा जा रहा है…' : 'Sending OTP…') : (hi ? 'OTP भेजें' : 'Send OTP')}</Button>
                )
              ) : (
                <Button type="submit" disabled={submitting} className="min-h-12 w-full bg-gradient-to-r from-[#07243d] to-[#007b94] text-sm font-bold text-white shadow-md hover:from-[#007b94] hover:to-[#07243d] cta-shine">
                  {submitting ? (hi ? 'लॉगिन हो रहा है…' : 'Signing in…') : (hi ? 'लॉगिन करें' : 'Sign in')}
                </Button>
              )}
            </form>

            <div className="my-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span>{hi ? 'या' : 'OR'}</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button type="button" variant="outline" disabled={submitting} onClick={() => void handleGoogleSignIn()} className={`min-h-11 w-full bg-white ${mode === 'phone' ? 'sm:col-span-2' : ''}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-1.5 size-4 shrink-0">
                  <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.7-.2-2.5H12v4.7h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
                  <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24Z" />
                  <path fill="#FBBC05" d="M5.2 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4-3.1Z" />
                  <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4 3.1c1-2.9 3.6-4.9 6.8-4.9Z" />
                </svg>
                {hi ? 'Google से जारी रखें' : 'Google'}
              </Button>
              {mode !== 'phone' && (
                <Button type="button" variant="outline" disabled={submitting} onClick={() => switchMode('phone')} className="min-h-11 w-full bg-white">
                  <Smartphone className="mr-1.5 size-4 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                  {hi ? 'फोन OTP' : 'Phone OTP'}
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
