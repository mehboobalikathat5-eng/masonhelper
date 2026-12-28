import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { useSiteLanguage } from '@/App'
import { ArrowLeft, BadgeCheck, Camera, Check, LockKeyhole, Pencil, Phone, Share2, Star, Trash2 } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { auth, db, getFirebaseErrorMessage, storage } from '@/lib/firebase'
import { compressImage } from '@/lib/images'
import { formatDistrict } from '@/lib/locations'
import { getTradeLabel, type BlueTickRequest, type PublicWorkerProfile } from '@/lib/workers'

type DemoWorker = { name: string; trade: 'Mason' | 'Helper' | 'Contractor'; state: string; district: string; panchayatSamiti: string; gramPanchayat: string }
const demoWorkers: Record<string, DemoWorker> = {
  'ravi-kumar': { name: 'Ravi Kumar (रवि कुमार)', trade: 'Mason', state: 'Rajasthan (राजस्थान)', district: 'भीलवाड़ा (Bhilwara)', panchayatSamiti: 'Asind (आसीन्द)', gramPanchayat: 'Barana (बराणा)' },
  'mohan-singh': { name: 'Mohan Singh (मोहन सिंह)', trade: 'Helper', state: 'Rajasthan (राजस्थान)', district: 'भीलवाड़ा (Bhilwara)', panchayatSamiti: 'Asind (आसीन्द)', gramPanchayat: 'Sulwada (सुलवाड़ा)' },
  'suresh-yadav': { name: 'Suresh Yadav (सुरेश यादव)', trade: 'Contractor', state: 'Rajasthan (राजस्थान)', district: 'भीलवाड़ा (Bhilwara)', panchayatSamiti: 'Kareda (करेड़ा)', gramPanchayat: 'Thana (थाणा)' }
}
const tradeHindi: Record<DemoWorker['trade'], string> = { Mason: 'राजमिस्त्री', Helper: 'बेलदार', Contractor: 'ठेकेदार' }

export default function Profile({ language }: { language: 'hi' | 'en' }) {
  const hi = language === 'hi'
  const { username = '' } = useParams()
  const demoWorker = demoWorkers[username]
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [liveWorker, setLiveWorker] = useState<PublicWorkerProfile | null>(null)
  const [loading, setLoading] = useState(!demoWorker && Boolean(username))
  const [loadError, setLoadError] = useState('')

  // Real Firestore ratings state
  const [rating, setRating] = useState(0)
  const [ratingAvg, setRatingAvg] = useState<number | null>(null)
  const [ratingCount, setRatingCount] = useState(0)
  const [ratingBusy, setRatingBusy] = useState(false)

  // Real Blue Tick request state (₹399 manual UPI verification -> Admin approval)
  const [blueTickReq, setBlueTickReq] = useState<BlueTickRequest | null>(null)
  const [showBlueTickForm, setShowBlueTickForm] = useState(false)
  const [paymentRef, setPaymentRef] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)

  // Permanent Firebase Storage photo state (plus local preview fallback for demo profiles)
  const [demoProfilePhoto, setDemoProfilePhoto] = useState('')
  const [demoPhotos, setDemoPhotos] = useState<string[]>([])
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingGallery, setUploadingGallery] = useState(false)
  const [deletingUrl, setDeletingUrl] = useState('')
  const profilePhotoInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const [notice, setNotice] = useState('')
  const { setLanguage } = useSiteLanguage()
  const isOwnProfile = Boolean(currentUser && username && currentUser.uid === username)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, setCurrentUser)
    return unsubscribe
  }, [])

  useEffect(() => {
    if (demoWorker || !username) {
      setLiveWorker(null)
      setLoading(false)
      setLoadError('')
      return
    }
    let active = true
    setLoading(true)
    setLoadError('')
    getDoc(doc(db, 'workers', username))
      .then(snapshot => {
        if (!active) return
        if (snapshot.exists()) {
          setLiveWorker(snapshot.data() as PublicWorkerProfile)
        } else {
          setLiveWorker(null)
        }
      })
      .catch(error => {
        if (!active) return
        setLiveWorker(null)
        setLoadError(getFirebaseErrorMessage(error, hi))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [demoWorker, username, hi])

  // Load anonymous rating aggregate for live Firestore profiles
  useEffect(() => {
    if (demoWorker || !username || !liveWorker) {
      setRatingAvg(null)
      setRatingCount(0)
      setRating(0)
      return
    }
    let active = true
    getDocs(collection(db, 'workers', username, 'ratings'))
      .then(snapshot => {
        if (!active) return
        const values: number[] = []
        let myRating = 0
        snapshot.forEach(item => {
          const data = item.data() as { rating?: unknown }
          if (typeof data.rating === 'number' && data.rating >= 1 && data.rating <= 5) {
            values.push(data.rating)
            if (currentUser && item.id === currentUser.uid) {
              myRating = data.rating
            }
          }
        })
        setRatingCount(values.length)
        setRatingAvg(values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
        setRating(myRating)
      })
      .catch(() => {
        if (!active) return
      })
    return () => { active = false }
  }, [demoWorker, username, liveWorker, currentUser])

  // Load owner's own Blue Tick request status
  useEffect(() => {
    if (demoWorker || !isOwnProfile || !username) {
      setBlueTickReq(null)
      return
    }
    let active = true
    getDoc(doc(db, 'blueTickRequests', username))
      .then(snapshot => {
        if (!active) return
        if (snapshot.exists()) {
          const reqData = snapshot.data() as BlueTickRequest
          setBlueTickReq(reqData)
          setPaymentRef(reqData.paymentRef ?? '')
        } else {
          setBlueTickReq(null)
        }
      })
      .catch(() => {
        if (!active) return
        setBlueTickReq(null)
      })
    return () => { active = false }
  }, [demoWorker, isOwnProfile, username])

  const worker = demoWorker
    ? {
        name: demoWorker.name,
        tradeRaw: demoWorker.trade,
        tradeLabel: hi ? tradeHindi[demoWorker.trade] : demoWorker.trade,
        state: demoWorker.state,
        district: demoWorker.district,
        panchayatSamiti: demoWorker.panchayatSamiti,
        gramPanchayat: demoWorker.gramPanchayat,
        blueTick: false,
        photoURL: demoProfilePhoto || undefined,
        galleryUrls: demoPhotos,
        isDemo: true,
      }
    : liveWorker
      ? {
          name: liveWorker.name,
          tradeRaw: liveWorker.trade,
          tradeLabel: getTradeLabel(liveWorker.trade, hi),
          state: liveWorker.state,
          district: liveWorker.district,
          panchayatSamiti: liveWorker.panchayatSamiti,
          gramPanchayat: liveWorker.gramPanchayat,
          blueTick: Boolean(liveWorker.blueTick),
          photoURL: liveWorker.photoURL,
          galleryUrls: liveWorker.galleryUrls ?? [],
          isDemo: false,
        }
      : null

  const isNotFound = !loading && !worker
  const displayedGallery = worker?.galleryUrls ?? []
  const initials = worker
    ? worker.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part[0]?.toUpperCase() ?? '')
        .join('')
    : ''
  const workerIdLabel = `MH-${username.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase() || 'WORKER'}`

  async function savePhotoFieldsToFirestore(uid: string, fields: { photoURL?: string; galleryUrls?: string[] }) {
    const batch = writeBatch(db)
    batch.update(doc(db, 'workers', uid), {
      ...fields,
      updatedAt: serverTimestamp(),
    })
    const userSnap = await getDoc(doc(db, 'users', uid))
    if (userSnap.exists()) {
      batch.update(doc(db, 'users', uid), {
        ...fields,
        updatedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  }

  async function handleRate(value: number) {
    if (!worker || worker.isDemo) {
      setRating(value)
      setNotice(hi ? 'यह नमूना प्रोफ़ाइल है; असली रेटिंग पंजीकृत कारीगरों के लिए Cloud Firestore में सेव होती है।' : 'This is a demo profile; real ratings save to Cloud Firestore for registered workers.')
      return
    }
    if (!currentUser) {
      setNotice(hi ? 'रेटिंग देने के लिए पहले लॉगिन करें।' : 'Please sign in first to submit a rating.')
      return
    }
    if (isOwnProfile) {
      setNotice(hi ? 'आप अपनी खुद की प्रोफ़ाइल को रेटिंग नहीं दे सकते।' : 'You cannot rate your own profile.')
      return
    }
    setRatingBusy(true)
    setNotice('')
    try {
      const ratingRef = doc(db, 'workers', username, 'ratings', currentUser.uid)
      const existing = await getDoc(ratingRef)
      if (existing.exists()) {
        await updateDoc(ratingRef, {
          rating: value,
          updatedAt: serverTimestamp(),
        })
      } else {
        await setDoc(ratingRef, {
          workerId: username,
          raterUid: currentUser.uid,
          rating: value,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }
      const snapshot = await getDocs(collection(db, 'workers', username, 'ratings'))
      const values: number[] = []
      snapshot.forEach(item => {
        const d = item.data() as { rating?: unknown }
        if (typeof d.rating === 'number' && d.rating >= 1 && d.rating <= 5) values.push(d.rating)
      })
      setRating(value)
      setRatingCount(values.length)
      setRatingAvg(values.length ? values.reduce((a, b) => a + b, 0) / values.length : null)
      setNotice(hi ? `धन्यवाद! आपकी ${value} स्टार रेटिंग सुरक्षित रूप से सेव हो गई है (आपका नाम सार्वजनिक नहीं दिखता)।` : `Thanks! Your ${value}-star rating has been saved anonymously.`)
    } catch (error) {
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setRatingBusy(false)
    }
  }

  async function submitBlueTickRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!worker || worker.isDemo) {
      setNotice(hi ? '₹399 Blue Tick आवेदन केवल असली पंजीकृत प्रोफ़ाइल के लिए उपलब्ध है।' : '₹399 Blue Tick verification is only available for real registered profiles.')
      return
    }
    if (!currentUser || !isOwnProfile) {
      setNotice(hi ? 'Blue Tick आवेदन केवल प्रोफ़ाइल मालिक लॉगिन करके कर सकता है।' : 'Only the signed-in profile owner can submit a Blue Tick request.')
      return
    }
    const cleanRef = paymentRef.trim()
    if (cleanRef.length < 6 || cleanRef.length > 80) {
      setNotice(hi ? 'कृपया सही UPI / UTR / भुगतान रेफरेंस नंबर (कम से कम 6 अक्षर) दर्ज करें।' : 'Please enter a valid UPI / UTR payment reference (at least 6 characters).')
      return
    }
    // Note: Automated Razorpay/UPI verification should verify HMAC signatures on a
    // trusted server endpoint / Cloud Function before setting blueTick: true.
    setRequestBusy(true)
    setNotice('')
    try {
      const reqRef = doc(db, 'blueTickRequests', currentUser.uid)
      if (blueTickReq && (blueTickReq.status === 'pending' || blueTickReq.status === 'rejected')) {
        await updateDoc(reqRef, {
          workerName: worker.name,
          trade: worker.tradeRaw,
          district: worker.district,
          paymentRef: cleanRef,
          status: 'pending',
          updatedAt: serverTimestamp(),
        })
      } else {
        await setDoc(reqRef, {
          uid: currentUser.uid,
          workerName: worker.name,
          trade: worker.tradeRaw,
          district: worker.district,
          amountInr: 399,
          paymentRef: cleanRef,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }
      setBlueTickReq({
        uid: currentUser.uid,
        workerName: worker.name,
        trade: worker.tradeRaw,
        district: worker.district,
        amountInr: 399,
        paymentRef: cleanRef,
        status: 'pending',
      })
      setShowBlueTickForm(false)
      setNotice(
        hi
          ? '₹399 Blue Tick आवेदन जमा हो गया है! एडमिन सत्यापन के बाद आपकी प्रोफ़ाइल पर Blue Tick सक्रिय हो जाएगा।'
          : 'Your ₹399 Blue Tick request has been submitted! It will activate after admin verification.',
      )
    } catch (error) {
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setRequestBusy(false)
    }
  }

  async function handleProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !worker) return

    if (worker.isDemo) {
      setDemoProfilePhoto(URL.createObjectURL(file))
      setNotice(hi ? 'यह नमूना प्रोफ़ाइल है; असली प्रोफ़ाइल पर तस्वीरें स्थायी रूप से Firebase Storage में सेव होती हैं।' : 'Demo profile only; real profiles save photos permanently to Firebase Storage.')
      return
    }
    if (!currentUser || !isOwnProfile) {
      setNotice(hi ? 'केवल प्रोफ़ाइल मालिक ही तस्वीर बदल सकता है।' : 'Only the profile owner can update the photo.')
      return
    }

    setUploadingAvatar(true)
    setNotice('')
    try {
      const compressed = await compressImage(file)
      const storageRef = ref(storage, `workers/${currentUser.uid}/profile.${compressed.extension}`)
      await uploadBytes(storageRef, compressed.blob, { contentType: compressed.contentType })
      const downloadUrl = await getDownloadURL(storageRef)
      await savePhotoFieldsToFirestore(currentUser.uid, { photoURL: downloadUrl })
      setLiveWorker(prev => prev ? { ...prev, photoURL: downloadUrl } : prev)
      setNotice(hi ? 'प्रोफ़ाइल तस्वीर स्थायी रूप से सेव हो गई है!' : 'Profile photo saved permanently!')
    } catch (error) {
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setUploadingAvatar(false)
    }
  }

  async function handleGalleryUpload(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!selectedFiles.length || !worker) return

    const remaining = Math.max(0, 4 - displayedGallery.length)
    const files = selectedFiles.slice(0, remaining)
    if (!files.length) return

    if (worker.isDemo) {
      const urls = files.map(file => URL.createObjectURL(file))
      setDemoPhotos(current => [...current, ...urls].slice(0, 4))
      setNotice(hi ? 'यह नमूना प्रोफ़ाइल है; असली प्रोफ़ाइल पर तस्वीरें स्थायी रूप से Firebase Storage में सेव होती हैं।' : 'Demo profile only; real profiles save photos permanently to Firebase Storage.')
      return
    }
    if (!currentUser || !isOwnProfile) {
      setNotice(hi ? 'केवल प्रोफ़ाइल मालिक ही गैलरी में तस्वीरें जोड़ सकता है।' : 'Only the profile owner can add gallery photos.')
      return
    }

    setUploadingGallery(true)
    setNotice('')
    try {
      const uploadedUrls: string[] = []
      const stamp = Date.now()
      for (let i = 0; i < files.length; i += 1) {
        const compressed = await compressImage(files[i])
        const storageRef = ref(storage, `workers/${currentUser.uid}/gallery/${stamp}-${i}.${compressed.extension}`)
        await uploadBytes(storageRef, compressed.blob, { contentType: compressed.contentType })
        const url = await getDownloadURL(storageRef)
        uploadedUrls.push(url)
      }
      const nextGallery = [...displayedGallery, ...uploadedUrls].slice(0, 4)
      await savePhotoFieldsToFirestore(currentUser.uid, { galleryUrls: nextGallery })
      setLiveWorker(prev => prev ? { ...prev, galleryUrls: nextGallery } : prev)
      setNotice(hi ? `${uploadedUrls.length} तस्वीर स्थायी रूप से गैलरी में सेव हो गई!` : `Saved ${uploadedUrls.length} photo${uploadedUrls.length === 1 ? '' : 's'} to your gallery!`)
    } catch (error) {
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setUploadingGallery(false)
    }
  }

  async function handleDeleteGalleryPhoto(targetUrl: string) {
    if (!worker || worker.isDemo) {
      setDemoPhotos(current => current.filter(url => url !== targetUrl))
      return
    }
    if (!currentUser || !isOwnProfile) return

    setDeletingUrl(targetUrl)
    setNotice('')
    try {
      const nextGallery = displayedGallery.filter(url => url !== targetUrl)
      await savePhotoFieldsToFirestore(currentUser.uid, { galleryUrls: nextGallery })
      setLiveWorker(prev => prev ? { ...prev, galleryUrls: nextGallery } : prev)
      try {
        await deleteObject(ref(storage, targetUrl))
      } catch {
        // Ignore missing storage object if already removed manually
      }
      setNotice(hi ? 'तस्वीर गैलरी से हटा दी गई।' : 'Photo removed from gallery.')
    } catch (error) {
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setDeletingUrl('')
    }
  }

  const ratingLabel = (value: number) => hi ? `${value} में से 5 स्टार` : `${value} out of 5 stars`
  const demoPhone = '9876543210'
  const maskedPhone = `××××××${demoPhone.slice(-4)}`
  const shareUrl = typeof window !== 'undefined' ? window.location.href : ''
  const shareText = worker ? (hi ? `${worker.name} — ${worker.tradeLabel} की प्रोफ़ाइल` : `${worker.name} — ${worker.tradeLabel} profile`) : ''
  function shareProfile() {
    if (navigator.share) {
      navigator.share({ title: shareText, text: shareText, url: shareUrl }).catch(() => {})
      return
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`, '_blank', 'noopener,noreferrer')
  }

  const blueTickStatusLabel = worker?.blueTick
    ? (hi ? 'सत्यापित ब्लू टिक' : 'Verified')
    : blueTickReq?.status === 'pending'
      ? (hi ? 'समीक्षा में' : 'Pending review')
      : blueTickReq?.status === 'rejected'
        ? (hi ? 'अस्वीकृत' : 'Rejected')
        : (hi ? 'अभी नहीं' : 'Not active')

  const canManagePhotos = Boolean(worker && (worker.isDemo || isOwnProfile))

  const idRows: Array<[string, string]> = worker
    ? [
        ['ID No', workerIdLabel],
        [hi ? 'राज्य' : 'State', worker.state],
        [hi ? 'ज़िला' : 'District', formatDistrict(worker.district)],
        [hi ? 'समिति' : 'Samiti', worker.panchayatSamiti],
        [hi ? 'ग्राम' : 'Gram', worker.gramPanchayat],
        [hi ? 'ईमेल' : 'Email', hi ? 'सुरक्षित (निजी)' : 'Protected (private)'],
        [hi ? 'फ़ोन' : 'Phone', worker.isDemo ? maskedPhone : (hi ? 'सुरक्षित (निजी)' : 'Protected (private)')],
      ]
    : []

  return (
    <div className="min-h-dvh bg-[var(--background)]">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[4.5rem] max-w-content flex-wrap items-center justify-between gap-3 px-gutter">
          <Link to="/" aria-label={hi ? 'होम' : 'Home'} className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <Brand />
          </Link>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
              <span className="sr-only">{hi ? 'भाषा चुनें' : 'Choose language'}</span>
              <select aria-label={hi ? 'भाषा चुनें' : 'Choose language'} value={language} onChange={event => setLanguage(event.target.value as 'hi' | 'en')} className="min-h-10 rounded-full border border-input bg-card px-4 text-sm font-medium text-foreground">
                <option value="hi">हिंदी</option>
                <option value="en">English</option>
              </select>
            </label>
            <Button asChild variant="outline" className="min-h-10">
              <Link to="/"><ArrowLeft className="size-4" aria-hidden="true" />{hi ? 'खोज पर लौटें' : 'Back to search'}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full min-w-0 max-w-content overflow-x-clip px-gutter py-8 sm:py-12">
        <h1 id="page-title" className={isNotFound || loading ? 'text-center text-4xl font-bold text-[var(--brand-navy)]' : 'sr-only'}>
          {loading
            ? (hi ? 'प्रोफ़ाइल लोड हो रही है…' : 'Loading profile…')
            : isNotFound
              ? (isOwnProfile
                  ? (hi ? 'अपनी कारीगर प्रोफ़ाइल पूरी करें' : 'Complete your worker profile')
                  : (hi ? 'प्रोफ़ाइल नहीं मिली' : 'Profile not found'))
              : `${worker?.name} — ${worker?.tradeLabel}`}
        </h1>

        {loading ? (
          <section className="grid min-h-72 place-items-center text-center">
            <p className="text-muted-foreground">{hi ? 'Firebase से प्रोफ़ाइल लोड की जा रही है…' : 'Loading profile from Firebase…'}</p>
          </section>
        ) : isNotFound ? (
          <section className="grid min-h-56 place-items-center text-center">
            <div className="max-w-md rounded-[1.25rem] border border-border bg-card p-8 shadow-raised">
              <p className="text-muted-foreground">
                {loadError ||
                  (isOwnProfile
                    ? (hi
                        ? 'आपका खाता लॉगिन है, लेकिन आपकी कारीगर जानकारी अभी Cloud Firestore में सेव नहीं हुई है। नीचे क्लिक करके अपना नाम, काम और क्षेत्र जोड़ें।'
                        : 'Your account is signed in, but your worker details are not saved in Cloud Firestore yet. Click below to add your name, trade and area.')
                    : (hi ? 'यह प्रोफ़ाइल नाम उपलब्ध नहीं है।' : 'That profile name is not available.'))}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {isOwnProfile && (
                  <Button asChild className="min-h-11">
                    <Link to="/edit-profile">
                      <Pencil className="size-4" aria-hidden="true" />
                      {hi ? 'प्रोफ़ाइल जानकारी जोड़ें' : 'Add Profile Details'}
                    </Link>
                  </Button>
                )}
                <Button asChild variant={isOwnProfile ? 'outline' : 'default'} className="min-h-11">
                  <Link to="/">{hi ? 'खोज पर लौटें' : 'Back to search'}</Link>
                </Button>
              </div>
            </div>
          </section>
        ) : worker && (
          <>
            <input ref={profilePhotoInput} type="file" accept="image/*" onChange={event => void handleProfilePhoto(event)} className="sr-only" aria-label={hi ? 'अपनी प्रोफ़ाइल तस्वीर बदलें' : 'Change your profile photo'} />

            <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,25.5rem)_minmax(0,1fr)]">
              {/* Corporate Digital Worker ID Card (inspired by Navy & Cyan vertical ID format) */}
              <article
                aria-label={hi ? `${worker.name} डिजिटल पहचान कार्ड` : `${worker.name} digital ID card`}
                className="relative mx-auto flex w-full max-w-[25.5rem] flex-col overflow-hidden rounded-[1.35rem] border border-[var(--border)] bg-white shadow-[0_16px_44px_rgba(7,36,61,0.14)]"
              >
                {/* Subtle diagonal watermark backdrop matching reference card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-14 top-24 bg-[#edf3f8]"
                  style={{ clipPath: 'polygon(100% 6%, 100% 100%, 10% 100%)' }}
                />

                {/* Top Angled Navy + Cyan Header */}
                <div className="relative h-[7.75rem] w-full shrink-0 overflow-hidden bg-white">
                  <svg viewBox="0 0 400 130" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
                    {/* Vivid Cyan diagonal ribbon along right & bottom-right edge */}
                    <path d="M220 0 H400 V64 L322 108 H200 Z" fill="#00A8C8" />
                    {/* Deep Navy sweeping banner giving Brand plenty of solid dark background */}
                    <path d="M0 0 H376 L316 84 Q298 104 264 104 H0 Z" fill="#07243D" />
                  </svg>
                  <div className="relative z-10 px-5 pt-5">
                    <span className="inline-block origin-left scale-[0.88]">
                      <Brand light />
                    </span>
                  </div>
                </div>

                {/* Circular Avatar with Signature Cyan Ring */}
                <div className="relative z-10 -mt-12 flex justify-center">
                  <div className="relative">
                    <div className="size-32 overflow-hidden rounded-full border-[5px] border-[var(--brand-cyan)] bg-white p-1 shadow-[0_10px_28px_rgba(7,36,61,0.18)]">
                      {worker.photoURL ? (
                        <img
                          src={worker.photoURL}
                          width="128"
                          height="128"
                          alt={worker.name}
                          className="size-full rounded-full object-cover"
                        />
                      ) : (
                        <div
                          className="grid size-full place-items-center rounded-full bg-gradient-to-br from-[#07243D] to-[#007B94] font-display text-4xl font-bold tracking-wider text-white"
                          aria-label={hi ? 'प्रोफ़ाइल तस्वीर उपलब्ध नहीं' : 'No profile photo'}
                        >
                          {initials}
                        </div>
                      )}
                    </div>
                    {canManagePhotos && (
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => profilePhotoInput.current?.click()}
                        title={hi ? 'प्रोफ़ाइल तस्वीर बदलें' : 'Change profile photo'}
                        aria-label={hi ? 'प्रोफ़ाइल तस्वीर बदलें' : 'Change profile photo'}
                        className="absolute bottom-1 right-1 grid size-10 place-items-center rounded-full border-2 border-white bg-[var(--brand-navy)] text-white shadow-md transition-colors hover:bg-[var(--brand-cyan-dark)] disabled:opacity-60"
                      >
                        <Camera className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Name, Verified Tick, Trade Subtitle, Divider */}
                <div className="relative z-10 px-7 pt-5 text-center">
                  <h2 id="profile-name" className="inline-flex flex-wrap items-center justify-center gap-1.5 font-display text-[1.95rem] font-bold leading-tight tracking-tight text-[var(--brand-cyan-dark)]">
                    <span>{worker.name}</span>
                    {worker.blueTick && (
                      <BadgeCheck className="size-6 shrink-0 text-[var(--brand-cyan)]" aria-label={hi ? 'सत्यापित ब्लू टिक' : 'Verified Blue Tick'} />
                    )}
                  </h2>
                  <p className="mt-1 font-label text-sm font-bold uppercase tracking-[0.14em] text-[var(--brand-navy)]">
                    {worker.tradeLabel}
                    {worker.isDemo ? (hi ? ' · नमूना' : ' · DEMO') : ''}
                  </p>
                  <div className="mx-auto mt-4 h-[1.5px] w-24 rounded-full bg-[var(--brand-navy)]/35" aria-hidden="true" />
                  {uploadingAvatar && (
                    <p className="mt-2 text-xs font-medium text-[var(--brand-cyan-dark)]" role="status">
                      {hi ? 'तस्वीर अपलोड हो रही है…' : 'Uploading photo…'}
                    </p>
                  )}
                </div>

                {/* Aligned Key : Value Details List (matching reference card) */}
                <dl className="relative z-10 mx-auto grid w-full max-w-[19.5rem] gap-2.5 px-6 py-6 text-[0.9rem]">
                  {idRows.map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[5.5rem_0.75rem_minmax(0,1fr)] items-start gap-1">
                      <dt className="font-semibold text-[var(--brand-navy)]">{label}</dt>
                      <span className="font-semibold text-[var(--muted-foreground)]" aria-hidden="true">:</span>
                      <dd className="break-words text-[#274157]">{value}</dd>
                    </div>
                  ))}
                </dl>

                {/* Bottom Angled Cyan + Navy Website Strip */}
                <div className="relative mt-auto h-[4.5rem] w-full shrink-0 overflow-hidden bg-white">
                  <svg viewBox="0 0 400 76" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
                    {/* Cyan accent left */}
                    <path d="M0 28 H38 L78 76 H0 Z" fill="#00A8C8" />
                    {/* Deep Navy sweeping right with crisp white diagonal separator */}
                    <path d="M88 76 L122 22 Q134 8 158 8 H400 V76 Z" fill="#07243D" />
                  </svg>
                  <div className="relative z-10 flex h-full items-end justify-end px-5 pb-3.5">
                    <span className="font-display text-[0.8rem] font-semibold tracking-[0.04em] text-white sm:text-[0.86rem]">
                      www.masonhelpernearby.site
                    </span>
                  </div>
                </div>
              </article>

              {/* Right Column: Actions, Blue Tick Verification, Real Ratings, Privacy */}
              <div className="grid min-w-0 gap-5">
                {/* Actions & Verification Card */}
                <section className="rounded-[1.25rem] border border-[var(--border)] bg-card p-6 shadow-raised">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-label text-xs font-bold uppercase tracking-[0.12em] text-[var(--brand-cyan-dark)]">
                        {worker.isDemo ? (hi ? 'नमूना प्रोफ़ाइल' : 'Demo Profile') : (hi ? 'सत्यापित निर्देशिका प्रोफ़ाइल' : 'Live Directory Profile')}
                      </p>
                      <h2 className="mt-0.5 font-display text-2xl font-bold text-[var(--brand-navy)]">
                        {hi ? 'प्रोफ़ाइल और ब्लू टिक' : 'Profile & Blue Tick'}
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!worker.isDemo && isOwnProfile && (
                        <Button asChild className="min-h-10">
                          <Link to="/edit-profile">
                            <Pencil className="size-4" aria-hidden="true" />
                            {hi ? 'प्रोफ़ाइल बदलें' : 'Edit profile'}
                          </Link>
                        </Button>
                      )}
                      <Button type="button" variant="outline" className="min-h-10" onClick={shareProfile}>
                        <Share2 className="size-4" aria-hidden="true" />
                        {hi ? 'शेयर करें' : 'Share'}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--brand-cyan-soft)] px-4 py-2 text-sm font-semibold text-[var(--brand-navy)]">
                      <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full ${worker.blueTick ? 'bg-[var(--brand-cyan)] text-white' : 'bg-white text-[var(--muted-foreground)]'}`}>
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                      {hi ? 'ब्लू टिक' : 'Blue tick'}:{' '}
                      <span className="text-[var(--brand-cyan-dark)]">{blueTickStatusLabel}</span>
                    </span>
                    {!worker.isDemo && isOwnProfile && !worker.blueTick && (
                      <Button type="button" variant="outline" className="min-h-10" onClick={() => setShowBlueTickForm(open => !open)}>
                        {blueTickReq?.status === 'pending'
                          ? (hi ? 'रेफरेंस अपडेट करें' : 'Update reference')
                          : (hi ? '₹399 Blue Tick आवेदन' : 'Apply for ₹399 Blue Tick')}
                      </Button>
                    )}
                  </div>

                  {blueTickReq?.status === 'rejected' && blueTickReq.adminNote && isOwnProfile && (
                    <p className="mt-3 text-xs font-medium text-destructive">{hi ? `टिप्पणी: ${blueTickReq.adminNote}` : `Note: ${blueTickReq.adminNote}`}</p>
                  )}

                  {showBlueTickForm && isOwnProfile && !worker.blueTick && (
                    <form className="mt-4 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4" onSubmit={event => void submitBlueTickRequest(event)}>
                      <Label htmlFor="blue-tick-ref">{hi ? '₹399 UPI / UTR भुगतान रेफरेंस नंबर' : '₹399 UPI / UTR payment reference number'}</Label>
                      <Input
                        id="blue-tick-ref"
                        required
                        minLength={6}
                        maxLength={80}
                        value={paymentRef}
                        onChange={event => setPaymentRef(event.target.value)}
                        placeholder={hi ? 'उदा. 412345678901' : 'e.g. 412345678901'}
                        className="min-h-11 rounded-full bg-white px-4"
                      />
                      <p className="text-xs text-muted-foreground">
                        {hi
                          ? 'एडमिन सत्यापन के बाद ही ब्लू टिक सक्रिय होगा।'
                          : 'Blue Tick activates only after admin verification.'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" disabled={requestBusy} className="min-h-10">
                          {requestBusy ? (hi ? 'जमा हो रहा है…' : 'Submitting…') : (hi ? 'आवेदन जमा करें' : 'Submit request')}
                        </Button>
                        <Button type="button" variant="outline" className="min-h-10" onClick={() => setShowBlueTickForm(false)}>
                          {hi ? 'रद्द करें' : 'Cancel'}
                        </Button>
                      </div>
                    </form>
                  )}
                </section>

                {/* Star Ratings Card */}
                <section aria-label={hi ? 'रेटिंग' : 'Rating'} className="rounded-[1.25rem] border border-[var(--border)] bg-card p-6 shadow-raised">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[var(--brand-navy)]">{hi ? 'रेटिंग' : 'Rating'}</h2>
                    <span className="inline-flex items-center rounded-full bg-[var(--brand-cyan-soft)] px-3.5 py-1 text-sm font-bold text-[var(--brand-navy)]">
                      {ratingCount > 0 && ratingAvg !== null
                        ? `${ratingAvg.toFixed(1)} ★ (${ratingCount})`
                        : (hi ? 'अभी रेटिंग नहीं' : 'No ratings yet')}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1" role="group" aria-label={hi ? 'रेटिंग दें' : 'Rate this worker'}>
                    {[1, 2, 3, 4, 5].map(value => (
                      <button
                        type="button"
                        key={value}
                        disabled={ratingBusy}
                        onClick={() => void handleRate(value)}
                        aria-label={ratingLabel(value)}
                        aria-pressed={rating === value}
                        className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--brand-cyan-soft)] hover:text-[var(--brand-cyan-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                      >
                        <Star className={`size-6 ${rating >= value ? 'fill-[var(--brand-cyan)] text-[var(--brand-cyan)]' : ''}`} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {worker.isDemo
                      ? (hi ? 'यह नमूना प्रोफ़ाइल है; असली रेटिंग पंजीकृत कारीगरों के लिए सेव होती हैं।' : 'Demo profile; real ratings save for registered workers.')
                      : currentUser && !isOwnProfile
                        ? (hi ? 'आपकी रेटिंग Cloud Firestore में सुरक्षित रूप से सेव होती है। आपका नाम सार्वजनिक नहीं दिखता।' : 'Your rating saves to Cloud Firestore anonymously.')
                        : isOwnProfile
                          ? (hi ? 'दूसरे उपयोगकर्ता यहाँ आपको 1–5 स्टार रेटिंग दे सकते हैं।' : 'Other signed-in users can rate you 1–5 stars here.')
                          : (hi ? 'रेटिंग देने के लिए कृपया पहले लॉगिन करें।' : 'Please sign in to submit a rating.')}
                  </p>
                  {!worker.isDemo && !currentUser && (
                    <Button asChild variant="outline" className="mt-4 min-h-10">
                      <Link to="/sign-in?mode=login">{hi ? 'रेटिंग के लिए लॉगिन करें' : 'Sign in to rate'}</Link>
                    </Button>
                  )}
                </section>

                {/* Privacy / Contact Card */}
                {worker.isDemo ? (
                  <div className="rounded-[1.25rem] border border-[var(--border)] bg-card p-6 shadow-raised">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--brand-cyan-soft)] text-[var(--brand-cyan-dark)]" aria-hidden="true">
                        <LockKeyhole className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-xl font-bold text-[var(--brand-navy)]">{hi ? 'निजी जानकारी' : 'Private details'}</h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hi ? 'नंबर के केवल आख़िरी चार अंक दिखेंगे। यह नमूना नंबर है।' : 'Only the last four digits are shown. This is a sample number.'}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <span className="rounded-full bg-[var(--background)] px-4 py-2 font-mono text-sm tracking-wider text-[var(--brand-navy)]" aria-label={hi ? `नंबर, आख़िरी चार अंक ${demoPhone.slice(-4)}` : `Number ending in ${demoPhone.slice(-4)}`}>{maskedPhone}</span>
                          <Button asChild className="min-h-10">
                            <a href={`tel:${demoPhone}`} aria-label={hi ? `दिए गए नंबर पर कॉल करें, समाप्त ${demoPhone.slice(-4)}` : `Call the listed number ending in ${demoPhone.slice(-4)}`}>
                              <Phone className="size-4" aria-hidden="true" />{hi ? 'अभी कॉल करें' : 'Call now'}
                            </a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[1.25rem] border border-[var(--border)] bg-card p-6 shadow-raised">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--brand-cyan-soft)] text-[var(--brand-cyan-dark)]" aria-hidden="true">
                        <LockKeyhole className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-xl font-bold text-[var(--brand-navy)]">{hi ? 'निजी संपर्क जानकारी सुरक्षित है' : 'Private contact details protected'}</h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hi ? 'सुरक्षा नियमों के कारण कारीगर का फ़ोन नंबर और ईमेल सार्वजनिक रूप से नहीं दिखाया जाता।' : 'For privacy, the worker’s phone number and email are kept private and not exposed publicly.'}</p>
                      </div>
                    </div>
                  </div>
                )}

                {notice && (
                  <p role="status" className="rounded-2xl border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan-soft)] px-5 py-3.5 text-sm font-medium leading-relaxed text-[var(--brand-navy)]">
                    {notice}
                  </p>
                )}
              </div>
            </section>

            {/* Work Gallery Section */}
            <section className="mt-12 rounded-[1.25rem] border border-[var(--border)] bg-card p-6 shadow-raised sm:mt-14 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="gallery-heading" className="font-display text-3xl font-bold text-[var(--brand-navy)]">{hi ? 'काम की Gallery' : 'Work gallery'}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{hi ? `${displayedGallery.length} / 4 तस्वीरें` : `${displayedGallery.length} / 4 photos`}</p>
                </div>
                {canManagePhotos && (
                  <div>
                    <input ref={fileInput} type="file" accept="image/*" multiple onChange={event => void handleGalleryUpload(event)} className="sr-only" aria-label={hi ? 'गैलरी में तस्वीरें चुनें' : 'Choose gallery photos'} />
                    <Button type="button" variant="outline" className="min-h-11" disabled={uploadingGallery || displayedGallery.length >= 4} onClick={() => fileInput.current?.click()}>
                      <Camera className="size-4" aria-hidden="true" />
                      {uploadingGallery ? (hi ? 'अपलोड हो रहा है…' : 'Uploading…') : (hi ? 'तस्वीरें जोड़ें' : 'Add photos')}
                    </Button>
                  </div>
                )}
              </div>
              {displayedGallery.length > 0 ? (
                <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {displayedGallery.map((src, index) => (
                    <div key={src} className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background)] shadow-sm">
                      <img src={src} alt={hi ? `काम की तस्वीर ${index + 1}` : `Work gallery photo ${index + 1}`} width="600" height="600" className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      {canManagePhotos && (
                        <button
                          type="button"
                          disabled={deletingUrl === src}
                          onClick={() => void handleDeleteGalleryPhoto(src)}
                          aria-label={hi ? `तस्वीर ${index + 1} हटाएँ` : `Delete photo ${index + 1}`}
                          className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white/95 text-destructive shadow-md transition-colors hover:bg-destructive hover:text-white disabled:opacity-60"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-6 grid min-h-44 place-items-center rounded-2xl border border-dashed border-[var(--brand-cyan)]/50 bg-[var(--brand-cyan-soft)] p-6 text-center">
                  <div>
                    <Camera className="mx-auto size-8 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                    <p className="mt-3 font-semibold text-[var(--brand-navy)]">{hi ? 'अभी कोई तस्वीर नहीं' : 'No photos yet'}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {canManagePhotos
                        ? (hi ? 'अधिकतम 4 तस्वीरें अपलोड करें (स्वचालित रूप से compress होकर Firebase Storage में सेव होंगी)।' : 'Upload up to 4 photos (automatically compressed and saved to Firebase Storage).')
                        : (hi ? 'कारीगर ने अभी काम की तस्वीरें नहीं जोड़ी हैं।' : 'This worker has not uploaded work photos yet.')}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="mx-auto w-full min-w-0 max-w-content px-gutter pb-10" aria-label={hi ? 'प्रोफ़ाइल जानकारी और सुरक्षा' : 'Profile info and privacy'}>
        <p className="flex min-w-0 items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-card p-4 text-sm leading-relaxed text-muted-foreground shadow-xs">
          <LockKeyhole className="mt-0.5 size-4 shrink-0 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
          {worker && !worker.isDemo
            ? (hi ? 'यह प्रोफ़ाइल सुरक्षित रूप से Cloud Firestore से लोड हुई है। निजी फ़ोन नंबर और ईमेल सुरक्षा नियमों से सुरक्षित हैं।' : 'This profile is loaded securely from Cloud Firestore. Private phone number and email remain protected by security rules.')
            : worker?.isDemo
              ? (hi ? 'यह नमूना प्रोफ़ाइल है। असली कारीगर प्रोफ़ाइल पंजीकरण के बाद Cloud Firestore से लोड होती हैं।' : 'This is a sample profile. Real worker profiles load from Cloud Firestore after registration.')
              : (hi ? 'असली कारीगर प्रोफ़ाइल Cloud Firestore से लोड होती हैं। लॉगिन करने के बाद आप अपनी जानकारी /edit-profile से जोड़ या बदल सकते हैं।' : 'Real worker profiles load from Cloud Firestore. After signing in, you can add or update your details at /edit-profile.')}
        </p>
      </footer>
    </div>
  )
}
