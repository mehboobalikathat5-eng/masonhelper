import { useEffect } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ShieldCheck, Trash2 } from 'lucide-react'
import { useSiteLanguage } from '@/App'
import { Brand } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { isAndroidApp } from '@/lib/androidApp'

interface PrivacyPolicyProps {
  focusDeletion?: boolean
}

export default function PrivacyPolicy({ focusDeletion = false }: PrivacyPolicyProps) {
  const { language, setLanguage } = useSiteLanguage()
  const hi = language === 'hi'
  // Gold Tick payment is not offered inside the Play Store app, so its payment details are hidden there.
  const androidApp = isAndroidApp()

  useEffect(() => {
    if (focusDeletion) {
      const el = document.getElementById('account-deletion')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0 })
  }, [focusDeletion])

  return (
    <div className="min-h-dvh bg-[var(--background)] text-[var(--foreground)]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[var(--brand-navy)] text-white shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label={hi ? 'मेसन एंड हेल्पर होम' : 'Mason & Helper home'} className="shrink-0">
            <Brand light />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
              <span className="sr-only">{hi ? 'भाषा चुनें' : 'Choose language'}</span>
              <select
                aria-label={hi ? 'भाषा चुनें' : 'Choose language'}
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'hi' | 'en')}
                className="min-h-10 rounded-full border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white outline-none transition hover:border-[var(--brand-cyan)] focus-visible:ring-2 focus-visible:ring-[var(--brand-cyan)]"
              >
                <option value="hi" className="text-[var(--brand-navy)]">हिंदी</option>
                <option value="en" className="text-[var(--brand-navy)]">English</option>
              </select>
            </label>
            <Button
              asChild
              variant="outline"
              className="min-h-10 rounded-full border-white/25 bg-white/10 px-4 text-white hover:bg-[var(--brand-cyan)] hover:text-white"
            >
              <Link to="/">
                <ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
                {hi ? 'होम' : 'Home'}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <article className="overflow-hidden rounded-3xl border border-[var(--brand-navy)]/10 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-[var(--brand-navy)] via-[var(--brand-navy)] to-[#0c4063] px-6 py-8 text-white sm:px-10 sm:py-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan)]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#9ce8f7]">
              <ShieldCheck className="size-4" aria-hidden="true" />
              <span>{hi ? 'गोपनीयता एवं डेटा सुरक्षा' : 'Privacy & Data Safety'}</span>
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-4xl">
              {hi ? 'प्राइवेसी पॉलिसी (Privacy Policy)' : 'Privacy Policy (प्राइवेसी पॉलिसी)'}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
              {hi
                ? 'Mason & Helper वेबसाइट (https://www.masonhelpernearby.site) और Android ऐप (site.masonhelpernearby.www.twa) के लिए।'
                : 'For the Mason & Helper website (https://www.masonhelpernearby.site) and Android app (site.masonhelpernearby.www.twa).'}
            </p>
            <p className="mt-3 text-xs font-medium text-[#9ce8f7]">
              {hi ? 'प्रभावी तिथि / Effective Date: 30 December 2026' : 'Effective Date / प्रभावी तिथि: 30 December 2026'}
            </p>
          </div>

          <div className="space-y-8 px-6 py-8 text-sm leading-relaxed text-[#253b4d] sm:px-10 sm:py-10 sm:text-[15px]">
            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                1. परिचय (Introduction)
              </h2>
              <p>
                {hi
                  ? 'Mason & Helper ("हम") आपकी गोपनीयता का सम्मान करता है। यह प्राइवेसी पॉलिसी बताती है कि जब आप हमारी वेबसाइट https://www.masonhelpernearby.site या हमारे Android ऐप (package: site.masonhelpernearby.www.twa) का उपयोग करते हैं, तो हम कौन-सी जानकारी एकत्र करते हैं, उसका उपयोग कैसे करते हैं, और उसे कैसे सुरक्षित रखते हैं।'
                  : 'Mason & Helper ("we", "our", "us") respects your privacy. This Privacy Policy explains what information we collect, how we use it, and how we protect it when you use our website (https://www.masonhelpernearby.site) or our Android app (package: site.masonhelpernearby.www.twa).'}
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                2. हम कौन-सी जानकारी एकत्र करते हैं (Information We Collect)
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-[var(--brand-navy)]">
                    {hi ? 'कामगार प्रोफ़ाइल विवरण (Worker Profile Details):' : 'Worker Profile Details:'}
                  </strong>{' '}
                  {hi
                    ? 'नाम, काम का प्रकार (ट्रेड जैसे राजमिस्त्री, टाइल मिस्त्री, बेलदार, ठेकेदार आदि), राज्य, जिला, पंचायत समिति, ग्राम पंचायत, अनुभव, प्रोफ़ाइल फोटो और काम की गैलरी फोटो।'
                    : 'Name, trade/occupation (such as Mason, Tile Mason, Helper, Contractor), state, district, panchayat samiti, gram panchayat, profile photo, and optional work gallery photos.'}
                </li>
                <li>
                  <strong className="text-[var(--brand-navy)]">
                    {hi ? 'निजी संपर्क जानकारी (Private Contact Details):' : 'Private Contact Details:'}
                  </strong>{' '}
                  {hi
                    ? 'लॉगिन और पंजीकरण के दौरान Firebase Authentication के माध्यम से दिया गया आपका ईमेल पता और संपर्क फ़ोन नंबर।'
                    : 'Your email address and contact phone number provided during registration or sign-in through Firebase Authentication.'}
                </li>
                <li>
                  <strong className="text-[var(--brand-navy)]">
                    {hi ? 'रेटिंग और समीक्षाएँ (Ratings & Reviews):' : 'Ratings & Reviews:'}
                  </strong>{' '}
                  {hi
                    ? 'उपयोगकर्ताओं द्वारा कारीगर प्रोफ़ाइल पर दी गई रेटिंग और टिप्पणियाँ।'
                    : 'Ratings and comments submitted by users on worker profiles.'}
                </li>
                {!androidApp && (
                  <li>
                    <strong className="text-[var(--brand-navy)]">
                      {hi ? 'वैकल्पिक Gold Tick भुगतान रेफ़रेंस (Optional Verification Payment Reference):' : 'Optional Verification Payment Reference:'}
                    </strong>{' '}
                    {hi
                      ? 'यदि आप वैकल्पिक ₹399 Gold Tick सत्यापन खरीदते हैं, तो सत्यापन के लिए केवल भुगतान रेफ़रेंस ID / ऑर्डर विवरण सहेजा जाता है।'
                      : 'If you purchase the optional ₹399 Gold Tick verification badge, only the payment reference ID and verification status are saved for review.'}
                  </li>
                )}
                <li>
                  <strong className="text-[var(--brand-navy)]">
                    {hi ? 'स्थानीय भाषा सेटिंग (Local Preferences):' : 'Local Preferences:'}
                  </strong>{' '}
                  {hi
                    ? 'ऐप को तेज़ और बेहतर बनाने के लिए आपके ब्राउज़र में भाषा चयन (localStorage) और बुनियादी PWA cache संग्रहीत किया जा सकता है।'
                    : 'Language preferences (localStorage) and basic static asset caching (PWA Service Worker) may be stored on your device to keep the app fast and responsive.'}
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                3. जानकारी का उपयोग (How We Use Information)
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  {hi
                    ? 'स्थानीय ग्राहकों को उनके राज्य, जिले, पंचायत समिति और ग्राम पंचायत के अनुसार कामगार खोजने में मदद करना।'
                    : 'To power the local worker directory so customers can discover workers by trade, state, district, panchayat samiti, and gram panchayat.'}
                </li>
                <li>
                  {hi
                    ? 'आपका खाता बनाना, लॉगिन सत्यापित करना और आपको अपनी प्रोफ़ाइल अपडेट करने की सुविधा देना।'
                    : 'To create and manage your account, authenticate sign-ins, and let you edit your profile.'}
                </li>
                {!androidApp && (
                  <li>
                    {hi
                      ? '₹399 Gold Tick सत्यापन अनुरोधों की समीक्षा करना और प्रोफ़ाइल पर सही बैज दिखाना।'
                      : 'To review optional ₹399 Gold Tick verification requests and display the appropriate verification badge.'}
                  </li>
                )}
                <li>
                  {hi
                    ? 'सुरक्षा बनाए रखना, धोखाधड़ी/स्पैम रोकना और सेवा की गुणवत्ता सुधारना।'
                    : 'To maintain platform security, prevent spam or misuse, and improve overall service quality.'}
                </li>
              </ul>
              <p className="font-medium text-[var(--brand-navy)]">
                {hi
                  ? 'हम आपका व्यक्तिगत डेटा किसी भी विज्ञापन एजेंसी या तीसरे पक्ष को बेचते नहीं हैं।'
                  : 'We do not sell your personal information to advertisers or third parties.'}
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                4. सार्वजनिक बनाम निजी जानकारी (Public vs. Private Information)
              </h2>
              <p>
                {hi
                  ? 'सार्वजनिक निर्देशिका (Public Directory) में केवल कार्य से संबंधित विवरण दिखते हैं—जैसे नाम, ट्रेड, क्षेत्र (राज्य/जिला/पंचायत समिति/ग्राम पंचायत), प्रोफ़ाइल/काम की फोटो, रेटिंग और सत्यापन बैज।'
                  : 'Only work-related listing details are shown in the public directory—such as name, trade, service area (state, district, panchayat samiti, gram panchayat), profile/work photos, ratings, and verification badge.'}
              </p>
              <p>
                {hi
                  ? 'आपका निजी फ़ोन नंबर और ईमेल पता Cloud Firestore Security Rules द्वारा सुरक्षित रखा जाता है और सार्वजनिक रूप से प्रदर्शित नहीं किया जाता।'
                  : 'Your private phone number and email address are protected by Cloud Firestore Security Rules and are not exposed publicly on the directory.'}
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                5. तृतीय-पक्ष सेवाएँ (Third-Party Services)
              </h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-[var(--brand-navy)]">Google Firebase:</strong>{' '}
                  {hi
                    ? 'उपयोगकर्ता प्रमाणीकरण (Firebase Authentication), डेटाबेस (Cloud Firestore), फ़ाइल/फोटो स्टोरेज (Firebase Storage), और वेबसाइट होस्टिंग (Firebase Hosting) के लिए उपयोग किया जाता है।'
                    : 'Used for user authentication (Firebase Authentication), database storage (Cloud Firestore), photo uploads (Firebase Storage), and web hosting (Firebase Hosting).'}
                </li>
                {!androidApp && (
                  <li>
                    <strong className="text-[var(--brand-navy)]">Razorpay:</strong>{' '}
                    {hi
                      ? 'वैकल्पिक ₹399 Gold Tick सत्यापन भुगतान को सुरक्षित रूप से संसाधित करने के लिए उपयोग किया जाता है। हम आपके कार्ड नंबर, CVV, UPI PIN या बैंक खाते का पासवर्ड संग्रहीत नहीं करते।'
                      : 'Used to securely process optional ₹399 Gold Tick verification payments. We do not collect or store your card numbers, CVV, UPI PIN, or banking passwords.'}
                  </li>
                )}
              </ul>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {hi
                  ? `इन सेवाओं का डेटा उपयोग उनकी संबंधित गोपनीयता नीतियों (Google Privacy Policy${androidApp ? '' : ' और Razorpay Privacy Policy'}) के अधीन होता है।`
                  : `Data processed by these providers is also governed by their respective privacy policies (Google Privacy Policy${androidApp ? '' : ' and Razorpay Privacy Policy'}).`}
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                6. डेटा सुरक्षा और संग्रहण अवधि (Data Security &amp; Retention)
              </h2>
              <p>
                {hi
                  ? 'सभी डेटा ट्रांज़िट के दौरान HTTPS/TLS एन्क्रिप्शन के साथ सुरक्षित रहता है। हम आपकी जानकारी केवल तब तक रखते हैं जब तक आपका खाता सक्रिय रहता है या सेवाएँ प्रदान करने व कानूनी दायित्वों को पूरा करने के लिए आवश्यक होती है।'
                  : 'All data transmitted between your device and our services is encrypted using HTTPS/TLS. We retain your information only for as long as your account remains active or as necessary to provide our services and comply with applicable legal obligations.'}
              </p>
            </section>

            <section
              id="account-deletion"
              className="scroll-mt-24 space-y-3 rounded-2xl border border-[var(--brand-cyan)]/35 bg-[var(--brand-cyan-soft)] p-5 sm:p-6"
            >
              <div className="flex items-center gap-2 text-[var(--brand-navy)]">
                <Trash2 className="size-5 shrink-0 text-[var(--brand-cyan-dark)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold sm:text-xl">
                  7. खाता और डेटा हटाना (Account &amp; Data Deletion)
                </h2>
              </div>
              <p>
                {hi
                  ? 'यदि आप अपना Mason & Helper खाता, सार्वजनिक कारीगर प्रोफ़ाइल, अपलोड की गई फोटो और निजी संपर्क जानकारी (ईमेल/फ़ोन नंबर) हटवाना चाहते हैं, तो आप किसी भी समय अनुरोध कर सकते हैं:'
                  : 'If you want to delete your Mason & Helper account, public worker profile, uploaded photos, and private contact details (email/phone number), you can request deletion at any time:'}
              </p>
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>
                  {hi
                    ? 'पहले अपने खाते से लॉगिन करके प्रोफ़ाइल संपादन पेज (/edit-profile) से अपनी जानकारी/फोटो हटा सकते हैं या बदल सकते हैं।'
                    : 'You may sign in and remove or update your profile details and photos from the Edit Profile page (/edit-profile).'}
                </li>
                <li>
                  {hi ? (
                    <>
                      स्थायी खाता और डेटा हटाने के लिए अपने पंजीकृत ईमेल पते या मोबाइल नंबर का उल्लेख करते हुए{' '}
                      <a
                        href="mailto:support@masonhelpernearby.site?subject=Account%20%26%20Data%20Deletion%20Request"
                        className="font-semibold text-[var(--brand-cyan-dark)] underline underline-offset-4 hover:text-[var(--brand-navy)]"
                      >
                        support@masonhelpernearby.site
                      </a>{' '}
                      पर ईमेल भेजें।
                    </>
                  ) : (
                    <>
                      For permanent account and data deletion, email{' '}
                      <a
                        href="mailto:support@masonhelpernearby.site?subject=Account%20%26%20Data%20Deletion%20Request"
                        className="font-semibold text-[var(--brand-cyan-dark)] underline underline-offset-4 hover:text-[var(--brand-navy)]"
                      >
                        support@masonhelpernearby.site
                      </a>{' '}
                      referencing your registered email address or mobile number.
                    </>
                  )}
                </li>
                <li>
                  {hi
                    ? 'सत्यापन के बाद आपका खाता, प्रोफ़ाइल लिस्टिंग, अपलोड की गई फोटो और निजी संपर्क विवरण स्थायी रूप से हटा दिए जाते हैं (केवल कानूनी/लेखा नियमों के तहत आवश्यक भुगतान रेफ़रेंस रिकॉर्ड को छोड़कर)।'
                    : 'Once verified, your account, profile listing, uploaded photos, and private contact details are permanently deleted (except any payment reference records required for legal or accounting compliance).'}
                </li>
              </ol>
              <p className="text-xs font-medium text-[var(--brand-navy)]/80">
                {hi
                  ? 'Direct Deletion URL: https://www.masonhelpernearby.site/delete-account'
                  : 'Direct Deletion URL: https://www.masonhelpernearby.site/delete-account'}
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                8. बच्चों की गोपनीयता (Children’s Privacy)
              </h2>
              <p>
                {hi
                  ? 'Mason & Helper 13 वर्ष से कम आयु के बच्चों के लिए नहीं है और यह सेवा मुख्य रूप से 18 वर्ष या उससे अधिक आयु के वयस्क कामगारों और ग्राहकों के लिए है। हम जानबूझकर बच्चों से व्यक्तिगत जानकारी एकत्र नहीं करते।'
                  : 'Mason & Helper is not directed to children under the age of 13 and is intended for adults aged 18 and above. We do not knowingly collect personal information from children.'}
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[var(--brand-navy)] sm:text-xl">
                9. नीति में बदलाव और संपर्क (Changes &amp; Contact)
              </h2>
              <p>
                {hi
                  ? 'हम समय-समय पर इस प्राइवेसी पॉलिसी को अपडेट कर सकते हैं। कोई भी बदलाव इस पेज पर नई प्रभावी तिथि के साथ प्रकाशित किया जाएगा।'
                  : 'We may update this Privacy Policy from time to time. Any updates will be published on this page with a revised effective date.'}
              </p>
              <p>
                <strong className="text-[var(--brand-navy)]">
                  {hi ? 'संपर्क ईमेल / Contact Email:' : 'Contact Email / संपर्क ईमेल:'}
                </strong>{' '}
                <a
                  href="mailto:support@masonhelpernearby.site"
                  className="font-semibold text-[var(--brand-cyan-dark)] underline underline-offset-4 hover:text-[var(--brand-navy)]"
                >
                  support@masonhelpernearby.site
                </a>
                <br />
                <strong className="text-[var(--brand-navy)]">
                  {hi ? 'वेबसाइट / Website:' : 'Website / वेबसाइट:'}
                </strong>{' '}
                <a
                  href="https://www.masonhelpernearby.site"
                  className="font-semibold text-[var(--brand-cyan-dark)] underline underline-offset-4 hover:text-[var(--brand-navy)]"
                >
                  https://www.masonhelpernearby.site
                </a>
                <br />
                <strong className="text-[var(--brand-navy)]">
                  {hi ? 'ऐप पैकेज / Android Package:' : 'Android Package / ऐप पैकेज:'}
                </strong>{' '}
                <code className="rounded bg-[var(--secondary)] px-1.5 py-0.5 text-xs font-semibold text-[var(--brand-navy)]">
                  site.masonhelpernearby.www.twa
                </code>
              </p>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--brand-navy)]/10 pt-6">
              <p className="text-xs text-muted-foreground">
                © 2026 Mason &amp; Helper · www.masonhelpernearby.site
              </p>
              <Button asChild className="min-h-10 rounded-full bg-[var(--brand-navy)] px-5 text-white hover:bg-[var(--brand-cyan-dark)]">
                <Link to="/">{hi ? 'निर्देशिका पर लौटें' : 'Back to Directory'}</Link>
              </Button>
            </div>
          </div>
        </article>
      </main>
    </div>
  )
}
