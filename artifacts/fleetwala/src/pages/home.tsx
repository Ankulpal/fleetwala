import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowRight, Building2, CheckCircle2, ChevronDown, Copy, Download,
  FileCheck2, MapPin, MessageSquare, Share2, ShieldCheck, Smartphone,
  Mail, Briefcase, CalendarClock, Lock,
} from 'lucide-react';
import { FleetWalaWordmark, SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/components/brand-logo';
import { PUBLIC_POLICY_LINKS } from '@/lib/policy-content';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';

export interface PublicPilotManifest {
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

export const FALLBACK_MANIFEST: PublicPilotManifest = {
  appName: 'FleetWala',
  packageId: 'com.fleetwala.seeker',
  channel: 'pilot',
  versionName: '1.0.4',
  versionCode: 5,
  fileName: 'FleetWala-1.0.4-pilot.apk',
  downloadUrl: '/downloads/FleetWala-1.0.4-pilot.apk',
  apkPublished: true,
  qrPublished: true,
  sizeBytes: 56026675,
  sizeLabel: '53.43 MB',
  buildDate: '2026-12-30',
  minAndroid: 'Android 7.0+ (API 24+)',
  sha256: 'Loading checksum…',
  publisher: 'FleetWala (Founder: Ankul Pal, India)',
  changelog: [],
};

// Module-level cache so navigating between / and /download fetches the manifest only once
let cachedManifest: PublicPilotManifest | null = null;
let inflightManifest: Promise<PublicPilotManifest> | null = null;

export function usePilotManifest(): PublicPilotManifest {
  const [manifest, setManifest] = useState<PublicPilotManifest>(cachedManifest ?? FALLBACK_MANIFEST);
  useEffect(() => {
    if (cachedManifest) return;
    if (!inflightManifest) {
      inflightManifest = fetch('/downloads/pilot-manifest.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : FALLBACK_MANIFEST))
        .then((data) => {
          const parsed = data && data.versionName ? (data as PublicPilotManifest) : FALLBACK_MANIFEST;
          cachedManifest = parsed;
          return parsed;
        })
        .catch(() => FALLBACK_MANIFEST);
    }
    let alive = true;
    inflightManifest.then((m) => {
      if (alive) setManifest(m);
    });
    return () => {
      alive = false;
    };
  }, []);
  return manifest;
}

const CERT_SHA256 = '6cea218d88e270387065a66ec3d8a7155cd0a26b04a8e90130dc14a8c39dc1fc';

function PublicLangToggle() {
  const { lang, setLang } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
      className="inline-flex h-9 shrink-0 items-center rounded-lg border border-[#DCE3ED] bg-white px-2.5 text-xs font-semibold text-[#14233F] hover:bg-[#F4F6F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14233F] whitespace-nowrap"
      aria-label="Switch language between English and Hindi"
      data-testid="button-language-switch"
    >
      {lang === 'en' ? 'हिन्दी' : 'EN'}
    </button>
  );
}

export function HomePage() {
  const { lang } = useI18n();
  const { toast } = useToast();
  const manifest = usePilotManifest();
  const hi = lang === 'hi';

  const shareUrl = 'https://fleetwala.app/download';

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: label });
    } catch {
      toast({ title: hi ? 'कॉपी नहीं हो सका' : 'Could not copy', variant: 'destructive' });
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'FleetWala Android Pilot App',
          text: hi
            ? 'डिलीवरी, वेयरहाउस और ड्राइवर जॉब्स के लिए मुफ़्त FleetWala ऐप डाउनलोड करें:'
            : 'Download the free FleetWala Android pilot app for delivery, warehouse & driver jobs:',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable; fall back to copy
      }
    }
    await handleCopy(shareUrl, hi ? 'डाउनलोड लिंक कॉपी हो गया' : 'Download link copied');
  };

  return (
    <div className="min-h-[100dvh] bg-white text-[#14233F] flex flex-col">
      {/* Compact white sticky header */}
      <header className="sticky top-0 z-30 border-b border-[#E5EBF2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
          <FleetWalaWordmark href="/" size={34} />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]" aria-label="Primary navigation">
            <a href="#how-it-works" className="hover:text-[#14233F] transition-colors">
              {hi ? 'यह कैसे काम करता है' : 'How it works'}
            </a>
            <a href="#for-employers" className="hover:text-[#14233F] transition-colors">
              {hi ? 'नियोक्ताओं के लिए' : 'For employers'}
            </a>
            <a href="#install" className="hover:text-[#14233F] transition-colors">
              {hi ? 'इंस्टॉल करें' : 'Install'}
            </a>
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <PublicLangToggle />
            <a
              href={manifest.downloadUrl}
              download={manifest.fileName}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FFCE36] px-3.5 text-xs font-extrabold text-[#14233F] hover:bg-[#F2C228] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14233F]"
            >
              <Download className="h-3.5 w-3.5" />
              {hi ? 'Android ऐप' : 'Android App'}
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* A. HERO — one dominant message, one dominant action, studio 3D visual */}
        <section className="mx-auto max-w-6xl px-4 pt-8 pb-12 md:pt-14 md:pb-16">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_1.15fr] lg:items-center">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE3ED] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{hi ? 'सीधा Android पायलट APK · 100% मुफ़्त' : 'Direct Android Pilot APK · 100% Free'}</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight leading-[1.08] text-[#14233F] sm:text-5xl">
                {hi ? 'घर के पास अपनी पसंद की नौकरी ढूँढें।' : 'Find work close to home.'}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#475569] sm:text-lg">
                {hi
                  ? 'सैलरी, शिफ्ट और दूरी देखकर डिलीवरी, वेयरहाउस या ड्राइवर की नौकरी के लिए मुफ़्त आवेदन करें।'
                  : 'Compare pay, shifts and distance for delivery, warehouse and driver jobs. Apply free.'}
              </p>

              {/* Dominant primary CTA + Secondary employer CTA */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={manifest.downloadUrl}
                  download={manifest.fileName}
                  className="inline-flex h-13 min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#FFCE36] px-6 text-sm font-extrabold text-[#14233F] shadow-sm hover:bg-[#F2C228] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14233F] focus-visible:ring-offset-2"
                  data-testid="hero-download-apk"
                >
                  <Download className="h-5 w-5 shrink-0" />
                  <span>
                    {hi
                      ? `Download Android APK (v${manifest.versionName} · ${manifest.sizeLabel})`
                      : `Download Android APK (v${manifest.versionName} · ${manifest.sizeLabel})`}
                  </span>
                </a>

                <Link
                  href="/signup"
                  className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#14233F] hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14233F]"
                  data-testid="hero-post-job"
                >
                  <Building2 className="h-4 w-4 shrink-0" />
                  <span>{hi ? 'जॉब पोस्ट करें' : 'Post a job'}</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#475569]">
                <span>
                  {hi ? 'पहले से नियोक्ता हैं?' : 'Already hiring on FleetWala?'}{' '}
                  <Link href="/login" className="font-bold text-[#14233F] underline underline-offset-2 hover:text-[#0F766E]" data-testid="hero-employer-login">
                    {hi ? 'Employer लॉगिन' : 'Employer Login'}
                  </Link>
                </span>
                <span className="hidden sm:inline text-[#CBD5E1]">•</span>
                <a href="#install" className="underline underline-offset-2 hover:text-[#14233F]">
                  {hi ? 'सीधा इंस्टॉल पेज / QR देखें' : 'Direct APK (not on Play Store yet) · View QR'}
                </a>
              </div>
            </div>

            {/* Studio-rendered 3D composition (fast static JPEG, zero WebGL overhead) */}
            <div className="relative flex justify-center lg:justify-end">
              <div className="w-full max-w-[660px] overflow-hidden rounded-3xl bg-[#F8F9FB] border border-[#EDF2F7]">
                <img
                  src="/hero/fleetwala-hero-3d.jpg"
                  alt={
                    hi
                      ? 'FleetWala Android ऐप, येलो डिलीवरी स्कूटर, पार्सल और लोकेशन पिन का 3D दृश्य'
                      : '3D studio illustration of the FleetWala Android app with yellow electric delivery scooter, parcel box, and map pin'
                  }
                  width={1408}
                  height={792}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-auto block object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* B. HOW IT WORKS — 3 real app workflow states + safety + recruiter segment */}
        <section id="how-it-works" className="border-t border-[#EDF2F7] bg-[#F8FAFC] py-14 md:py-20">
          <div className="mx-auto max-w-6xl px-4 space-y-12">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                {hi ? 'कैसे काम करता है' : 'How it works'}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#14233F] sm:text-3xl">
                {hi ? 'तीन सरल चरणों में सही काम पाएं' : 'From city search to interview in three clear steps'}
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  icon: MapPin,
                  title: hi ? 'शहर और श्रेणी चुनें' : 'Choose city & category',
                  body: hi
                    ? 'मैन्युअल रूप से अपना शहर और इलाका चुनें — बिना बैकग्राउंड GPS के। डिलीवरी, वेयरहाउस, ड्राइवर और हब भूमिकाएं फ़िल्टर करें।'
                    : 'Pick your city and locality manually — zero background GPS tracking. Filter Delivery, Warehouse, Driver and Hub roles.',
                  preview: hi ? 'शहर: इंदौर · श्रेणी: डिलीवरी' : 'City: Indore · Filter: Delivery',
                },
                {
                  step: '02',
                  icon: FileCheck2,
                  title: hi ? 'सैलरी, शिफ्ट और दूरी देखें' : 'Compare pay & shift details',
                  body: hi
                    ? 'फिक्स्ड वेतन और इंसेंटिव को अलग-अलग देखें। शिफ्ट समय, साप्ताहिक अवकाश, वाहन आवश्यकता और सेव जॉब्स की जांच करें।'
                    : 'See fixed pay separated from incentives, plus shift hours, weekly off, vehicle requirements and saved jobs.',
                  preview: hi ? 'फिक्स्ड सैलरी + इंसेंटिव · डे शिफ्ट' : 'Fixed pay + incentives · Day shift',
                },
                {
                  step: '03',
                  icon: MessageSquare,
                  title: hi ? 'मुफ़्त आवेदन और सीधी चैट' : 'Apply free & track interviews',
                  body: hi
                    ? 'वैकल्पिक निजी रिज़्यूमे (5 MB तक) जोड़कर आवेदन करें। इंटरव्यू आमंत्रण स्वीकार करें और भर्तीकर्ता से सुरक्षित चैट करें।'
                    : 'Attach an optional private résumé (PDF/DOC/DOCX up to 5 MB), accept interview invites, and chat with verified recruiters.',
                  preview: hi ? 'आवेदन → शॉर्टलिस्ट → इंटरव्यू' : 'Applied → Shortlisted → Interview',
                },
              ].map((card) => (
                <article
                  key={card.step}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFCE36]/30 text-[#14233F]">
                        <card.icon className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-xs font-bold text-[#64748B]">{card.step}</span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#14233F]">{card.title}</h3>
                    <p className="text-sm leading-relaxed text-[#475569]">{card.body}</p>
                  </div>
                  <div className="rounded-lg bg-[#F4F6F9] px-3 py-2 text-xs font-semibold text-[#14233F]">
                    {card.preview}
                  </div>
                </article>
              ))}
            </div>

            {/* Concise safety callout */}
            <div className="rounded-2xl border border-[#FFCE36] bg-[#FFFBEB] p-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <ShieldCheck className="h-6 w-6 shrink-0 text-[#14233F]" />
              <p className="text-sm text-[#14233F] leading-relaxed">
                <strong className="font-extrabold">{hi ? 'सुरक्षा गारंटी:' : 'Safety reminder:'}</strong>{' '}
                {hi
                  ? 'FleetWala पर आवेदन करना 100% मुफ़्त है। कभी भी जॉइनिंग शुल्क, सिक्योरिटी डिपॉजिट या OTP किसी को न दें।'
                  : 'Applying on FleetWala is 100% free. Never pay joining fees, security deposits, or share an OTP or PIN with anyone.'}
              </p>
            </div>

            {/* Compact Recruiter Segment */}
            <div id="for-employers" className="rounded-3xl border border-[#E2E8F0] bg-white p-6 md:p-8 grid gap-6 md:grid-cols-[1.35fr_0.65fr] md:items-center">
              <div className="space-y-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                  {hi ? 'नियोक्ताओं और भर्ती प्रबंधकों के लिए' : 'For employers & hiring managers'}
                </p>
                <h3 className="text-2xl font-extrabold text-[#14233F]">
                  {hi ? 'सत्यापित भर्ती, बिना किसी शुल्क के' : 'Hire verified local talent — free during pilot'}
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2 text-sm text-[#475569]">
                  {[
                    { icon: ShieldCheck, text: hi ? 'कंपनी और +91 मोबाइल सत्यापन' : 'Company & +91 mobile verification' },
                    { icon: Briefcase, text: hi ? 'मॉडरेटेड जॉब पोस्टिंग' : 'Moderated job listings' },
                    { icon: FileCheck2, text: hi ? 'अधिकृत रिज़्यूमे प्रीव्यू व डाउनलोड' : 'Authorized résumé preview & download' },
                    { icon: CalendarClock, text: hi ? 'शॉर्टलिस्ट, इंटरव्यू व चैट' : 'Shortlist, interviews & messaging' },
                  ].map((item) => (
                    <div key={item.text} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4 shrink-0 text-[#0F766E]" />
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#14233F] px-5 text-sm font-bold text-white hover:bg-[#1E335C] transition-colors"
                >
                  {hi ? 'कंपनी रजिस्टर करें' : 'Create employer account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#14233F] hover:bg-[#F8FAFC] transition-colors"
                >
                  {hi ? 'Employer लॉगिन' : 'Employer Login'}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* C. INSTALL AND TRUST — Real QR on desktop, single-tap + Share on mobile, expandable integrity */}
        <section id="install" className="mx-auto max-w-6xl px-4 py-14 md:py-20 space-y-10">
          <div className="grid gap-8 md:grid-cols-[1.2fr_0.8fr] items-center">
            <div className="space-y-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                {hi ? 'इंस्टॉल और विश्वास' : 'Install & trust'}
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#14233F] sm:text-3xl">
                {hi ? `FleetWala Android पायलट (v${manifest.versionName})` : `Get FleetWala Android Pilot (v${manifest.versionName})`}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                {hi
                  ? `पैकेज: ${manifest.packageId} · साइज़: ${manifest.sizeLabel} · आवश्यकता: ${manifest.minAndroid} · प्रकाशक: ${manifest.publisher}।`
                  : `Package: ${manifest.packageId} · Size: ${manifest.sizeLabel} · Requires: ${manifest.minAndroid} · Publisher: ${manifest.publisher}.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={manifest.downloadUrl}
                  download={manifest.fileName}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FFCE36] px-6 text-sm font-extrabold text-[#14233F] hover:bg-[#F2C228] transition-colors"
                >
                  <Download className="h-4 w-4" />
                  <span>{hi ? 'APK डाउनलोड करें' : 'Download APK'}</span>
                </a>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#14233F] hover:bg-[#F8FAFC]"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{hi ? 'शेयर करें / लिंक कॉपी' : 'Share / Copy link'}</span>
                </button>
                <Link href="/download" className="text-xs font-bold text-[#14233F] underline underline-offset-2 hover:text-[#0F766E]">
                  {hi ? 'पूरा डाउनलोड पेज →' : 'Open direct /download page →'}
                </Link>
              </div>
            </div>

            {/* Real ISO 18004 QR code pointing permanently to https://fleetwala.app/download */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 flex flex-col items-center text-center gap-3">
              <div className="rounded-xl bg-white p-3 border border-[#E2E8F0] shadow-xs">
                <img
                  src="/downloads/download-qr.svg"
                  alt="QR code linking to https://fleetwala.app/download"
                  width={168}
                  height={168}
                  loading="lazy"
                  className="h-40 w-40 block"
                />
              </div>
              <p className="text-xs font-bold text-[#14233F]">
                {hi ? 'फ़ोन कैमरे से स्कैन करें' : 'Scan with your Android phone'}
              </p>
              <p className="text-[11px] text-[#64748B] break-all">{shareUrl}</p>
            </div>
          </div>

          {/* Expandable integrity, release notes & safe install details (kept out of hero) */}
          <div className="space-y-3 max-w-4xl">
            <details className="group rounded-xl border border-[#E2E8F0] bg-white p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-[#14233F]">
                <span className="inline-flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[#0F766E]" />
                  {hi ? 'फ़ाइल की जाँच (Verify file integrity)' : 'Verify file integrity'}
                </span>
                <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-2.5 text-xs text-[#475569] leading-relaxed">
                <p>
                  {hi
                    ? 'यह SHA-256 चेकसम डाउनलोड की गई APK फ़ाइल की तुलना आधिकारिक रिलीज़ से करता है। यह कोई पासवर्ड नहीं है और ऐप की सुरक्षा का प्रमाणपत्र नहीं है।'
                    : 'This SHA-256 digest lets you verify that your downloaded APK file matches the published release. It is not a password or credential, and it is distinct from the signing certificate fingerprint below.'}
                </p>
                <div>
                  <p className="font-bold text-[#14233F] mb-1">APK SHA-256 Digest ({manifest.fileName}):</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[200px] break-all rounded-lg bg-[#F4F6F9] px-3 py-2 font-mono text-[11px] text-[#14233F]">
                      {manifest.sha256}
                    </code>
                    {manifest.sha256.length === 64 && (
                      <button
                        type="button"
                        onClick={() => handleCopy(manifest.sha256, hi ? 'SHA-256 कॉपी हो गया' : 'SHA-256 copied')}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-xs font-semibold text-[#14233F] hover:bg-[#F8FAFC]"
                      >
                        <Copy className="h-3.5 w-3.5" /> {hi ? 'कॉपी' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-bold text-[#14233F] mb-1">Signing Certificate Fingerprint (SHA-256, CN=FleetWala Android):</p>
                  <code className="block break-all rounded-lg bg-[#F4F6F9] px-3 py-2 font-mono text-[11px] text-[#14233F]">
                    {CERT_SHA256}
                  </code>
                </div>
              </div>
            </details>

            <details className="group rounded-xl border border-[#E2E8F0] bg-white p-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-[#14233F]">
                <span className="inline-flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-[#0F766E]" />
                  {hi ? 'सुरक्षित इंस्टॉल गाइड (Install safely)' : 'Install safely'}
                </span>
                <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" />
              </summary>
              <ol className="mt-3 list-decimal pl-5 space-y-1.5 text-xs text-[#475569] leading-relaxed">
                <li>{hi ? 'APK केवल इसी आधिकारिक HTTPS साइट (fleetwala.app) से डाउनलोड करें।' : 'Download the APK only from this official HTTPS site (fleetwala.app).'}</li>
                <li>{hi ? 'इंस्टॉल करते समय केवल अपने वर्तमान ब्राउज़र को “इस स्रोत से इंस्टॉल करने की अनुमति दें” चुनें।' : 'If prompted, allow installation only for your current browser or file manager.'}</li>
                <li>{hi ? 'Android सुरक्षा जांच सामान्य रूप से चलने दें। Google Play Protect कभी बंद न करें।' : 'Let Android security checks run normally. Never disable Google Play Protect.'}</li>
                <li>
                  {hi ? 'सहायता के लिए ईमेल करें: ' : 'Need help installing? Email '}
                  <a href={SUPPORT_MAILTO} className="font-semibold text-[#14233F] underline">{SUPPORT_EMAIL}</a>.
                </li>
              </ol>
            </details>

            {manifest.changelog.length > 0 && (
              <details className="group rounded-xl border border-[#E2E8F0] bg-white p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-[#14233F]">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
                    {hi ? `नया क्या है (v${manifest.versionName})` : `What’s new in v${manifest.versionName}`}
                  </span>
                  <ChevronDown className="h-4 w-4 text-[#64748B] transition-transform group-open:rotate-180" />
                </summary>
                <ul className="mt-3 space-y-1.5 text-xs text-[#475569]">
                  {manifest.changelog.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0F766E] mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>

          {/* Concise FAQ */}
          <div className="max-w-4xl pt-2 space-y-3">
            <h3 className="text-xl font-extrabold text-[#14233F]">{hi ? 'अक्सर पूछे जाने वाले सवाल' : 'Frequently asked questions'}</h3>
            {[
              {
                q: hi ? 'क्या FleetWala पर आवेदन करने की कोई फीस है?' : 'Is there any fee to apply for jobs?',
                a: hi
                  ? 'नहीं। आवेदन और जॉब पोस्टिंग दोनों इस लॉन्च में 100% मुफ़्त हैं। यदि कोई पैसे या OTP मांगे तो तुरंत रिपोर्ट करें।'
                  : 'No. Applying and posting jobs are both 100% free during launch. Report anyone demanding fees or OTPs.',
              },
              {
                q: hi ? 'क्या यह ऐप Google Play Store पर है?' : 'Is this app on the Google Play Store?',
                a: hi
                  ? 'अभी यह सीधा Android पायलट APK के रूप में fleetwala.app/download से उपलब्ध है। Play Store पर अभी प्रकाशित नहीं किया गया है।'
                  : 'Currently it is distributed directly as a signed Android pilot APK from fleetwala.app/download. It is not yet published on Google Play.',
              },
              {
                q: hi ? 'मदद या शिकायत के लिए कहाँ संपर्क करें?' : 'How do I contact FleetWala support?',
                a: hi
                  ? `आप ऐप के अंदर Profile → Help & Legal से, /support पेज से या सीधे ${SUPPORT_EMAIL} पर ईमेल करके संपर्क कर सकते हैं।`
                  : `You can reach us in-app under Profile → Help & Legal, via /support, or by emailing ${SUPPORT_EMAIL}.`,
              },
            ].map((item) => (
              <details key={item.q} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <summary className="cursor-pointer font-bold text-sm text-[#14233F]">{item.q}</summary>
                <p className="mt-2 text-xs text-[#475569] leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Compact public footer — ZERO admin links */}
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-8 text-xs text-[#475569]">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <FleetWalaWordmark href="/" size={28} />
            <a
              href={SUPPORT_MAILTO}
              className="inline-flex items-center gap-1.5 font-semibold text-[#14233F] hover:underline"
              data-testid="footer-support-mailto"
            >
              <Mail className="h-3.5 w-3.5 text-[#0F766E]" />
              {SUPPORT_EMAIL}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/download" className="hover:text-[#14233F] hover:underline font-medium">
              {hi ? 'डाउनलोड पेज' : 'Download'}
            </Link>
            {PUBLIC_POLICY_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-[#14233F] hover:underline font-medium">
                {hi ? item.hi : item.en}
              </Link>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B]">
            FleetWala (Founder: Ankul Pal, India) · {hi ? '100% मुफ़्त पायलट लॉन्च — कोई पेड प्लान या आवेदन शुल्क नहीं।' : 'Free launch pilot — no paid plans, subscriptions, or application fees.'}
          </p>
        </div>
      </footer>
    </div>
  );
}
