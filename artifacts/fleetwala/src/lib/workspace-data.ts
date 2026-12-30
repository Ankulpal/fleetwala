import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./auth-context";
import { getSupabase } from "./supabase";
import { ADMIN_BASE, adminPath } from "./routes";
import {
  getLiveAdminJobs,
  getLiveAdminEmployers,
  getLiveAdminSupportTickets,
  getLiveEmployerOrg,
  getLiveEmployerJobs,
  getLiveEmployerApplicants,
  getLiveEmployerInterviews,
} from "./repo";

export const day = 86400000;
export function dayIndex(at: string | number = Date.now()) {
  return Math.floor((new Date(at).getTime() + 19800000) / day);
}
export const hired = (status: string) => ["hired", "joined"].includes(status);
export const shortlisted = (status: string) =>
  hired(status) ||
  ["shortlisted", "interview_scheduled", "selected"].includes(status);
export const active = (job: { status: string; expires_at: string }) =>
  job.status === "approved" &&
  (!job.expires_at || Date.parse(job.expires_at) > Date.now());

export type Seeker = {
  id: string;
  full_name: string | null;
  city: string | null;
  category: string | null;
  account_state: string;
  experience_band: string | null;
  vehicle_type: string | null;
  created_at: string;
};
export type Report = {
  id: string;
  reason_code: string;
  status: string;
  created_at: string;
  report_kind: string;
};
type Activity = { created_at: string; status: string };
export async function adminData() {
  const db = getSupabase();
  if (!db) throw Error("No connection");
  const [jobs, orgs, tickets, seekers, reports] = await Promise.all([
    getLiveAdminJobs(),
    getLiveAdminEmployers(),
    getLiveAdminSupportTickets(),
    db
      .from("workers")
      .select(
        "id,full_name,city,category,account_state,experience_band,vehicle_type,created_at",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .limit(25),
    db
      .from("user_reports")
      .select("id,report_kind,reason_code,status,created_at", {
        count: "exact",
      })
      .in("status", ["open", "in_progress"])
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  if (!jobs || !orgs || !tickets || seekers.error || reports.error)
    throw Error("Workspace unavailable");
  const apps: Activity[] = [];
  const from = new Date((dayIndex() - 29) * day - 19800000).toISOString();
  for (let i = 0; ; i += 1000) {
    const page = await db
      .from("job_applications")
      .select("created_at,status")
      .gte("created_at", from)
      .order("id")
      .range(i, i + 999);
    if (page.error) throw page.error;
    apps.push(...page.data);
    if (page.data.length < 1000) break;
  }
  const pending = jobs.filter((j) => j.status === "pending"),
    checks = orgs.filter((o) => o.status === "unverified"),
    verifiedOrgs = orgs.filter((o) => o.status === "verified"),
    support = tickets.filter((t) => !["closed", "resolved"].includes(t.status)),
    hiresCount = apps.filter((a) => hired(a.status)).length;
  const cityCounts = new Map<string, { city: string; jobs: number; activeJobs: number }>();
  for (const j of jobs) {
    const key = j.city || "Other";
    const entry = cityCounts.get(key) ?? { city: key, jobs: 0, activeJobs: 0 };
    entry.jobs += 1;
    if (active(j)) entry.activeJobs += 1;
    cityCounts.set(key, entry);
  }
  const cityAnalytics = Array.from(cityCounts.values()).sort((a, b) => b.jobs - a.jobs).slice(0, 8);
  return {
    jobs,
    orgs,
    verifiedOrgsCount: verifiedOrgs.length,
    apps,
    hiresCount,
    cityAnalytics,
    seekers: seekers.data as Seeker[],
    total: seekers.count ?? 0,
    reports: reports.data as Report[],
    pending,
    checks,
    support,
    counts: {
      jobs: pending.length,
      employers: checks.length,
      support: support.length,
      reports: reports.count ?? 0,
    },
  };
}
export type AdminData = Awaited<ReturnType<typeof adminData>>;
export function useAdminData() {
  const { roleStatus, user } = useAuth();
  return useQuery({
    queryKey: ["admin-dashboard", user?.id],
    enabled: !!user && roleStatus.isAdmin,
    queryFn: adminData,
    staleTime: 60_000,
    retry: 1,
  });
}
export function useEmployerOrgQuery(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["employer-org", user?.id],
    enabled: enabled && !!user,
    queryFn: getLiveEmployerOrg,
    staleTime: 60_000,
    retry: 1,
  });
}
export function useEmployerJobsQuery(orgId: string | undefined, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["employer-jobs", user?.id, orgId],
    enabled: enabled && !!user && !!orgId,
    queryFn: async () => (await getLiveEmployerJobs(orgId)) ?? [],
    staleTime: 60_000,
    retry: 1,
  });
}
export function useEmployerApplicantsQuery(orgId: string | undefined, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["employer-applicants", user?.id, orgId],
    enabled: enabled && !!user && !!orgId,
    queryFn: async () => (await getLiveEmployerApplicants(orgId)) ?? [],
    staleTime: 60_000,
    retry: 1,
  });
}
export function useEmployerInterviewsQuery(orgId: string | undefined, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["employer-interviews", user?.id, orgId],
    enabled: enabled && !!user && !!orgId,
    queryFn: async () => (await getLiveEmployerInterviews(orgId)) ?? [],
    staleTime: 60_000,
    retry: 1,
  });
}
export function useSearchIndex(role: "employer" | "admin") {
  const { roleStatus } = useAuth();
  const org = roleStatus.employerOrg?.id;
  const { data } = useAdminData();
  const empJobs = useEmployerJobsQuery(org, role === "employer");
  const empApps = useEmployerApplicantsQuery(org, role === "employer");
  const rows: [string, string][] = [];
  for (const j of (role === "admin" ? data?.jobs : empJobs.data) ?? [])
    rows.push([
      j.title + " · " + j.company + " · " + j.city,
      role === "admin" ? adminPath("jobs?id=" + j.id) : "/employer/jobs?id=" + j.id,
    ]);
  if (role === "admin" && data) {
    for (const w of data.seekers)
      rows.push([w.full_name || "Job seeker", adminPath("seekers?id=" + w.id)]);
    for (const o of data.orgs)
      rows.push([o.name, adminPath("employers?id=" + o.id)]);
  } else
    for (const a of empApps.data ?? [])
      rows.push([
        a.candidate_code + " · " + a.job_title,
        "/employer/applicants?job=" + a.job_id + "&id=" + a.id,
      ]);
  return {
    searchItems: rows,
    counts: data?.counts,
    priority: data?.reports[0]?.reason_code?.replaceAll("_", " "),
  };
}
export { ADMIN_BASE };
