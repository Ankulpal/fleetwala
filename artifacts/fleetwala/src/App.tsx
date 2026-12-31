import { ADMIN_BASE, adminPath, isRetiredAdminPath } from '@/lib/routes';
import { type ReactNode, Suspense, lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, useLocation, Router as WouterRouter, Redirect } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CardSkeleton } from '@/components/common';
import NotFound from '@/pages/not-found';
import { Shell } from '@/components/shell';
import { I18nProvider } from '@/lib/i18n';
import { PilotProvider } from '@/lib/store';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/components/brand-logo';
import { COMPANY_SETUP, employerDestination, isEmployerFlow } from '@/lib/employer-setup';
import { gate, liveMode, releaseMisconfigured } from '@/lib/supabase';

import { ProtectedAdminRoute, ProtectedEmployerRoute, ProtectedWorkerRoute } from '@/components/route-guards';
import { FindJobs, JobDetail, SavedJobs, WorkerHome } from '@/pages/worker-jobs';
import { LiveSetup, PreproductionRestricted, Welcome, Legal } from '@/pages/public';

const Applications = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Applications })));
const Interviews = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Interviews })));
const Messages = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Messages })));
const Notifications = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Notifications })));
const Profile = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Profile })));
const SettingsPage = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.SettingsPage })));
const Support = lazy(() => import('@/pages/worker-more').then((m) => ({ default: m.Support })));

const EmployerOverview = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerOverview })));
const EmployerJobs = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerJobs })));
const EmployerApplicants = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerApplicants })));
const EmployerCandidates = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerCandidates })));
const EmployerInterviews = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerInterviews })));
const EmployerNotifications = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerNotifications })));
const EmployerCompanyProfile = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerCompanyProfile })));
const EmployerBilling = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerBilling })));
const EmployerTeam = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerTeam })));
const EmployerMessages = lazy(() => import('@/pages/employer').then((m) => ({ default: m.EmployerMessages })));

const AdminOverview = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminOverview })));
const AdminJobs = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminJobs })));
const AdminEmployers = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminEmployers })));
const AdminReports = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminReports })));
const AdminAudit = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminAudit })));
const AdminSupport = lazy(() => import('@/pages/admin').then((m) => ({ default: m.AdminSupport })));
const AdminSeekers = lazy(() => import('@/pages/management').then((m) => ({ default: m.AdminSeekers })));
const AdminSettings = lazy(() => import('@/pages/management').then((m) => ({ default: m.AdminSettings })));

const PrivacyPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.TermsPage })));
const RefundPolicyPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.RefundPolicyPage })));
const DeleteAccountPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.DeleteAccountPage })));
const CommunityGuidelinesPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.CommunityGuidelinesPage })));
const SupportPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.SupportPage })));
const HelpPage = lazy(() => import('@/pages/legal').then((m) => ({ default: m.HelpPage })));
const DownloadPage = lazy(() => import('@/pages/download').then((m) => ({ default: m.DownloadPage })));
const HomePage = lazy(() => import('@/pages/home').then((m) => ({ default: m.HomePage })));
const InviteAcceptPage = lazy(() => import('@/pages/auth/invite').then((m) => ({ default: m.InviteAcceptPage })));

const FirstLaunch = lazy(() => import('@/launch/FirstLaunch'));
const LoginPage = lazy(() => import('@/pages/auth/login').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('@/pages/auth/signup').then((m) => ({ default: m.SignupPage })));
const VerifyEmailPage = lazy(() => import('@/pages/auth/verify-email').then((m) => ({ default: m.VerifyEmailPage })));
const VerifyMobilePage = lazy(() => import('@/pages/auth/verify-mobile').then((m) => ({ default: m.VerifyMobilePage })));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/forgot-password').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/auth/reset-password').then((m) => ({ default: m.ResetPasswordPage })));
const AuthCallbackPage = lazy(() => import('@/pages/auth/callback').then((m) => ({ default: m.AuthCallbackPage })));

const WorkerOnboardingPage = lazy(() => import('@/pages/onboarding/worker-onboarding').then((m) => ({ default: m.WorkerOnboardingPage })));
const EmployerOnboardingPage = lazy(() => import('@/pages/onboarding/employer-onboarding').then((m) => ({ default: m.EmployerOnboardingPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30000,
    },
  },
});

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl p-4 grid gap-4 md:grid-cols-2">
      <CardSkeleton />
      <CardSkeleton />
    </div>
  );
}

function isPublic(loc: string) {
  return (
    loc === '/' ||
    loc === '/download' ||
    loc === '/login' ||
    loc === '/signup' ||
    loc === '/verify-email' ||
    loc === '/verify-mobile' ||
    loc === '/forgot-password' ||
    loc === '/reset-password' ||
    loc === '/auth/callback' ||
    loc.startsWith('/invite/') ||
    loc === '/onboarding/employer' ||
    loc === '/privacy' ||
    loc === '/terms' ||
    loc === '/refund-policy' ||
    loc === '/delete-account' ||
    loc === '/community-guidelines' ||
    loc === '/support' ||
    loc === '/contact' ||
    loc === '/help' ||
    loc === '/faq' ||
    loc.startsWith('/legal')
  );
}

function isLegacyWorkerWebRoute(loc: string) {
  return (
    loc === '/welcome' ||
    loc === '/first-launch' ||
    loc === '/worker' ||
    loc === '/jobs' ||
    loc.startsWith('/jobs/') ||
    loc === '/saved' ||
    loc === '/applications' ||
    loc === '/interviews' ||
    loc === '/messages' ||
    loc === '/notifications' ||
    loc === '/profile' ||
    loc === '/settings' ||
    loc === '/onboarding/worker'
  );
}

function isIndexablePublicRoute(loc: string) {
  return (
    loc === '/' ||
    loc === '/download' ||
    loc === '/privacy' ||
    loc === '/terms' ||
    loc === '/refund-policy' ||
    loc === '/delete-account' ||
    loc === '/community-guidelines' ||
    loc === '/support' ||
    loc === '/help' ||
    loc === '/faq' ||
    loc.startsWith('/legal')
  );
}

function RoleResolutionRetry({ onRetry, onSignOut }: { onRetry: () => void; onSignOut: () => void }) {
  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full rounded-2xl border bg-card p-6 text-center space-y-4 shadow-sm" data-testid="panel-role-retry">
        <h1 className="text-xl font-bold text-foreground">Account check paused / खाता जाँच रुकी हुई है</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          We could not confirm your account role right now. Your session is safe — retry below instead of creating a new account.
          <br />
          हम अभी आपके खाते की भूमिका की पुष्टि नहीं कर सके। नया खाता न बनाएं — नीचे फिर से कोशिश करें।
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            data-testid="button-retry-role"
          >
            Try again / फिर से कोशिश करें
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-semibold hover:bg-muted"
          >
            Sign out
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Need help? <a href={SUPPORT_MAILTO} className="underline font-semibold">{SUPPORT_EMAIL}</a>
        </p>
      </div>
    </div>
  );
}

function RootIndexRoute() {
  const { ready, roleResolved, session, roleStatus } = useAuth();
  if (ready && roleResolved && session && roleStatus.isAdmin) {
    return <Redirect to={ADMIN_BASE} />;
  }
  if (ready && roleResolved && session && liveMode && isEmployerFlow(roleStatus, session.user)) {
    return <Redirect to={employerDestination(roleStatus)} replace />;
  }
  if (ready && roleResolved && session && (roleStatus.isEmployer || roleStatus.employerOrg)) {
    return <Redirect to="/employer" />;
  }
  return <HomePage />;
}

function Router() {
  const [loc] = useLocation();
  const { ready: authReady, roleResolved, roleError, refreshRole, session, roleStatus, logout } = useAuth();
  useEffect(() => {
    const titles: Record<string, string> = {
      '/download': 'Download FleetWala Android App (Pilot)',
      '/': 'Direct Logistics Hiring in India — Delivery, Warehouse & Driver Jobs',
      '/employer': 'Hiring overview', '/employer/jobs': 'Manage jobs',
      '/employer/applicants': 'Applicants', '/employer/candidates': 'Candidate discovery',
      '/employer/interviews': 'Employer interviews', '/employer/notifications': 'Employer notifications',
      '/employer/company': 'Company profile',
      '/employer/billing': 'Billing policy', '/employer/team': 'Employer team',
      '/employer/messages': 'Employer messages',
      [adminPath('seekers')]: 'Job seekers',
      [adminPath('settings')]: 'Operations settings',
      [ADMIN_BASE]: 'Platform overview',
      [adminPath('jobs')]: 'Job moderation',
      [adminPath('employers')]: 'Employer verification',
      [adminPath('reports')]: 'Safety reports',
      [adminPath('audit')]: 'Audit log',
      [adminPath('support')]: 'Support queue',
      '/login': 'Employer & Admin sign in', '/signup': 'Employer registration',
      '/verify-email': 'Verify your email', '/verify-mobile': 'Verify your mobile number', '/forgot-password': 'Reset password',
      '/reset-password': 'Set new password', '/auth/callback': 'Signing in',
      '/onboarding/employer': 'Employer setup',
      '/terms': 'Terms of service', '/privacy': 'Privacy policy',
      '/refund-policy': 'Refund & free-access policy',
      '/delete-account': 'Account & data deletion',
      '/community-guidelines': 'Community guidelines & safety',
      '/support': 'Help, grievance and safety',
      '/contact': 'Contact support', '/help': 'Help center', '/faq': 'Frequently asked questions',
      '/legal/terms': 'Terms of service', '/legal/privacy': 'Privacy policy',
    };
    const title = `${titles[loc] ?? (loc.startsWith('/invite/') ? 'Accept team invitation' : 'FleetWala')} · FleetWala`;
    document.title = title;
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[name="description"]')?.setAttribute(
      'content', `${titles[loc] ?? 'FleetWala'} — India's delivery, warehouse & driver hiring marketplace.`,
    );
    document.querySelector('meta[name="robots"]')?.setAttribute(
      'content', isIndexablePublicRoute(loc) ? 'index, follow' : 'noindex, nofollow',
    );
    const canonicalPath = isIndexablePublicRoute(loc) ? (loc === '/' ? '/' : loc) : '/';
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `https://fleetwala.app${canonicalPath}`;
  }, [loc]);

  // Retired legacy /admin path returns neutral 404 without revealing the new console URL
  if (isRetiredAdminPath(loc)) {
    return <NotFound />;
  }

  // Disable job-seeker browser UI and redirect legacy worker routes to the public Android /download page
  if (isLegacyWorkerWebRoute(loc)) {
    return <Redirect to="/download" />;
  }

  const isLegalOrSupport =
    loc === '/' ||
    loc === '/download' ||
    loc === '/privacy' ||
    loc === '/terms' ||
    loc === '/refund-policy' ||
    loc === '/delete-account' ||
    loc === '/community-guidelines' ||
    loc === '/support' ||
    loc === '/contact' ||
    loc === '/help' ||
    loc === '/faq' ||
    loc.startsWith('/legal');

  if (
    authReady &&
    session &&
    !roleResolved &&
    roleError &&
    !isLegalOrSupport &&
    loc !== '/auth/callback'
  ) {
    return <RoleResolutionRetry onRetry={() => void refreshRole()} onSignOut={logout} />;
  }

  if (
    authReady &&
    session &&
    roleResolved &&
    !roleStatus.isAdmin &&
    !roleStatus.preproductionAuthorized &&
    !isLegalOrSupport &&
    loc !== '/auth/callback'
  ) {
    return <PreproductionRestricted onSignOut={logout} />;
  }

  // Route email confirmation, OAuth returns and direct URLs before mounting Shell.
  const companySetup = loc === COMPANY_SETUP;
  if (liveMode && (companySetup || loc === '/employer' || loc.startsWith('/employer/'))) {
    if (!authReady || (session && !roleResolved)) return <RouteFallback />;
    if (!session && companySetup) return <Redirect to="/login?next=%2Fonboarding%2Femployer" replace />;
    if (session && !roleStatus.isAdmin) {
      if (isEmployerFlow(roleStatus, session.user)) {
        const target = employerDestination(roleStatus, loc);
        // The registration page finishes any in-flight profile write before leaving.
        if (target !== loc && !(companySetup && roleStatus.phoneVerified && roleStatus.employerOrg)) {
          return <Redirect to={target} replace />;
        }
      } else if (companySetup) {
        return <Redirect to="/download" replace />;
      }
    }
  }

  if (isPublic(loc)) {
    return (
      <RoutedErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Switch>
            <Route path="/" component={RootIndexRoute} />
            <Route path="/download" component={DownloadPage} />
            <Route path="/login" component={LoginPage} />
            <Route path="/signup" component={SignupPage} />
            <Route path="/verify-email" component={VerifyEmailPage} />
            <Route path="/verify-mobile" component={VerifyMobilePage} />
            <Route path="/forgot-password" component={ForgotPasswordPage} />
            <Route path="/reset-password" component={ResetPasswordPage} />
            <Route path="/auth/callback" component={AuthCallbackPage} />
            <Route path="/invite/:token" component={InviteAcceptPage} />
            <Route path="/onboarding/employer" component={EmployerOnboardingPage} />
            <Route path="/privacy" component={PrivacyPage} />
            <Route path="/terms" component={TermsPage} />
            <Route path="/refund-policy" component={RefundPolicyPage} />
            <Route path="/delete-account" component={DeleteAccountPage} />
            <Route path="/community-guidelines" component={CommunityGuidelinesPage} />
            <Route path="/support" component={SupportPage} />
            <Route path="/contact" component={SupportPage} />
            <Route path="/help" component={HelpPage} />
            <Route path="/faq" component={HelpPage} />
            <Route path="/legal/privacy" component={PrivacyPage} />
            <Route path="/legal/terms" component={TermsPage} />
            <Route path="/legal/:doc" component={Legal} />
            <Route component={NotFound} />
          </Switch>
        </Suspense>
      </RoutedErrorBoundary>
    );
  }

  if (gate.blocked || releaseMisconfigured) return <LiveSetup />;

  return (
    <Shell>
      <RoutedErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Switch>
            <Route path="/" component={RootIndexRoute} />
            <Route path="/worker">
              <ProtectedWorkerRoute><WorkerHome /></ProtectedWorkerRoute>
            </Route>
            <Route path="/jobs" component={FindJobs} />
            <Route path="/jobs/:id" component={JobDetail} />

            {/* Protected Worker Routes */}
            <Route path="/saved">
              <ProtectedWorkerRoute><SavedJobs /></ProtectedWorkerRoute>
            </Route>
            <Route path="/applications">
              <ProtectedWorkerRoute><Applications /></ProtectedWorkerRoute>
            </Route>
            <Route path="/interviews">
              <ProtectedWorkerRoute><Interviews /></ProtectedWorkerRoute>
            </Route>
            <Route path="/messages">
              <ProtectedWorkerRoute><Messages /></ProtectedWorkerRoute>
            </Route>
            <Route path="/notifications">
              <ProtectedWorkerRoute><Notifications /></ProtectedWorkerRoute>
            </Route>
            <Route path="/profile">
              <ProtectedWorkerRoute><Profile /></ProtectedWorkerRoute>
            </Route>
            <Route path="/settings">
              <ProtectedWorkerRoute><SettingsPage /></ProtectedWorkerRoute>
            </Route>

            {/* Protected Employer Routes */}
            <Route path="/employer">
              <ProtectedEmployerRoute><EmployerOverview /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/jobs">
              <ProtectedEmployerRoute><EmployerJobs /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/applicants">
              <ProtectedEmployerRoute><EmployerApplicants /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/candidates">
              <ProtectedEmployerRoute><EmployerCandidates /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/billing">
              <ProtectedEmployerRoute><EmployerBilling /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/team">
              <ProtectedEmployerRoute><EmployerTeam /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/messages">
              <ProtectedEmployerRoute><EmployerMessages /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/interviews">
              <ProtectedEmployerRoute><EmployerInterviews /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/notifications">
              <ProtectedEmployerRoute><EmployerNotifications /></ProtectedEmployerRoute>
            </Route>
            <Route path="/employer/company">
              <ProtectedEmployerRoute><EmployerCompanyProfile /></ProtectedEmployerRoute>
            </Route>

            {/* Protected Operations Console Routes (Migrated from retired /admin) */}
            <Route path={adminPath('seekers')}><ProtectedAdminRoute><AdminSeekers /></ProtectedAdminRoute></Route>
            <Route path={adminPath('settings')}><ProtectedAdminRoute><AdminSettings /></ProtectedAdminRoute></Route>
            <Route path={ADMIN_BASE}>
              <ProtectedAdminRoute><AdminOverview /></ProtectedAdminRoute>
            </Route>
            <Route path={adminPath('jobs')}>
              <ProtectedAdminRoute><AdminJobs /></ProtectedAdminRoute>
            </Route>
            <Route path={adminPath('employers')}>
              <ProtectedAdminRoute><AdminEmployers /></ProtectedAdminRoute>
            </Route>
            <Route path={adminPath('reports')}>
              <ProtectedAdminRoute><AdminReports /></ProtectedAdminRoute>
            </Route>
            <Route path={adminPath('audit')}>
              <ProtectedAdminRoute><AdminAudit /></ProtectedAdminRoute>
            </Route>
            <Route path={adminPath('support')}>
              <ProtectedAdminRoute><AdminSupport /></ProtectedAdminRoute>
            </Route>

            <Route component={NotFound} />
          </Switch>
        </Suspense>
      </RoutedErrorBoundary>
    </Shell>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <PilotProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <AuthProvider>
                <Router />
                <Toaster />
              </AuthProvider>
            </WouterRouter>
          </PilotProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </I18nProvider>
  );
}

export default App;
