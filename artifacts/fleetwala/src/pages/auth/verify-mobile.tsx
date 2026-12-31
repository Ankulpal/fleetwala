import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { employerDestination, isEmployerFlow } from '@/lib/employer-setup';
import {
  AlertCircle, ArrowRight, CheckCircle2, LifeBuoy, Loader2, LogIn,
  LogOut, ShieldCheck, Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitch, PilotChip, Wordmark } from '@/components/shell';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/components/brand-logo';
import { MobileOtpForm } from '@/components/mobile-otp-form';
import {
  type AuthCapabilities,
  fetchAuthCapabilities,
} from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { resolveAccountIdentity } from '@/lib/identity';
import { sanitizeNextPath } from '@/lib/rules';
import { ADMIN_BASE } from '@/lib/routes';
import { useI18n } from '@/lib/i18n';

function getSearchParam(name: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

export function VerifyMobilePage() {
  const [, navigate] = useLocation();
  const { ready, session, user, roleStatus, refreshRole, logout } = useAuth();
  const { lang, t } = useI18n();

  const [caps, setCaps] = useState<AuthCapabilities | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneRedirecting, setDoneRedirecting] = useState(false);

  const [check, setCheck] = useState(0);
  const [syncFailed, setSyncFailed] = useState(false);
  const safeNext = sanitizeNextPath(getSearchParam('next'));
  const isChangeFlow = getSearchParam('change') === '1';

  const employer = isEmployerFlow(roleStatus, user);
  const showSetup = employer && !roleStatus.employerOrg && !isChangeFlow && !safeNext?.startsWith('/invite/');
  const needsOtp = ready && !!session && (!roleStatus.phoneVerified || isChangeFlow);

  useEffect(() => {
    if (!needsOtp) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let active = true;
    setCaps(null);
    void fetchAuthCapabilities(controller.signal).then((res) => {
      clearTimeout(timer);
      if (active) setCaps(res);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [needsOtp, check]);

  const destinationAfterVerify = (current: typeof roleStatus) => {
    if (current.isAdmin) return safeNext || ADMIN_BASE;
    if (isEmployerFlow(current, user)) return employerDestination(current, safeNext);
    return safeNext || (current.onboarded ? '/' : '/onboarding/worker');
  };

  useEffect(() => {
    if (ready && session && roleStatus.phoneVerified && !isChangeFlow && !doneRedirecting) {
      navigate(destinationAfterVerify(roleStatus), { replace: true });
    }
  }, [ready, session, roleStatus, isChangeFlow, doneRedirecting, navigate, safeNext]);

  const handleVerifiedSuccess = async () => {
    setErrorMsg(null);
    setSyncFailed(false);
    setDoneRedirecting(true);
    try {
      // The link OTP already updated the signed-in account. Read its current server status.
      const fresh = await refreshRole();
      if (fresh.phoneVerified) {
        navigate(destinationAfterVerify(fresh), { replace: true });
        return;
      }
    } catch {
      // Retry the status read without sending a second OTP.
    }
    setDoneRedirecting(false);
    setSyncFailed(true);
  };

  const handleSignInWithExistingMobile = async () => {
    await logout();
    navigate(safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login');
  };

  const identity = resolveAccountIdentity({ user, roleStatus, lang });
  const isConflict = Boolean(
    errorMsg && (errorMsg.toLowerCase().includes('already linked') || errorMsg.toLowerCase().includes('never merged'))
  );

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col justify-between">
      <header className="border-b bg-background/95 backdrop-blur px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
          <Wordmark />
          <div className="flex items-center gap-2 sm:gap-3">
            <PilotChip />
            <LanguageSwitch />
            {session ? (
              <Button variant="ghost" size="sm" onClick={() => void logout()} className="text-xs gap-1" data-testid="button-verify-logout">
                <LogOut className="h-3.5 w-3.5" /> {t('logOut')}
              </Button>
            ) : (
              <Link href="/login" className="text-xs font-semibold text-primary hover:underline">
                {t('signIn')}
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="w-full max-w-md mx-auto">
          <div className="rise rounded-2xl border bg-card p-6 md:p-8 shadow-md space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Smartphone className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground" data-testid="heading-verify-mobile">
                {isChangeFlow ? t('verifyMobileChangeHeading') : t('verifyMobileHeading')}
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {showSetup
                  ? (lang === 'hi' ? 'पहले मोबाइल नंबर की पुष्टि करें। इसके बाद अपनी कंपनी रजिस्टर करें।' : 'Verify your number to continue to company registration.')
                  : t('verifyMobileSubtitle')}
              </p>
            </div>

            {!ready ? (
              <div className="flex flex-col items-center gap-2 py-8 text-xs text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span>Checking session...</span>
              </div>
            ) : !session ? (
              <div className="space-y-4 rounded-xl border bg-muted/30 p-4 text-center">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {lang === 'hi'
                    ? 'मोबाइल नंबर वेरिफाई करने के लिए पहले साइन इन करें या नया खाता बनाएं।'
                    : 'Please sign in first to link and verify your +91 mobile number.'}
                </p>
                <div className="flex flex-col gap-2">
                  <Link
                    href={safeNext ? `/login?next=${encodeURIComponent(`/verify-mobile?next=${encodeURIComponent(safeNext)}`)}` : '/login?next=%2Fverify-mobile'}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    data-testid="link-verify-signin"
                  >
                    <LogIn className="h-3.5 w-3.5" /> {t('signIn')}
                  </Link>
                  <Link href="/" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                    Browse delivery jobs first
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border bg-muted/30 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{identity.displayName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {identity.roleSubtitle}
                      {roleStatus.verifiedPhoneMasked ? ` · Current: ${roleStatus.verifiedPhoneMasked}` : ''}
                    </p>
                  </div>
                  {roleStatus.phoneVerified ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-signal/15 px-2.5 py-0.5 text-[11px] font-semibold text-signal">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      Unverified
                    </span>
                  )}
                </div>

                {showSetup && (
                  <ol className="grid grid-cols-3 gap-2 text-center text-xs font-semibold" aria-label="Employer setup">
                    <li className="border-t-4 border-emerald-500 pt-2">{lang === 'hi' ? 'खाता ✓' : 'Account ✓'}</li>
                    <li aria-current="step" className="border-t-4 border-amber-400 pt-2">{lang === 'hi' ? 'मोबाइल OTP' : 'Mobile OTP'}</li>
                    <li className="border-t-4 border-muted pt-2 text-muted-foreground">{lang === 'hi' ? 'कंपनी रजिस्ट्रेशन' : 'Register company'}</li>
                  </ol>
                )}

                {errorMsg && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive space-y-2" role="alert" data-testid="alert-verify-mobile-error">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                    {isConflict && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleSignInWithExistingMobile}
                          className="h-8 bg-background text-xs text-foreground"
                          data-testid="button-conflict-switch-login"
                        >
                          Sign in with existing mobile
                        </Button>
                        <Link
                          href="/support"
                          className="inline-flex h-8 items-center gap-1 rounded-md border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <LifeBuoy className="h-3 w-3" /> Account help
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                {syncFailed ? (
                  <div className="space-y-3 text-sm" role="alert">
                    <p>{lang === 'hi' ? 'पुष्टि की स्थिति अभी नहीं मिली। दोबारा OTP भेजने की ज़रूरत नहीं है।' : 'Verification status is still pending. Check again without sending another code.'}</p>
                    <Button type="button" onClick={() => void handleVerifiedSuccess()}>{lang === 'hi' ? 'स्थिति जाँचें' : 'Check status'}</Button>
                  </div>
                ) : doneRedirecting || !needsOtp || !caps ? (
                  <div className="space-y-3" role="status" aria-label={lang === 'hi' ? 'SMS सेवा जाँच रहे हैं' : 'Checking SMS service'}>
                    <p className="flex items-center gap-2 text-sm text-foreground">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      <span>
                        {doneRedirecting || !needsOtp
                          ? (lang === 'hi' ? 'खाता जाँच रहे हैं…' : 'Checking your account…')
                          : (lang === 'hi' ? 'SMS सेवा से जुड़ रहे हैं (कुछ सेकंड लग सकते हैं)…' : 'Connecting to the SMS service (may take a few seconds)…')}
                      </span>
                    </p>
                    {!doneRedirecting && needsOtp && (
                      <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                        <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                        <div className="h-9 w-full animate-pulse rounded bg-muted" />
                      </div>
                    )}
                  </div>
                ) : !caps.phoneAuthEnabled ? (
                  <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm" role="alert">
                    <p>
                      {caps.failureReason === 'rate_limited'
                        ? (lang === 'hi' ? 'अभी बहुत अनुरोध आ रहे हैं। कृपया थोड़ी देर बाद फिर जाँचें।' : 'The SMS status check is temporarily rate-limited. Please wait a moment and try again.')
                        : caps.failureReason === 'warmup_html' || caps.failureReason === 'timeout'
                        ? (lang === 'hi' ? 'SMS सेवा अभी शुरू हो रही है। नीचे “फिर से जाँचें” दबाएं — इससे कोई OTP नहीं भेजा जाएगा।' : 'The SMS service is still warming up. Tap Try again below — this will not send an OTP.')
                        : caps.checkFailed
                        ? (lang === 'hi' ? 'SMS सेवा से कनेक्ट नहीं हो पाया। कुछ देर बाद फिर जाँचें — इससे कोई OTP नहीं भेजा जाएगा।' : 'Could not reach the SMS service right now. Try again shortly — this will not send an OTP.')
                        : t('mobileOtpUnavailable')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" onClick={() => setCheck((n) => n + 1)} data-testid="retry-otp-service">
                        {lang === 'hi' ? 'फिर से जाँचें' : 'Try again'}
                      </Button>
                      <a href={SUPPORT_MAILTO} className="text-xs font-semibold text-primary underline underline-offset-2">
                        {SUPPORT_EMAIL}
                      </a>
                    </div>
                  </div>
                ) : (
                  <MobileOtpForm
                    mode="link"
                    resendCooldownSeconds={caps?.resendCooldownSeconds ?? 30}
                    onError={setErrorMsg}
                    onSuccess={handleVerifiedSuccess}
                  />
                )}

                <div className="rounded-xl border border-signal/30 bg-signal/5 p-3 text-[11px] text-foreground flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-signal mt-0.5" />
                  <span>
                    {lang === 'hi'
                      ? 'आपका मोबाइल नंबर पब्लिक जॉब पेज पर नहीं दिखाया जाता।'
                      : 'Your verified mobile number stays protected and is never exposed on public job listings.'}
                  </span>
                </div>

                <div className="pt-1 flex items-center justify-between text-xs text-muted-foreground border-t">
                  <Link href={employer ? '/contact' : '/'} className="hover:text-foreground inline-flex items-center gap-1">
                    {employer ? (lang === 'hi' ? 'संपर्क करें' : 'Contact us') : (lang === 'hi' ? 'होम' : 'Home')} <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Link href="/support" className="hover:text-foreground">
                    {t('navHelp')}
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t py-4 text-center text-xs text-muted-foreground px-4">
        <span>FleetWala &copy; 2026. Data protection conforms to Digital Personal Data Protection Act 2023.</span>
      </footer>
    </div>
  );
}
