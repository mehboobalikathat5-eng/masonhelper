import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { ArrowLeft, BadgeCheck, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSiteLanguage } from '@/App'
import { auth, db, getFirebaseErrorMessage } from '@/lib/firebase'
import { formatDistrict } from '@/lib/locations'
import { getTradeLabel, type BlueTickRequest, type PublicWorkerProfile } from '@/lib/workers'

export default function Admin({ language }: { language: 'hi' | 'en' }) {
  const hi = language === 'hi'
  const { setLanguage } = useSiteLanguage()
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [checkingAdmin, setCheckingAdmin] = useState(false)
  const [tab, setTab] = useState<'requests' | 'workers'>('requests')
  const [requests, setRequests] = useState<BlueTickRequest[]>([])
  const [workers, setWorkers] = useState<PublicWorkerProfile[]>([])
  const [workerSearch, setWorkerSearch] = useState('')
  const [loadingData, setLoadingData] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState<'info' | 'success' | 'error'>('info')
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({})

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, current => {
      setUser(current)
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!user) {
      setIsAdmin(false)
      setCheckingAdmin(false)
      return
    }
    let active = true
    setCheckingAdmin(true)
    getDoc(doc(db, 'admins', user.uid))
      .then(snap => {
        if (!active) return
        setIsAdmin(snap.exists() && snap.data()?.active === true)
      })
      .catch(() => {
        if (!active) return
        setIsAdmin(false)
      })
      .finally(() => {
        if (active) setCheckingAdmin(false)
      })
    return () => { active = false }
  }, [user])

  async function loadAdminData() {
    setLoadingData(true)
    setNotice('')
    try {
      const [reqSnap, workerSnap] = await Promise.all([
        getDocs(query(collection(db, 'blueTickRequests'), limit(100))),
        getDocs(query(collection(db, 'workers'), limit(100))),
      ])
      const reqList = reqSnap.docs.map(item => item.data() as BlueTickRequest)
      reqList.sort((a, b) => {
        const order = { pending: 0, approved: 1, rejected: 2 }
        return (order[a.status] ?? 3) - (order[b.status] ?? 3)
      })
      setRequests(reqList)
      setWorkers(workerSnap.docs.map(item => item.data() as PublicWorkerProfile))
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData()
    }
  }, [isAdmin])

  async function reviewRequest(req: BlueTickRequest, status: 'approved' | 'rejected') {
    if (!user) return
    setBusyId(req.uid)
    setNotice('')
    try {
      const batch = writeBatch(db)
      const note = (rejectNotes[req.uid] ?? '').trim().slice(0, 300)
      batch.update(doc(db, 'blueTickRequests', req.uid), {
        status,
        adminNote: note,
        reviewedBy: user.uid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      if (status === 'approved') {
        batch.update(doc(db, 'workers', req.uid), {
          blueTick: true,
          updatedAt: serverTimestamp(),
        })
        batch.update(doc(db, 'users', req.uid), {
          blueTick: true,
          updatedAt: serverTimestamp(),
        })
      } else {
        batch.update(doc(db, 'workers', req.uid), {
          blueTick: false,
          updatedAt: serverTimestamp(),
        })
        batch.update(doc(db, 'users', req.uid), {
          blueTick: false,
          updatedAt: serverTimestamp(),
        })
      }
      await batch.commit()

      setRequests(prev => prev.map(item => item.uid === req.uid ? { ...item, status, adminNote: note } : item))
      setWorkers(prev => prev.map(item => item.uid === req.uid ? { ...item, blueTick: status === 'approved' } : item))
      setNoticeType('success')
      setNotice(
        status === 'approved'
          ? (hi ? `${req.workerName} का Blue Tick सक्रिय कर दिया गया।` : `Approved Blue Tick for ${req.workerName}.`)
          : (hi ? `${req.workerName} का आवेदन अस्वीकृत कर दिया गया।` : `Rejected Blue Tick request for ${req.workerName}.`),
      )
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setBusyId('')
    }
  }

  async function toggleWorkerBlueTick(worker: PublicWorkerProfile) {
    setBusyId(worker.uid)
    setNotice('')
    const nextValue = !worker.blueTick
    try {
      const batch = writeBatch(db)
      batch.update(doc(db, 'workers', worker.uid), {
        blueTick: nextValue,
        updatedAt: serverTimestamp(),
      })
      batch.update(doc(db, 'users', worker.uid), {
        blueTick: nextValue,
        updatedAt: serverTimestamp(),
      })
      await batch.commit()
      setWorkers(prev => prev.map(item => item.uid === worker.uid ? { ...item, blueTick: nextValue } : item))
      setNoticeType('success')
      setNotice(
        nextValue
          ? (hi ? `${worker.name} को Blue Tick दिया गया।` : `Blue Tick enabled for ${worker.name}.`)
          : (hi ? `${worker.name} का Blue Tick हटाया गया।` : `Blue Tick removed from ${worker.name}.`),
      )
    } catch (error) {
      setNoticeType('error')
      setNotice(getFirebaseErrorMessage(error, hi))
    } finally {
      setBusyId('')
    }
  }

  const filteredWorkers = workers.filter(worker => {
    const q = workerSearch.trim().toLocaleLowerCase()
    if (!q) return true
    return (
      worker.nameLower.includes(q) ||
      formatDistrict(worker.district).toLocaleLowerCase().includes(q) ||
      worker.trade.toLocaleLowerCase().includes(q)
    )
  })

  const noticeClass =
    noticeType === 'error'
      ? 'rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive'
      : noticeType === 'success'
        ? 'rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-foreground'
        : 'rounded-md border border-border bg-secondary px-4 py-3 text-sm'

  return (
    <main className="min-h-dvh bg-secondary px-gutter py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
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
              <Link to="/"><ArrowLeft aria-hidden="true" className="mr-2 size-4" />{hi ? 'होम' : 'Home'}</Link>
            </Button>
          </div>
        </header>

        <section className="mt-8 rounded-xl border border-border bg-card p-5 shadow-raised sm:p-8">
          <h1 className="font-display text-3xl font-semibold">{hi ? 'एडमिन पैनल (Blue Tick सत्यापन)' : 'Admin Panel (Blue Tick Verification)'}</h1>

          {!authReady || checkingAdmin ? (
            <p className="mt-6 text-sm text-muted-foreground">{hi ? 'जाँच की जा रही है…' : 'Checking access…'}</p>
          ) : !user ? (
            <div className="mt-6 grid gap-4">
              <p className="text-muted-foreground">{hi ? 'एडमिन पैनल खोलने के लिए पहले लॉगिन करें।' : 'Please sign in first to access the admin panel.'}</p>
              <Button asChild className="min-h-11 w-fit"><Link to="/sign-in?mode=login">{hi ? 'लॉगिन करें' : 'Sign in'}</Link></Button>
            </div>
          ) : !isAdmin ? (
            <div className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 p-5">
              <p className="flex items-center gap-2 font-semibold text-destructive">
                <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
                {hi ? 'अनुमति नहीं है (Admin Access Required)' : 'Access Denied (Admin Only)'}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {hi
                  ? `इस खाते को एडमिन अनुमति नहीं है। Firebase Console → Firestore Data → admins कलेक्शन में डॉक्यूमेंट ID "${user.uid}" के साथ { active: true } जोड़ें।`
                  : `This account is not marked as admin. In Firebase Console → Firestore Data, create document admins/${user.uid} with { active: true }.`}
              </p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant={tab === 'requests' ? 'default' : 'outline'} className="min-h-11" onClick={() => setTab('requests')}>
                    {hi ? `Blue Tick आवेदन (${requests.filter(r => r.status === 'pending').length})` : `Blue Tick Requests (${requests.filter(r => r.status === 'pending').length})`}
                  </Button>
                  <Button type="button" variant={tab === 'workers' ? 'default' : 'outline'} className="min-h-11" onClick={() => setTab('workers')}>
                    {hi ? `कारीगर (${workers.length})` : `Workers (${workers.length})`}
                  </Button>
                </div>
                <Button type="button" variant="outline" className="min-h-11" disabled={loadingData} onClick={() => void loadAdminData()}>
                  {loadingData ? (hi ? 'लोड हो रहा है…' : 'Loading…') : (hi ? 'रीफ्रेश करें' : 'Refresh')}
                </Button>
              </div>

              {notice && <p role="status" className={noticeClass}>{notice}</p>}

              {tab === 'requests' ? (
                requests.length === 0 ? (
                  <p className="rounded-md bg-secondary p-4 text-sm text-muted-foreground">{hi ? 'अभी कोई Blue Tick आवेदन नहीं आया है।' : 'No Blue Tick requests yet.'}</p>
                ) : (
                  <div className="grid gap-4">
                    {requests.map(req => (
                      <article key={req.uid} className="rounded-lg border border-border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <Link to={`/profile/${req.uid}`} className="font-semibold underline-offset-4 hover:underline">{req.workerName}</Link>
                            <p className="text-sm text-muted-foreground">{getTradeLabel(req.trade, hi)} · {formatDistrict(req.district)}</p>
                            <p className="mt-1 text-sm"><span className="font-medium">₹{req.amountInr}</span> · {hi ? 'रेफरेंस:' : 'Ref:'} <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">{req.paymentRef}</code></p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${req.status === 'approved' ? 'bg-primary/15 text-foreground' : req.status === 'rejected' ? 'bg-destructive/15 text-destructive' : 'bg-secondary text-foreground'}`}>
                            {req.status === 'approved' ? (hi ? 'स्वीकृत' : 'Approved') : req.status === 'rejected' ? (hi ? 'अस्वीकृत' : 'Rejected') : (hi ? 'समीक्षा में' : 'Pending')}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Input
                            placeholder={hi ? 'वैकल्पिक टिप्पणी (जैसे UTR मैच नहीं हुआ)' : 'Optional note (e.g. UTR mismatch)'}
                            value={rejectNotes[req.uid] ?? req.adminNote ?? ''}
                            onChange={event => setRejectNotes(prev => ({ ...prev, [req.uid]: event.target.value }))}
                            className="min-h-11 flex-1"
                            maxLength={300}
                          />
                          <div className="flex gap-2">
                            <Button type="button" className="min-h-11" disabled={busyId === req.uid} onClick={() => void reviewRequest(req, 'approved')}>
                              <CheckCircle2 className="mr-1.5 size-4" aria-hidden="true" />
                              {hi ? 'स्वीकृत करें' : 'Approve'}
                            </Button>
                            <Button type="button" variant="outline" className="min-h-11" disabled={busyId === req.uid} onClick={() => void reviewRequest(req, 'rejected')}>
                              <XCircle className="mr-1.5 size-4" aria-hidden="true" />
                              {hi ? 'अस्वीकृत करें' : 'Reject'}
                            </Button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )
              ) : (
                <div className="grid gap-4">
                  <Input
                    type="search"
                    placeholder={hi ? 'नाम, काम या ज़िले से खोजें…' : 'Search by name, trade or district…'}
                    value={workerSearch}
                    onChange={event => setWorkerSearch(event.target.value)}
                    className="min-h-11"
                  />
                  {filteredWorkers.length === 0 ? (
                    <p className="rounded-md bg-secondary p-4 text-sm text-muted-foreground">{hi ? 'कोई कारीगर नहीं मिला।' : 'No workers found.'}</p>
                  ) : (
                    <div className="grid gap-3">
                      {filteredWorkers.map(worker => (
                        <div key={worker.uid} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
                          <div className="min-w-0">
                            <Link to={`/profile/${worker.uid}`} className="flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline">
                              <span>{worker.name}</span>
                              {worker.blueTick && <BadgeCheck className="size-4 text-[var(--blue-tick)]" aria-label={hi ? 'सत्यापित ब्लू टिक' : 'Verified Blue Tick'} />}
                            </Link>
                            <p className="text-sm text-muted-foreground">{getTradeLabel(worker.trade, hi)} · {worker.gramPanchayat}, {formatDistrict(worker.district)}</p>
                          </div>
                          <Button type="button" variant={worker.blueTick ? 'outline' : 'default'} className="min-h-11" disabled={busyId === worker.uid} onClick={() => void toggleWorkerBlueTick(worker)}>
                            {worker.blueTick ? (hi ? 'Blue Tick हटाएँ' : 'Remove Blue Tick') : (hi ? 'Blue Tick दें' : 'Grant Blue Tick')}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
