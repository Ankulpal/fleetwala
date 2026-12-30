import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Shell } from "@/components/shell";
import { I18nProvider } from "@/lib/i18n";
import { PilotProvider } from "@/lib/store";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import * as E from "@/pages/employer";
import * as A from "@/pages/admin";
import * as M from "@/pages/management";
import "@/index.css";
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 0 } },
});
const routes = {
  "/employer": E.EmployerOverview,
  "/employer/jobs": E.EmployerJobs,
  "/employer/applicants": E.EmployerApplicants,
  "/employer/company": E.EmployerCompanyProfile,
  "/employer/candidates": E.EmployerCandidates,
  "/employer/messages": E.EmployerMessages,
  "/employer/team": E.EmployerTeam,
  "/employer/billing": E.EmployerBilling,
  "/employer/interviews": E.EmployerInterviews,
  "/employer/notifications": E.EmployerNotifications,
  "/admin": A.AdminOverview,
  "/admin/jobs": A.AdminJobs,
  "/admin/employers": A.AdminEmployers,
  "/admin/support": A.AdminSupport,
  "/admin/reports": A.AdminReports,
  "/admin/audit": A.AdminAudit,
  "/admin/seekers": M.AdminSeekers,
  "/admin/settings": M.AdminSettings,
};
function Preview() {
  const [loc] = useLocation();
  const Page = routes[loc];
  return Page ? (
    <Shell>
      <Page />
      <div style={{ marginBlock: 32, color: "#556789" }}>
        <Link href="/">Local demo · Switch workspace →</Link>
      </div>
    </Shell>
  ) : (
    <div className="fw">
      <div style={{ maxWidth: 520, margin: "auto", paddingTop: "20vh" }}>
        <section className="fw-panel fw-block">
          <h1 className="fw-brand">
            <b>FW</b>FleetWala
          </h1>
          <p style={{ margin: "24px 0" }}>
            Local demo with sample records. Changes stay in this browser.
          </p>
          <div className="fw-actions">
            <a className="fw-btn hot" href="/employer">
              Employer
            </a>
            <a className="fw-btn" href="/admin">
              Admin console
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <I18nProvider>
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <PilotProvider>
          <Preview />
          <Toaster />
        </PilotProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </I18nProvider>,
);
