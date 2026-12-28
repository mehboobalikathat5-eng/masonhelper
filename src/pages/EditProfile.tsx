import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { onAuthStateChanged, updateProfile, type User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSiteLanguage } from '@/App'
import { auth, db, getFirebaseErrorMessage } from '@/lib/firebase'
import { BHILWARA_SAMITIS, RAJASTHAN_DISTRICT_OPTIONS, STATE_OPTIONS } from '@/lib/locations'
import { TRADE_OPTIONS, normalizeLocationKey, type PrivateUserProfile, type PublicWorkerProfile } from '@/lib/workers'

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

export default function EditProfile({ language }: { language: 'hi' | 'en' }) {
  const hi = language === 'hi'
  const { setLanguage } = useSiteLanguage()
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [saving, setSaving] = useState(false)
  const [existingUser, setExistingUser] = useState<PrivateUserProfile | null>(null)
  const [existingWorker, setExistingWorker] = useState<PublicWorkerProfile | null>(null)
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState<'info' | 'success' | 'error'>('info')

  const [firstName, setFirstName] = useState('')
  const [middleName, setMiddleName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState('male')
  const [trade, setTrade] = useState('')
  const [state, setState] = useState('राजस्थान')
  const [district, setDistrict] = useState('')
  const [samiti, setSamiti] = useState('')
  const [gramPanchayat, setGramPanchayat] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, current => {
      setUser(current)
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!user) {
      setExistingUser(null)
      setExistingWorker(null)
      return
    }
    let active = true
    setLoadingProfile(true)
    setNotice('')

    Promise.all([
      getDoc(doc(db, 'users', user.uid)),
      getDoc(doc(db, 'workers', user.uid)),
    ])
      .then(([userSnap, workerSnap]) => {
        if (!active) return
        const uData = userSnap.exists() ? (userSnap.data() as PrivateUserProfile) : null
        const wData = workerSnap.exists() ? (workerSnap.data() as PublicWorkerProfile) : null
        setExistingUser(uData)
        setExistingWorker(wData)

        const displayParts = (user.displayName ?? '').trim().split(/\s+/).filter(Boolean)
        setFirstName(uData?.firstName ?? displayParts[0] ?? '')
        setMiddleName(uData?.middleName ?? (displayParts.length > 2 ? displayParts.slice(1, -1).join(' ') : ''))
        setLastName(uData?.lastName ?? (displayParts.length > 1 ? displayParts[displayParts.length - 1] : ''))
        setEmail(uData?.email ?? user.email ?? '')
        setContactNumber(uData?.contactNumber ?? '')
        setDateOfBirth(uData?.dateOfBirth ?? '')
        setGender(uData?.gender ?? 'male')
        setTrade(uData?.trade ?? wData?.trade ?? '')
        setState(uData?.state ?? wData?.state ?? 'राजस्थान')
        setDistrict(uData?.district ?? wData?.district ?? '')
        setSamiti(uData?.panchayatSamiti ?? wData?.panchayatSamiti ?? '')
        setGramPanchayat(uData?.gramPanchayat ?? wData?.gramPanchayat ?? '')

        if (!uData && !wData) {
          setNoticeType('info')
          setNotice(
            hi
              ? 'आपका खाता लॉगिन है, लेकिन कारीगर प्रोफ़ाइल अभी नहीं बनी है। नीचे जानकारी भरकर सेव करें।'
              : 'Your account is signed in, but your worker profile has not been created yet. Fill in your details below and save.',
          )
        }
      })
      .catch(error => {
        if (!active) return
        setNoticeType('error')
        setNotice(getFirebaseErrorMessage(error, hi))
      })
      .finally(() => {
        if (active) setLoadingProfile(false)
      })

    return () => { active = false }
  }, [user, hi])

  const samitiPresets = district === 'भीलवाड़ा' ? BHILWARA_SAMITIS : []
  const matchedSamiti = samitiPresets.find(([hiName, enName]) => {
    const key = normalizeLocationKey(samiti)
    return key === normalizeLocationKey(hiName) || key === normalizeLocationKey(enName)
  })
  const gramPresets = matchedSamiti?.[2] ?? []

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    setNotice('')

    const cleanFirst = firstName.trim()
    const cleanMiddle = middleName.trim()
    const cleanLast = lastName.trim()
    const cleanEmail = email.trim()
    const cleanPhone = contactNumber.trim()
    const cleanDob = dateOfBirth.trim()
    const cleanSamiti = normalizeLocationKey(samiti)
    const cleanGram = normalizeLocationKey(gramPanchayat)
    const fullName = [cleanFirst, cleanMiddle, cleanLast].filter(Boolean).join(' ')

    if (!cleanFirst || !cleanLast) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया पहला नाम और उपनाम भरें।' : 'Please enter your first name and last name.')
      return
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.')
      return
    }
    if (cleanPhone.length < 7 || cleanPhone.length > 20) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया सही संपर्क नंबर (7 से 20 अक्षर) दर्ज करें।' : 'Please enter a valid contact number (7 to 20 characters).')
      return
    }
    if (!cleanDob || cleanDob.length < 8 || cleanDob.length > 12) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया जन्मतिथि चुनें।' : 'Please choose your date of birth.')
      return
    }
    if (!trade || !state || !district || !cleanSamiti || !cleanGram) {
      setNoticeType('error')
      setNotice(hi ? 'कृपया काम का प्रकार और पूरा पता भरें।' : 'Please fill in your work type and full location.')
      return
    }

    setSaving(true)
    try {
      await updateProfile(user, { displayName: fullName })

      const batch = writeBatch(db)
      const userRef = doc(db, 'users', user.uid)
      const workerRef = doc(db, 'workers', user.uid)

      if (existingUser) {
        batch.update(userRef, {
          name: fullName,
          firstName: cleanFirst,
          middleName: cleanMiddle,
          lastName: cleanLast,
          email: cleanEmail,
          contactNumber: cleanPhone,
          dateOfBirth: cleanDob,
          gender,
          trade,
          state,
          district,
          panchayatSamiti: cleanSamiti,
          gramPanchayat: cleanGram,
          updatedAt: serverTimestamp(),
        })
      } else {
        batch.set(userRef, {
          uid: user.uid,
          name: fullName,
          firstName: cleanFirst,
          middleName: cleanMiddle,
          lastName: cleanLast,
          email: cleanEmail,
          contactNumber: cleanPhone,
          dateOfBirth: cleanDob,
          gender,
          trade,
          state,
          district,
          panchayatSamiti: cleanSamiti,
          gramPanchayat: cleanGram,
          plan: 'free',
          blueTick: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }

      if (existingWorker) {
        batch.update(workerRef, {
          name: fullName,
          nameLower: fullName.toLocaleLowerCase(),
          trade,
          state,
          district,
          panchayatSamiti: cleanSamiti,
          gramPanchayat: cleanGram,
          updatedAt: serverTimestamp(),
        })
      } else {
        batch.set(workerRef, {
          uid: user.uid,
          name: fullName,
          nameLower: fullName.toLocaleLowerCase(),
          trade,
          state,
          district,
          panchayatSamiti: cleanSamiti,
          gramPanchayat: cleanGram,
          blueTick: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }

      await batch.commit()

      setExistingUser(prev => ({
        uid: user.uid,
        name: fullName,
        firstName: cleanFirst,
        middleName: cleanMiddle,
        lastName: cleanLast,
        email: cleanEmail,
        contactNumber: cleanPhone,
        dateOfBirth: cleanDob,
        gender,
        trade,
        state,
        district,
        panchayatSamiti: cleanSamiti,
        gramPanchayat: cleanGram,
        plan: prev?.plan ?? 'free',
        blueTick: prev?.blueTick ?? false,
        createdAt: prev?.createdAt,
      }))
      setExistingWorker(prev => ({
        uid: user.uid,
        name: fullName,
        nameLower: fullName.toLocaleLowerCase(),
        trade,
        state,
        district,
        panchayatSamiti: cleanSamiti,
        gramPanchayat: cleanGram,
        blueTick: prev?.blueTick ?? false,
        createdAt: prev?.createdAt,
      }))

      setNoticeType('success')
      setNotice(
        hi
          ? 'आपकी प्रोफ़ाइल सफलतापूर्वक Firebase में सेव हो गई है!'
          : 'Your worker profile has been saved to Firebase!',
      )
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setSaving(false)
    }
  }

  const maxDob = new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().slice(0, 10)
  const noticeClass =
    noticeType === 'error'
      ? 'rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-destructive'
      : noticeType === 'success'
        ? 'rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-sm leading-relaxed text-foreground'
        : 'rounded-md border border-border bg-secondary px-4 py-3 text-sm leading-relaxed'

  return (
    <main className="min-h-dvh bg-secondary px-gutter py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" aria-label={hi ? 'Mason & Helper होम' : 'Mason & Helper home'} className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <Brand />
          </Link>
          <div className="flex items-center gap-3">
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
              <span className="sr-only">{hi ? 'भाषा चुनें' : 'Choose language'}</span>
              <select aria-label={hi ? 'भाषा चुनें' : 'Choose language'} value={language} onChange={event => setLanguage(event.target.value as 'hi' | 'en')} className="min-h-11 rounded-full border border-input bg-card px-4 text-sm font-medium text-foreground">
                <option value="hi">हिंदी</option>
                <option value="en">English</option>
              </select>
            </label>
            <Button variant="outline" asChild className="min-h-11 shrink-0">
              <Link to={user ? `/profile/${user.uid}` : '/'}>
                <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
                {user ? (hi ? 'प्रोफ़ाइल' : 'Profile') : (hi ? 'होम' : 'Home')}
              </Link>
            </Button>
          </div>
        </header>

        <section className="mt-8 rounded-xl border border-border bg-card p-5 shadow-raised sm:mt-12 sm:p-9">
          <h1 className="font-display text-3xl font-semibold leading-tight">
            {existingWorker
              ? (hi ? 'अपनी प्रोफ़ाइल बदलें' : 'Edit Your Profile')
              : (hi ? 'अपनी कारीगर प्रोफ़ाइल पूरी करें' : 'Complete Your Worker Profile')}
          </h1>

          {!authReady || loadingProfile ? (
            <p className="mt-6 text-sm text-muted-foreground">{hi ? 'लोड हो रहा है…' : 'Loading…'}</p>
          ) : !user ? (
            <div className="mt-6 grid gap-4">
              <p className="text-muted-foreground">
                {hi
                  ? 'प्रोफ़ाइल जानकारी जोड़ने या बदलने के लिए पहले लॉगिन करें।'
                  : 'Please sign in first to add or update your profile details.'}
              </p>
              <Button asChild className="min-h-11 w-fit">
                <Link to="/sign-in?mode=login">{hi ? 'लॉगिन करें' : 'Sign in'}</Link>
              </Button>
            </div>
          ) : (
            <form className="mt-6 grid gap-5" onSubmit={handleSave}>
              {notice && (
                <div role="status" aria-live="polite" className={noticeClass}>
                  <p className="flex items-start gap-2">
                    {noticeType === 'success' && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />}
                    <span>{notice}</span>
                  </p>
                  {noticeType === 'success' && (
                    <Button asChild variant="outline" className="mt-3 min-h-11">
                      <Link to={`/profile/${user.uid}`}>{hi ? 'अपनी लाइव प्रोफ़ाइल देखें' : 'View your live profile'}</Link>
                    </Button>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="ep-first-name">{hi ? 'पहला नाम' : 'First Name'} <span className="text-destructive">*</span></Label>
                  <Input id="ep-first-name" required maxLength={60} value={firstName} onChange={event => setFirstName(event.target.value)} className="min-h-11" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ep-middle-name">{hi ? 'मध्य नाम' : 'Middle Name'}</Label>
                  <Input id="ep-middle-name" maxLength={60} value={middleName} onChange={event => setMiddleName(event.target.value)} className="min-h-11" />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="ep-last-name">{hi ? 'उपनाम' : 'Last Name'} <span className="text-destructive">*</span></Label>
                <Input id="ep-last-name" required maxLength={60} value={lastName} onChange={event => setLastName(event.target.value)} className="min-h-11" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="ep-phone">{hi ? 'संपर्क नंबर (निजी)' : 'Contact Number (Private)'} <span className="text-destructive">*</span></Label>
                  <Input id="ep-phone" type="tel" required minLength={7} maxLength={20} value={contactNumber} onChange={event => setContactNumber(event.target.value)} className="min-h-11" placeholder="9876543210" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ep-email">{hi ? 'ईमेल पता (निजी)' : 'Email Address (Private)'} <span className="text-destructive">*</span></Label>
                  <Input id="ep-email" type="email" required maxLength={160} value={email} onChange={event => setEmail(event.target.value)} className="min-h-11" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="ep-dob">{hi ? 'जन्मतिथि' : 'Date of Birth'} <span className="text-destructive">*</span></Label>
                  <Input id="ep-dob" type="date" required max={maxDob} value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} className="min-h-11" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ep-gender">{hi ? 'लिंग' : 'Gender'}</Label>
                  <select id="ep-gender" value={gender} onChange={event => setGender(event.target.value)} className="min-h-11 rounded-md border border-input bg-background px-3 text-foreground">
                    <option value="male">{hi ? 'पुरुष' : 'Male'}</option>
                    <option value="female">{hi ? 'महिला' : 'Female'}</option>
                    <option value="other">{hi ? 'अन्य' : 'Other'}</option>
                  </select>
                </div>
              </div>

              <fieldset className="grid gap-4 rounded-lg border border-border p-4">
                <legend className="px-2 font-semibold">{hi ? 'काम और क्षेत्र (सार्वजनिक)' : 'Work and Area (Public)'}</legend>

                <div className="grid gap-2">
                  <Label htmlFor="ep-trade">{hi ? 'काम का प्रकार' : 'Work Type'} <span className="text-destructive">*</span></Label>
                  <select id="ep-trade" required value={trade} onChange={event => setTrade(event.target.value)} className="min-h-11 rounded-md border border-input bg-background px-3">
                    <option value="">{hi ? 'काम चुनें' : 'Choose work'}</option>
                    {TRADE_OPTIONS.map(item => (
                      <option key={item.en} value={item.en}>{hi ? item.hi : item.en}</option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="ep-state">{hi ? 'राज्य' : 'State'} <span className="text-destructive">*</span></Label>
                    <select id="ep-state" required value={state} onChange={event => { setState(event.target.value); setDistrict(''); setSamiti(''); setGramPanchayat('') }} className="min-h-11 rounded-md border border-input bg-background px-3">
                      <option value="">{hi ? 'राज्य चुनें' : 'Choose state'}</option>
                      {STATE_OPTIONS.map(([hindi, english]) => (
                        <option key={english} value={hindi}>{hi ? hindi : english}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="ep-district">{hi ? 'ज़िला' : 'District'} <span className="text-destructive">*</span></Label>
                    <select id="ep-district" required value={district} onChange={event => { setDistrict(event.target.value); setSamiti(''); setGramPanchayat('') }} className="min-h-11 rounded-md border border-input bg-background px-3">
                      <option value="">{hi ? 'ज़िला चुनें' : 'Choose district'}</option>
                      {RAJASTHAN_DISTRICT_OPTIONS.map(([hindi, english]) => (
                        <option key={english} value={hindi}>{`${hindi} (${english})`}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="ep-samiti">{hi ? 'पंचायत समिति' : 'Panchayat Samiti'} <span className="text-destructive">*</span></Label>
                    {samitiPresets.length > 0 ? (
                      <select id="ep-samiti" required value={samiti} onChange={event => { setSamiti(event.target.value); setGramPanchayat('') }} className="min-h-11 rounded-md border border-input bg-background px-3">
                        <option value="">{hi ? 'पंचायत समिति चुनें' : 'Choose panchayat samiti'}</option>
                        {samitiPresets.map(([hindi, english]) => (
                          <option key={english} value={hindi}>{hi ? hindi : english}</option>
                        ))}
                      </select>
                    ) : (
                      <Input id="ep-samiti" required maxLength={80} value={samiti} onChange={event => setSamiti(event.target.value)} placeholder={hi ? 'पंचायत समिति का नाम लिखें' : 'Enter panchayat samiti'} className="min-h-11" />
                    )}
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="ep-gram">{hi ? 'ग्राम पंचायत' : 'Gram Panchayat'} <span className="text-destructive">*</span></Label>
                    {gramPresets.length > 0 ? (
                      <select id="ep-gram" required value={gramPanchayat} onChange={event => setGramPanchayat(event.target.value)} className="min-h-11 rounded-md border border-input bg-background px-3">
                        <option value="">{hi ? 'ग्राम पंचायत चुनें' : 'Choose gram panchayat'}</option>
                        {gramPresets.map(item => {
                          const [hindi, english] = item.split(' / ')
                          return <option key={item} value={hindi}>{hi ? hindi : english}</option>
                        })}
                      </select>
                    ) : (
                      <Input id="ep-gram" required maxLength={100} value={gramPanchayat} onChange={event => setGramPanchayat(event.target.value)} placeholder={hi ? 'ग्राम पंचायत का नाम लिखें' : 'Enter gram panchayat'} className="min-h-11" />
                    )}
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {hi
                    ? 'आपका फ़ोन नंबर, ईमेल और जन्मतिथि निजी रहते हैं। खोज निर्देशिका में केवल नाम, काम और क्षेत्र दिखेगा।'
                    : 'Your phone number, email and date of birth remain private. Only your name, trade and area appear publicly.'}
                </p>
              </fieldset>

              <Button type="submit" disabled={saving} className="min-h-11 w-full">
                <Save className="mr-2 size-4" aria-hidden="true" />
                {saving
                  ? (hi ? 'सेव हो रहा है…' : 'Saving…')
                  : (hi ? 'प्रोफ़ाइल सेव करें' : 'Save Profile')}
              </Button>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
