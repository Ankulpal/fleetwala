import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Wordmark, LanguageSwitch } from '@/components/shell';
import { useAuth } from '@/lib/auth-context';
import { acceptLiveTeamInvite } from '@/lib/repo';
import { useI18n } from '@/lib/i18n';

export function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { ready, session, roleStatus, refreshRole } = useAuth();
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ employerName: string; role: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const invitePath = `/invite/${encodeURIComponent(token || '')}`;

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      navigate(`/login?next=${encodeURIComponent(invitePath)}`);
      return;
    }
    if (!roleStatus.phoneVerified) {
      navigate(`/verify-mobile?next=${encodeURIComponent(invitePath)}`);
    }
  }, [ready, session, roleStatus.phoneVerified, invitePath, navigate]);

  const handleAccept = async () => {
    if (!token || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await acceptLiveTeamInvite(token);
      if (!res.ok || !res.data) {
        setErrorMsg(
          res.error ||
            (lang === 'hi'
              ? 'यह आमंत्रण लिंक अमान्य, समाप्त या पहले उपयोग किया जा चुका है।'
              : 'This invitation link is invalid, expired, or has already been used.'),
        );
        return;
      }
      await refreshRole();
      setResult({ employerName: res.data.employerName, role: res.data.role });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f2f5f9] flex flex-col justify-between text-[#14223d]">
      <header className="border-b bg-white px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <Wordmark />
          <LanguageSwitch />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-[#dce3ed] bg-white p-6 md:p-8 shadow-sm space-y-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#ffce32]/25 text-[#14223d]">
            <ShieldCheck className="h-6 w-6" />
          </div>

          {!ready ? (
            <div className="flex items-center gap-2 text-sm text-[#546686]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{lang === 'hi' ? 'सत्र की जांच हो रही है…' : 'Checking your session…'}</span>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-lg">
                <CheckCircle2 className="h-5 w-5" />
                <span>{lang === 'hi' ? 'टीम में आपका स्वागत है!' : 'Invitation Accepted'}</span>
              </div>
              <p className="text-sm text-[#546686]">
                {lang === 'hi'
                  ? `आप ${result.employerName} में ${result.role} के रूप में जुड़ गए हैं।`
                  : `You have joined ${result.employerName} with the role ${result.role}.`}
              </p>
              <Link href="/employer">
                <Button className="w-full bg-[#ffce32] text-[#14223d] hover:bg-[#f2c228] font-bold">
                  {lang === 'hi' ? 'Employer डैशबोर्ड खोलें' : 'Open Employer Dashboard'}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <h1 className="text-2xl font-extrabold">
                {lang === 'hi' ? 'टीम आमंत्रण स्वीकार करें' : 'Accept Team Invitation'}
              </h1>
              <p className="text-sm text-[#546686] leading-relaxed">
                {lang === 'hi'
                  ? 'यह एक बार उपयोग होने वाला सुरक्षित लिंक है। आगे बढ़ने के लिए आमंत्रित ईमेल और सत्यापित मोबाइल नंबर ज़रूरी है।'
                  : 'This is a single-use, expiring organization invitation. Sign in with the invited email address and a verified +91 mobile number to join.'}
              </p>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700" role="alert">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <Button
                type="button"
                disabled={busy || !session || !roleStatus.phoneVerified}
                onClick={handleAccept}
                className="w-full h-11 bg-[#ffce32] text-[#14223d] hover:bg-[#f2c228] font-bold"
              >
                {busy ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {lang === 'hi' ? 'पुष्टि हो रही है…' : 'Joining organization…'}
                  </>
                ) : (
                  <>
                    {lang === 'hi' ? 'आमंत्रण स्वीकार करें' : 'Accept & Join Team'}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </>
                )}
              </Button>

              <p className="text-xs text-[#546686]">
                <Link href="/login" className="underline hover:text-[#14223d]">
                  {lang === 'hi' ? 'अन्य खाते से साइन इन करें' : 'Switch account'}
                </Link>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
