import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle, Building2, CheckCircle2, Copy, Download, ExternalLink,
  ShieldCheck, Smartphone, Calendar, FileCheck2, HardDrive, Lock, ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FleetWalaWordmark, SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/components/brand-logo';
import { PUBLIC_POLICY_LINKS } from '@/lib/policy-content';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import { usePilotManifest } from '@/pages/home';

interface PilotManifest {
  appName: string;
  packageId: string;
  channel: string;
  versionName: string;
  versionCode: number;
  fileName: string;
  downloadUrl: string;
  apkPublished: boolean;
  qrPublished?: boolean;
  sizeBytes: number;
  sizeLabel: string;
  buildDate: string;
  minAndroid: string;
  sha256: string;
  publisher: string;
  changelog: string[];
}

const DEFAULT_MANIFEST: PilotManifest = {
  appName: 'FleetWala',
  packageId: 'com.fleetwala.seeker',
  channel: 'pilot',
  versionName: '1.0.4',
  versionCode: 5,
  fileName: 'FleetWala-1.0.4-pilot.apk',
  downloadUrl: '/downloads/FleetWala-1.0.4-pilot.apk',
  apkPublished: false,
  sizeBytes: 0,
  sizeLabel: 'Pending upload',
  buildDate: '2026-12-30',
  minAndroid: 'Android 7.0+ (API 24+)',
  sha256: 'Loading checksum…',
  publisher: 'FleetWala (Founder: Ankul Pal, India)',
  changelog: [
    'Bilingual EN/HI Privacy, Terms, Refund, Delete Account, Support & Community Guidelines in-app.',
    'Interview & job-report RPC compatibility fixes.',
    'Verified free-launch access (PAYMENTS_ENABLED=false) and private resume upload (up to 5 MB).',
  ],
};

export function DownloadPage() {
  const { lang, setLang } = useI18n();
  const { toast } = useToast();
  const manifest = usePilotManifest();
  const [fromWebLogin, setFromWebLogin] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search);
      setFromWebLogin(q.get('from') === 'web-login' || q.get('role') === 'worker');
    }
  }, []);

  const copyChecksum = async () => {
    if (!manifest.sha256 || manifest.sha256 === 'PENDING_BUILD') return;
    try {
      await navigator.clipboard.writeText(manifest.sha256);
      toast({
        title: lang === 'hi' ? 'SHA-256 कॉपी हो गया' : 'SHA-256 copied',
        description: lang === 'hi' ? 'डाउनलोड की गई APK फ़ाइल का मिलान करने के लिए उपयोग करें।' : 'Use this checksum to verify the downloaded APK.',
      });
    } catch {
      toast({ title: lang === 'hi' ? 'कॉपी नहीं हो सका' : 'Copy failed', variant: 'destructive' });
    }
  };

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/download` : 'https://fleetwala.app/download';
  const qrImgAvailable = Boolean(manifest.qrPublished);

  return (
    <div className="min-h-[100dvh] bg-[#f2f5f9] text-[#14223d] flex flex-col justify-between">
      <header className="sticky top-0 z-30 border-b border-[#dce3ed] bg-white/95 backdrop-blur px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <FleetWalaWordmark href="/" size={32} />
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex h-8 sm:h-9 items-center rounded-lg border border-[#dce3ed] bg-white px-2.5 text-xs font-semibold text-[#14233F] hover:bg-[#f2f5f9] whitespace-nowrap"
            >
              {lang === 'en' ? 'हिन्दी' : 'EN'}
            </button>
            <Link
              href="/login"
              className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-lg border border-[#dce3ed] bg-white px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold text-[#14223d] hover:bg-[#f2f5f9] whitespace-nowrap shrink-0"
              data-testid="link-download-employer-login"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'hi' ? 'Employer लॉगिन' : 'Employer Login'}</span>
              <span className="sm:hidden">{lang === 'hi' ? 'लॉगिन' : 'Login'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 md:py-12 space-y-8">
        {fromWebLogin && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-[#14223d]" role="status">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-bold">
                {lang === 'hi'
                  ? 'जॉब सीकर वेब लॉगिन बंद है — कृपया Android ऐप का उपयोग करें'
                  : 'Job seekers use the FleetWala Android App'}
              </p>
              <p className="mt-0.5 text-xs text-[#546686]">
                {lang === 'hi'
                  ? 'ब्राउज़र में नौकरी खोजना या उम्मीदवार पंजीकरण उपलब्ध नहीं है। नीचे से आधिकारिक FleetWala Android पायलट ऐप डाउनलोड करें। नियोक्ता वेब डैशबोर्ड पर लॉगिन कर सकते हैं।'
                  : 'Candidate registration and browsing are handled exclusively in the FleetWala Android app. Employers can sign in using the Employer Login button.'}
              </p>
            </div>
          </div>
        )}

        {/* Hero Download Card */}
        <section className="rounded-3xl border border-[#dce3ed] bg-white p-6 md:p-10 shadow-sm grid gap-8 md:grid-cols-[1.35fr_0.65fr] items-center">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ffce32] px-3 py-1 text-xs font-extrabold text-[#14223d]">
                <Smartphone className="h-3.5 w-3.5" />
                {lang === 'hi' ? 'Android पायलट ऐप' : 'Android Pilot Build'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {lang === 'hi' ? '100% मुफ़्त लॉन्च · कोई शुल्क नहीं' : '100% Free · Zero Fees'}
              </span>
            </div>

            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight text-[#14223d]">
              {lang === 'hi'
                ? 'FleetWala — भारत की डिलीवरी, वेयरहाउस और ड्राइवर जॉब्स के लिए Android ऐप'
                : 'FleetWala Android App for Delivery, Warehouse & Driver Jobs'}
            </h1>

            <p className="text-sm md:text-base text-[#546686] leading-relaxed">
              {lang === 'hi'
                ? 'अपने शहर और इलाके में सत्यापित डिलीवरी, वेयरहाउस, ड्राइवर और हब नौकरियां खोजें, निजी रिज़्यूमे (5 MB तक) अपलोड करें, आवेदन ट्रैक करें और सीधे भर्तीकर्ता से चैट करें।'
                : 'Discover verified delivery, warehouse, driver, and hub roles near your city, upload an optional private resume (PDF/DOC/DOCX up to 5 MB), track applications, accept interviews, and chat directly with recruiters.'}
            </p>

            {/* Primary Download Button */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {manifest.apkPublished ? (
                <a
                  href={manifest.downloadUrl}
                  download={manifest.fileName}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#ffce32] px-6 text-sm font-extrabold text-[#14223d] shadow-sm hover:bg-[#f2c228] transition-colors"
                  data-testid="button-download-apk"
                >
                  <Download className="h-5 w-5" />
                  <span>
                    {lang === 'hi'
                      ? `APK डाउनलोड करें (v${manifest.versionName})`
                      : `Download APK (v${manifest.versionName})`}
                  </span>
                </a>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-[#14223d] max-w-md" data-testid="notice-apk-pending">
                  <p className="font-bold">
                    {lang === 'hi'
                      ? `पायलट APK (v${manifest.versionName}) अपलोड प्रतीक्षारत है`
                      : `Signed Pilot APK (v${manifest.versionName}) awaiting binary host link`}
                  </p>
                  <p className="mt-1 text-[#546686]">
                    {lang === 'hi'
                      ? 'यह पेज तैयार है; सत्यापित HTTPS बाइनरी लिंक जुड़ते ही डाउनलोड बटन यहाँ सक्रिय होगा।'
                      : 'The download link activates here once the verified signed APK is hosted on an owned HTTPS release URL.'}
                  </p>
                </div>
              )}

              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#dce3ed] bg-white px-5 text-sm font-bold text-[#14223d] hover:bg-[#f2f5f9]"
                data-testid="link-download-employer-signup"
              >
                <Building2 className="h-4 w-4" />
                <span>{lang === 'hi' ? 'कंपनी पंजीकरण (Employers)' : 'Hire Workers (Employers)'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right Panel: Metadata & QR */}
          <div className="rounded-2xl border border-[#dce3ed] bg-[#f2f5f9] p-5 space-y-4">
            <div className="flex flex-col items-center justify-center rounded-xl bg-white border border-[#dce3ed] p-4 text-center">
              {qrImgAvailable ? (
                <img
                  src="/downloads/download-qr.svg"
                  alt="QR code for FleetWala Android download page"
                  className="h-32 w-32"
                />
              ) : (
                <div className="flex h-28 w-28 flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#dce3ed] text-[11px] text-[#546686] p-2">
                  <Smartphone className="h-6 w-6 mb-1 text-[#14223d]" />
                  <span>{lang === 'hi' ? 'QR स्कैन' : 'QR Ready'}</span>
                </div>
              )}
              <p className="mt-2 text-[11px] text-[#546686] break-all">{shareUrl}</p>
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#546686]"><FileCheck2 className="h-3.5 w-3.5" /> {lang === 'hi' ? 'संस्करण' : 'Version'}</dt>
                <dd className="font-bold">{manifest.versionName} (build {manifest.versionCode})</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#546686]"><HardDrive className="h-3.5 w-3.5" /> {lang === 'hi' ? 'फ़ाइल साइज़' : 'File size'}</dt>
                <dd className="font-bold">{manifest.sizeLabel}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#546686]"><Calendar className="h-3.5 w-3.5" /> {lang === 'hi' ? 'बिल्ड तिथि' : 'Build date'}</dt>
                <dd className="font-bold">{manifest.buildDate}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#546686]"><Smartphone className="h-3.5 w-3.5" /> {lang === 'hi' ? 'आवश्यकता' : 'Requires'}</dt>
                <dd className="font-bold">{manifest.minAndroid}</dd>
              </div>
              <div className="pt-2 border-t border-[#dce3ed]">
                <dt className="text-[#546686] mb-1">{lang === 'hi' ? 'प्रकाशक' : 'Publisher'}</dt>
                <dd className="font-semibold text-[#14223d]">{manifest.publisher}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* SHA-256 Checksum */}
        <section className="rounded-2xl border border-[#dce3ed] bg-white p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#14223d]" />
              {lang === 'hi' ? 'सुरक्षा सत्यापन — SHA-256 चेकसम' : 'File Integrity — SHA-256 Checksum'}
            </h2>
            {manifest.sha256 && manifest.sha256.length === 64 && (
              <Button variant="outline" size="sm" onClick={copyChecksum} className="h-8 text-xs gap-1.5">
                <Copy className="h-3.5 w-3.5" />
                {lang === 'hi' ? 'कॉपी करें' : 'Copy SHA-256'}
              </Button>
            )}
          </div>
          <code className="block w-full overflow-x-auto rounded-lg bg-[#f2f5f9] px-3 py-2 font-mono text-[11px] text-[#14223d] break-all">
            {manifest.sha256}
          </code>
          <p className="text-[11px] text-[#546686]">
            {lang === 'hi'
              ? 'पैकेज आईडी: com.fleetwala.seeker · केवल इसी आधिकारिक HTTPS पेज से इंस्टॉल करें।'
              : 'Package ID: com.fleetwala.seeker · Download only from this official HTTPS page or a FleetWala-owned release link.'}
          </p>
        </section>

        {/* Changelog + Safe Installation Help */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#dce3ed] bg-white p-6 space-y-3">
            <h2 className="text-lg font-extrabold">
              {lang === 'hi' ? `नया क्या है (v${manifest.versionName})` : `What’s New (v${manifest.versionName})`}
            </h2>
            <ul className="space-y-2 text-sm text-[#546686]">
              {manifest.changelog.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#dce3ed] bg-white p-6 space-y-3">
            <h2 className="text-lg font-extrabold">
              {lang === 'hi' ? 'सुरक्षित इंस्टॉलेशन गाइड' : 'Safe Installation Guide'}
            </h2>
            <ol className="list-decimal pl-5 space-y-2 text-sm text-[#546686]">
              <li>
                {lang === 'hi'
                  ? 'ऊपर दिए गए बटन से केवल fleetwala.app से आधिकारिक APK डाउनलोड करें।'
                  : 'Download the APK directly from this HTTPS page on fleetwala.app.'}
              </li>
              <li>
                {lang === 'hi'
                  ? 'डाउनलोड पूरा होने पर फ़ाइल खोलें। यदि Android पूछे, तो केवल अपने ब्राउज़र के लिए “इस स्रोत से इंस्टॉल करने की अनुमति दें” चुनें।'
                  : 'Open the downloaded APK. If Android prompts you, allow installs only for your current browser or file manager.'}
              </li>
              <li>
                {lang === 'hi'
                  ? 'यदि आपका फ़ोन सुरक्षा चेतावनी या जांच दिखाए, तो उसे पूरा होने दें। कभी भी Google Play Protect बंद न करें।'
                  : 'Allow Android security checks to run normally. Never disable Google Play Protect.'}
              </li>
              <li>
                {lang === 'hi'
                  ? 'समस्या होने पर सहायता केंद्र (Help & Support) पर टिकट दर्ज करें।'
                  : 'If installation fails or you need help, contact us via Help & Support.'}
              </li>
            </ol>
          </section>
        </div>

        {/* Employer & Admin Access Bar */}
        <section className="rounded-2xl border border-[#dce3ed] bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[#14223d]">
              {lang === 'hi' ? 'नियोक्ताओं और भर्ती टीम के लिए' : 'For Employers & Hiring Managers'}
            </h2>
            <p className="mt-1 text-xs text-[#546686]">
              {lang === 'hi'
                ? 'नियोक्ता सीधे वेब ब्राउज़र से जॉब पोस्ट, आवेदन प्रबंधन और इंटरव्यू शेड्यूल कर सकते हैं। (पूरी तरह मुफ़्त)'
                : 'Register your company, verify your +91 mobile number, post jobs, review resumes, and schedule interviews right from your browser — free during launch.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#14223d] px-4 text-xs font-bold text-white hover:bg-[#1e335c]"
            >
              {lang === 'hi' ? 'Employer लॉगिन' : 'Employer Login'}
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#dce3ed] px-4 text-xs font-bold text-[#14223d] hover:bg-[#f2f5f9]"
            >
              {lang === 'hi' ? 'नया खाता बनाएं' : 'Create Account'}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dce3ed] bg-white px-4 py-8 text-xs text-[#546686]">
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {PUBLIC_POLICY_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-[#14223d] hover:underline font-medium">
                {lang === 'hi' ? item.hi : item.en}
              </Link>
            ))}
            <Link href="/support" className="hover:text-[#14223d] hover:underline">
              {lang === 'hi' ? 'सहायता' : 'Support'}
            </Link>
            <a href={SUPPORT_MAILTO} className="font-semibold text-[#14223d] hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </div>
          <p>
            FleetWala (Founder: Ankul Pal, India) · {lang === 'hi' ? 'उम्मीदवारों और नियोक्ताओं के लिए 100% मुफ़्त लॉन्च।' : 'Free launch pilot — no application or job-posting fees.'}
          </p>
        </div>
      </footer>
    </div>
  );
}
