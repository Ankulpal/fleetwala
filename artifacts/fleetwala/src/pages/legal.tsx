import { useState } from 'react';
import { Link } from 'wouter';
import {
  AlertTriangle, CheckCircle2, Lock, Send, ShieldCheck, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/components/brand-logo';
import { Wordmark, LanguageSwitch } from '@/components/shell';
import { useAuth } from '@/lib/auth-context';
import {
  executeSelfAccountDeletion,
  submitLiveAccountDeletionRequest,
  submitLiveSupportTicket,
} from '@/lib/repo';
import {
  PLATFORM_OPERATOR,
  POLICY_DOCS,
  PUBLIC_POLICY_LINKS,
  type PolicyDocument,
} from '@/lib/policy-content';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';

function LegalHeader() {
  const { session } = useAuth();
  const { lang } = useI18n();
  return (
    <header className="sticky top-0 z-30 border-b border-[#dce3ed] bg-white/95 backdrop-blur px-4 py-3">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
        <Wordmark />
        <div className="flex items-center gap-2 sm:gap-3">
          <nav className="hidden md:flex items-center gap-3 text-xs font-semibold text-[#546686]">
            <Link href="/download" className="hover:text-[#14223d]">{lang === 'hi' ? 'ऐप डाउनलोड' : 'Download App'}</Link>
            <Link href="/privacy" className="hover:text-[#14223d]">{lang === 'hi' ? 'गोपनीयता' : 'Privacy'}</Link>
            <Link href="/terms" className="hover:text-[#14223d]">{lang === 'hi' ? 'नियम' : 'Terms'}</Link>
            <Link href="/refund-policy" className="hover:text-[#14223d]">{lang === 'hi' ? 'रिफंड' : 'Refund'}</Link>
            <Link href="/delete-account" className="hover:text-[#14223d]">{lang === 'hi' ? 'खाता हटाएं' : 'Delete'}</Link>
            <Link href="/support" className="hover:text-[#14223d]">{lang === 'hi' ? 'सहायता' : 'Support'}</Link>
          </nav>
          <LanguageSwitch />
          {!session && (
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-lg bg-[#14223d] px-3 text-xs font-bold text-white hover:bg-[#1e335c] whitespace-nowrap"
            >
              {lang === 'hi' ? 'Employer लॉगिन' : 'Employer Login'}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function LegalFooter() {
  const { lang } = useI18n();
  return (
    <footer className="border-t border-[#dce3ed] bg-white py-8 px-4 mt-12 text-xs text-[#546686]">
      <div className="mx-auto max-w-5xl flex flex-col gap-4">
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/download" className="font-semibold text-[#14223d] hover:underline">
            {lang === 'hi' ? 'Android ऐप डाउनलोड' : 'Android App Download'}
          </Link>
          {PUBLIC_POLICY_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-[#14223d] hover:underline">
              {lang === 'hi' ? item.hi : item.en}
            </Link>
          ))}
        </div>
        <p>
          {PLATFORM_OPERATOR} ·{' '}
          <a href={SUPPORT_MAILTO} className="font-semibold text-[#14223d] hover:underline">{SUPPORT_EMAIL}</a>{' '}
          · {lang === 'hi' ? 'मुफ़्त पायलट लॉन्च — कोई आवेदन या पोस्टिंग शुल्क नहीं।' : 'Free launch pilot — no application or job-posting fees.'}
        </p>
      </div>
    </footer>
  );
}

function PolicyDocumentView({ doc }: { doc: PolicyDocument }) {
  const { lang } = useI18n();
  return (
    <div className="min-h-[100dvh] bg-[#f2f5f9] text-[#14223d] flex flex-col justify-between">
      <LegalHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-10 w-full">
        <div className="rounded-2xl border border-[#dce3ed] bg-white p-6 md:p-10 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#546686] mb-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ffce32]/25 px-2.5 py-0.5 text-[#14223d]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {lang === 'hi' ? `संस्करण ${doc.version}` : `Version ${doc.version}`}
            </span>
            <span>{lang === 'hi' ? `प्रभावी तिथि: ${doc.effectiveDate}` : `Effective: ${doc.effectiveDate}`}</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl text-[#14223d]">{doc.title}</h1>
          <p className="mt-2 text-sm text-[#546686] leading-relaxed">{doc.summary}</p>

          <div className="mt-8 space-y-7 text-sm leading-relaxed text-[#14223d]/90">
            {doc.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-lg font-bold text-[#14223d]">{section.heading}</h2>
                {section.callout && (
                  <div className="mt-3 rounded-xl border border-[#ffce32] bg-[#fff9e2] p-4 text-sm font-medium text-[#14223d]">
                    {section.callout}
                  </div>
                )}
                {section.body?.map((p, i) => (
                  <p key={i} className="mt-2 text-[#546686]">{p}</p>
                ))}
                {section.bullets && (
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 text-[#546686]">
                    {section.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
      <LegalFooter />
    </div>
  );
}

export function PrivacyPage() {
  const { lang } = useI18n();
  return <PolicyDocumentView doc={POLICY_DOCS.privacy[lang]} />;
}

export function TermsPage() {
  const { lang } = useI18n();
  return <PolicyDocumentView doc={POLICY_DOCS.terms[lang]} />;
}

export function RefundPolicyPage() {
  const { lang } = useI18n();
  return <PolicyDocumentView doc={POLICY_DOCS.refund[lang]} />;
}

export function CommunityGuidelinesPage() {
  const { lang } = useI18n();
  return <PolicyDocumentView doc={POLICY_DOCS.community[lang]} />;
}

export function DeleteAccountPage() {
  const { session, logout } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const doc = POLICY_DOCS.delete[lang];

  const [identifier, setIdentifier] = useState('');
  const [roleHint, setRoleHint] = useState<'worker' | 'employer' | 'other'>('worker');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [confirmSelfDelete, setConfirmSelfDelete] = useState(false);

  const handlePublicRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await submitLiveAccountDeletionRequest(identifier.trim(), roleHint, reason.trim());
      if (!res.ok || !res.data) {
        setErrorMsg(res.error || (lang === 'hi' ? 'अनुरोध दर्ज नहीं हो सका।' : 'Could not record deletion request.'));
        return;
      }
      setRefCode(res.data.referenceCode);
      toast({
        title: lang === 'hi' ? 'खाता हटाने का अनुरोध दर्ज हुआ' : 'Deletion request recorded',
        description: `Ref: ${res.data.referenceCode}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSelfDelete = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await executeSelfAccountDeletion(reason.trim());
      if (!res.ok || !res.data) {
        setErrorMsg(res.error || (lang === 'hi' ? 'खाता नहीं हटाया जा सका।' : 'Could not delete account.'));
        return;
      }
      setRefCode(res.data.referenceCode);
      toast({
        title: lang === 'hi' ? 'प्रोफ़ाइल डेटा हटाया गया' : 'Account data deleted',
        description: `Ref: ${res.data.referenceCode}`,
      });
      await logout();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f2f5f9] text-[#14223d] flex flex-col justify-between">
      <LegalHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-10 w-full space-y-6">
        <div className="rounded-2xl border border-[#dce3ed] bg-white p-6 md:p-8 shadow-sm">
          <p className="text-xs font-semibold text-[#546686] mb-2">
            {lang === 'hi' ? `संस्करण ${doc.version} · प्रभावी: ${doc.effectiveDate}` : `Version ${doc.version} · Effective: ${doc.effectiveDate}`}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#14223d]">{doc.title}</h1>
          <p className="mt-2 text-sm text-[#546686]">{doc.summary}</p>

          {doc.sections.map((section) => (
            <div key={section.heading} className="mt-5">
              <h2 className="text-base font-bold">{section.heading}</h2>
              <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-[#546686]">
                {section.bullets?.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>

        <section className="rounded-2xl border border-[#dce3ed] bg-white p-6 md:p-8 shadow-sm">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-red-600" />
            {lang === 'hi' ? 'खाता हटाने का अनुरोध भेजें' : 'Submit an Account Deletion Request'}
          </h2>
          <p className="mt-1 text-xs text-[#546686]">
            {lang === 'hi'
              ? 'आपको ऐप दोबारा इंस्टॉल करने की ज़रूरत नहीं है। अपना रजिस्टर्ड ईमेल या +91 मोबाइल नंबर दर्ज करें।'
              : 'You do not need to reinstall the Android app. Enter your registered email address or 10-digit Indian mobile number to track your deletion request.'}
          </p>

          {refCode ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2" data-testid="box-deletion-confirmed">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-700" />
              <h3 className="text-lg font-bold text-[#14223d]">
                {lang === 'hi' ? 'अनुरोध सफलतापूर्वक दर्ज हुआ' : 'Deletion Request Received'}
              </h3>
              <p className="font-mono text-sm font-bold text-emerald-800">{refCode}</p>
              <p className="text-xs text-[#546686]">
                {lang === 'hi'
                  ? 'कृपया यह रेफ़रेंस कोड सुरक्षित रखें। हमारा एडमिन टीम सत्यापन के बाद 30 दिनों के भीतर प्रक्रिया पूरी करेगा।'
                  : 'Keep this reference code for your records. Your request is logged and processed within 30 days.'}
              </p>
            </div>
          ) : (
            <form onSubmit={handlePublicRequest} className="mt-5 space-y-4">
              <div>
                <Label htmlFor="del-identifier" className="text-xs font-semibold">
                  {lang === 'hi' ? 'रजिस्टर्ड ईमेल या 10 अंकों का मोबाइल नंबर' : 'Registered Email or 10-digit Indian Mobile'}
                </Label>
                <Input
                  id="del-identifier"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com or 9876543210"
                  required
                  className="mt-1.5 text-sm"
                  data-testid="input-delete-identifier"
                />
              </div>

              <div>
                <Label htmlFor="del-role" className="text-xs font-semibold">
                  {lang === 'hi' ? 'खाते का प्रकार' : 'Account Type'}
                </Label>
                <select
                  id="del-role"
                  value={roleHint}
                  onChange={(e) => setRoleHint(e.target.value as 'worker' | 'employer' | 'other')}
                  className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="worker">{lang === 'hi' ? 'जॉब सीकर (Android ऐप)' : 'Job Seeker (Android App)'}</option>
                  <option value="employer">{lang === 'hi' ? 'नियोक्ता (Employer Web)' : 'Employer (Web Dashboard)'}</option>
                  <option value="other">{lang === 'hi' ? 'अन्य' : 'Other'}</option>
                </select>
              </div>

              <div>
                <Label htmlFor="del-reason" className="text-xs font-semibold">
                  {lang === 'hi' ? 'कारण (वैकल्पिक)' : 'Reason (optional)'}
                </Label>
                <Textarea
                  id="del-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="mt-1.5 text-sm"
                />
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700" role="alert">
                  {errorMsg}
                </div>
              )}

              <Button type="submit" disabled={busy || !identifier.trim()} className="bg-[#14223d] text-white hover:bg-[#1e335c]" data-testid="button-submit-deletion">
                {busy ? (lang === 'hi' ? 'भेजा जा रहा है…' : 'Submitting…') : (lang === 'hi' ? 'अनुरोध दर्ज करें' : 'Submit Deletion Request')}
              </Button>
            </form>
          )}

          {session && !refCode && (
            <div className="mt-8 border-t border-[#dce3ed] pt-5 space-y-3">
              <p className="text-xs font-bold text-red-700">
                {lang === 'hi' ? 'आप लॉग इन हैं — तुरंत प्रोफ़ाइल डेटा हटाएं' : 'Signed In — Immediate Profile Erasure'}
              </p>
              <label className="flex items-start gap-2 text-xs text-[#546686] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmSelfDelete}
                  onChange={(e) => setConfirmSelfDelete(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {lang === 'hi'
                    ? 'मैं समझता/समझती हूँ कि मेरी प्रोफ़ाइल अनाम हो जाएगी, सहेजी गई नौकरियां और रिज़्यूमे रिकॉर्ड हट जाएंगे तथा खुले आवेदन वापस ले लिए जाएंगे।'
                    : 'I understand my profile will be anonymized, saved jobs and resume records removed, and open applications withdrawn.'}
                </span>
              </label>
              <Button
                type="button"
                variant="destructive"
                disabled={!confirmSelfDelete || busy}
                onClick={handleSelfDelete}
                data-testid="button-self-delete"
              >
                {lang === 'hi' ? 'मेरा खाता अभी हटाएं' : 'Delete My Account Now'}
              </Button>
            </div>
          )}
        </section>
      </main>
      <LegalFooter />
    </div>
  );
}

export function SupportPage() {
  const { session } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const [topic, setTopic] = useState<'scam_report' | 'privacy_request' | 'job_issue' | 'employer_help' | 'general'>('scam_report');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!session) {
      const msg =
        lang === 'hi'
          ? 'सपोर्ट टिकट ट्रैक करने के लिए कृपया अपने खाते से साइन इन करें (उम्मीदवार Android ऐप में Profile → Help & Support उपयोग कर सकते हैं)।'
          : 'Please sign in to submit a tracked support ticket. Job seekers can also raise tickets directly inside the Android app under Profile → Help & Support.';
      setSubmitError(msg);
      toast({ title: lang === 'hi' ? 'साइन इन आवश्यक है' : 'Sign in required', description: msg, variant: 'destructive' });
      return;
    }

    setBusy(true);
    try {
      const res = await submitLiveSupportTicket(`[${topic.toUpperCase()}] ${subject.trim()}`, details.trim());
      if (!res.ok) {
        setSubmitError(res.error || 'Unable to record support ticket.');
        toast({ title: 'Ticket failed', description: res.error, variant: 'destructive' });
        return;
      }
      setSubmitted(true);
      setSubject('');
      setDetails('');
      toast({ title: lang === 'hi' ? 'टिकट दर्ज हुआ' : 'Support request received' });
    } catch (err: any) {
      setSubmitError(err?.message || 'Unexpected error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f2f5f9] text-[#14223d] flex flex-col justify-between">
      <LegalHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-10 w-full space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
            {lang === 'hi' ? 'सहायता, शिकायत और सुरक्षा केंद्र' : 'Help, Grievance & Support'}
          </h1>
          <p className="mt-2 text-sm text-[#546686]">
            {lang === 'hi'
              ? 'डिलीवरी राइडर्स, ड्राइवरों, वेयरहाउस स्टाफ और नियोक्ताओं के लिए सहायता।'
              : 'Dedicated support for job seekers and logistics employers using FleetWala.'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#dce3ed] bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600 mb-3">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="font-bold text-base">
              {lang === 'hi' ? 'धोखाधड़ी या शुल्क मांग की रिपोर्ट' : 'Report Fraud or Fee Demands'}
            </h2>
            <p className="mt-1 text-xs text-[#546686] leading-relaxed">
              {lang === 'hi'
                ? 'यदि कोई डिपॉजिट, जॉइनिंग फीस या OTP मांगे, तो पैसे न दें और तुरंत रिपोर्ट करें।'
                : 'FleetWala is free. Report anyone demanding joining fees, deposits, or OTPs immediately.'}
            </p>
          </div>

          <div className="rounded-xl border border-[#dce3ed] bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ffce32]/25 text-[#14223d] mb-3">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="font-bold text-base">
              {lang === 'hi' ? 'डेटा और खाता हटाना' : 'Privacy & Account Deletion'}
            </h2>
            <p className="mt-1 text-xs text-[#546686] leading-relaxed">
              <Link href="/delete-account" className="font-semibold text-[#14223d] underline">
                {lang === 'hi' ? 'खाता हटाने के पेज पर जाएं →' : 'Open the Delete Account page →'}
              </Link>
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-[#dce3ed] bg-white p-6 md:p-8 shadow-sm">
          <h2 className="text-xl font-bold">{lang === 'hi' ? 'सपोर्ट टिकट दर्ज करें' : 'Submit a Support Ticket'}</h2>
          <p className="mt-1 text-xs text-[#546686]">
            {lang === 'hi'
              ? 'आपका अनुरोध एडमिन मॉडरेशन टीम तक पहुँचता है। हम शीघ्र उत्तर देने का प्रयास करते हैं।'
              : 'Tickets go directly to the FleetWala Trust & Safety moderation queue.'}
          </p>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
              <h3 className="mt-3 text-lg font-bold">{lang === 'hi' ? 'टिकट दर्ज हो गया' : 'Ticket Submitted'}</h3>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setSubmitted(false)}>
                {lang === 'hi' ? 'एक और टिकट भेजें' : 'Submit another ticket'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="support-topic" className="text-xs font-semibold">
                  {lang === 'hi' ? 'विषय श्रेणी' : 'Category'}
                </Label>
                <select
                  id="support-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as any)}
                  className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="scam_report">{lang === 'hi' ? 'धोखाधड़ी / पैसे मांगने की रिपोर्ट' : 'Report Scam / Fee Demand'}</option>
                  <option value="privacy_request">{lang === 'hi' ? 'गोपनीयता / डेटा अनुरोध' : 'Privacy / Data Request'}</option>
                  <option value="job_issue">{lang === 'hi' ? 'गलत जॉब जानकारी' : 'Job Listing Discrepancy'}</option>
                  <option value="employer_help">{lang === 'hi' ? 'नियोक्ता सत्यापन सहायता' : 'Employer Verification Help'}</option>
                  <option value="general">{lang === 'hi' ? 'सामान्य सहायता' : 'General Support'}</option>
                </select>
              </div>
              <div>
                <Label htmlFor="support-subject" className="text-xs font-semibold">{lang === 'hi' ? 'विषय' : 'Subject'}</Label>
                <Input id="support-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required className="mt-1.5 text-sm" />
              </div>
              <div>
                <Label htmlFor="support-details" className="text-xs font-semibold">{lang === 'hi' ? 'विवरण' : 'Details'}</Label>
                <Textarea id="support-details" value={details} onChange={(e) => setDetails(e.target.value)} rows={4} required className="mt-1.5 text-sm" />
              </div>
              {submitError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700" data-testid="text-support-error">
                  {submitError}
                </div>
              )}
              <Button type="submit" disabled={busy || !subject.trim() || !details.trim()} className="gap-2 bg-[#ffce32] text-[#14223d] hover:bg-[#f2c228] font-bold">
                <Send className="h-4 w-4" />
                {busy ? (lang === 'hi' ? 'भेजा जा रहा है…' : 'Submitting…') : (lang === 'hi' ? 'टिकट भेजें' : 'Submit Ticket')}
              </Button>
            </form>
          )}
        </section>

        <section className="rounded-xl border border-[#dce3ed] bg-white p-5 text-xs text-[#546686] space-y-1">
          <p className="font-bold text-[#14223d]">{lang === 'hi' ? 'संचालन जानकारी' : 'Verified Support Channel'}</p>
          <p>{PLATFORM_OPERATOR}</p>
          <p>
            {lang === 'hi' ? 'ईमेल सहायता: ' : 'Support email: '}
            <a href={SUPPORT_MAILTO} className="font-semibold text-[#14223d] hover:underline">{SUPPORT_EMAIL}</a>
          </p>
          <p>
            {lang === 'hi'
              ? 'ट्रैक्ड सहायता के लिए ऊपर दिया फॉर्म या Android ऐप के अंदर Profile → Help & Support उपयोग करें। कभी भी OTP या PIN साझा न करें।'
              : 'For the fastest response, email us or use the tracked ticket form above / Profile → Help & Support inside the Android app. Never share OTPs or PINs.'}
          </p>
        </section>
      </main>
      <LegalFooter />
    </div>
  );
}

export function HelpPage() {
  return <SupportPage />;
}
