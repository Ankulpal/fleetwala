// Local-only adapter for the dashboard walkthrough. No network client or real account.
import { useLocation } from "wouter";
const key = "fw.walkthrough.v2";
const iso = (ago = 0) => new Date(Date.now() - ago * 86400000).toISOString();
const uid = () => crypto.randomUUID();
const names = [
  "Rahul Verma",
  "Nisha Singh",
  "Arjun Patel",
  "Riya Jain",
  "Aman Khan",
  "Deepak Roy",
  "Kiran Rao",
  "Raj Gupta",
  "Simran Shah",
  "Aarti Pal",
  "Jay Singh",
  "Amit Joshi",
];
function seed() {
  const jobs = [
    "Delivery Partner",
    "Warehouse Associate",
    "Hub Executive",
    "Bike Courier",
    "Dispatch Supervisor",
  ].map((title, i) => ({
    id: "job" + i,
    title,
    company: "SwiftKart",
    employer_id: "swift",
    employer_status: "verified",
    city: ["Bhopal", "Indore", "Bhopal", "Gwalior", "Indore"][i],
    area: "City centre",
    category: "Delivery",
    min_salary: 18000,
    max_salary: 27000,
    openings: 5,
    experience: "Fresher",
    vehicle: "Bike",
    shift: "Day",
    description:
      "Deliver local orders from the distribution hub. Weekly payouts and flexible shifts.",
    status: i === 4 ? "pending" : "approved",
    expires_at: iso(-20),
    created_at: iso(i * 2),
  }));
  const workers = names.map((full_name, i) => ({
    id: "worker" + i,
    full_name,
    city: jobs[i % 3].city,
    category: jobs[i % 3].title,
    vehicle_type: "motorcycle",
    experience_band: i % 2 ? "fresher" : "1-3",
    account_state: "active",
    created_at: iso(i),
  }));
  const apps = workers.map((w, i) => ({
    id: "app" + i,
    job_id: jobs[i % 3].id,
    job_title: w.category,
    candidate_id: w.id,
    candidate_code: w.full_name,
    worker_summary: i % 2 ? "Fresher" : "2 years of experience",
    status: ["applied", "shortlisted", "interview_scheduled", "hired"][
      Math.floor(i / 3)
    ],
    created_at: iso([0, 1, 2, 0, 2, 6, 0, 1, 2, 1, 3, 5][i]),
    history: [],
  }));
  const interviews = apps
    .slice(6, 9)
    .map((a, i) => ({
      id: uid(),
      candidate_code: a.candidate_code,
      job_title: a.job_title,
      application_id: a.id,
      job_id: a.job_id,
      interview_mode: "phone",
      location_or_details: "Phone screening",
      status: "scheduled",
      created_at: iso(i),
      scheduled_at: new Date(
        Math.floor((Date.now() + 19800000) / 86400000) * 86400000 +
          (5 + 2.5 * i) * 3600000,
      ).toISOString(),
    }));
  const orgs = ["SwiftKart", "Roadline"].map((name, i) => ({
    id: i ? "road" : "swift",
    name,
    city: "Bhopal",
    kind: "Enterprise",
    status: i ? "unverified" : "verified",
    joined: iso(i * 2),
  }));
  return {
    members: [
      {
        user_id: "demo-employer",
        role: "owner",
        state: "active",
        employer_id: "swift",
      },
      {
        user_id: "demo-002",
        role: "recruiter",
        state: "active",
        employer_id: "swift",
      },
    ],
    jobs,
    workers,
    apps,
    interviews,
    orgs,
    name: "Priya Mehta",
    reports: [
      {
        id: uid(),
        status: "open",
        report_kind: "job",
        reason_code: "Joining fee requested",
        details: "A recruiter requested a joining fee.",
        created_at: iso(),
      },
    ],
    tickets: [
      {
        id: uid(),
        subject: "Application update",
        topic: "application",
        body: "Where can I see my application status?",
        status: "open",
        created_at: iso(),
      },
    ],
    audit: [],
    threads: [
      {
        id: uid(),
        participant: names[0],
        job_id: jobs[0].id,
        role: "Candidate",
        job_title: jobs[0].title,
        messages: [
          {
            id: uid(),
            text: "Can I join next Monday?",
            from: "them",
            at: iso(),
          },
        ],
      },
    ],
    notices: [
      {
        id: uid(),
        title: "New application",
        body: "Delivery Partner · Bhopal",
        at: iso(),
        read: false,
        href: "/employer/applicants",
      },
    ],
  };
}
let data = JSON.parse(localStorage.getItem(key) || "null") || seed();
function save(action, target, reason) {
  if (action)
    data.audit.unshift({
      id: uid(),
      actor: "Demo admin",
      action,
      target,
      reason,
      at: iso(),
    });
  localStorage.setItem(key, JSON.stringify(data));
  return { ok: true };
}
save();
const copy = (rows) => structuredClone(rows);
const row = (list, id) => list.find((r) => r.id === id);
export const SESSION_RESET_EVENT = "demo-reset",
  liveMode = true;
const session = { user: { id: "demo" } };
export const useSession = () => ({ session });
export function useAuth() {
  const [loc] = useLocation();
  const admin = loc.startsWith("/admin");
  const user = {
    id: admin ? "demo-admin" : "demo-employer",
    user_metadata: { full_name: admin ? "Ankul Pal" : data.name },
  };
  return {
    ready: true,
    user,
    session: { user },
    roleStatus: {
      isAdmin: admin,
      isEmployer: !admin,
      phoneVerified: true,
      employerOrg: admin ? null : { id: "swift", legal_name: "SwiftKart" },
    },
    refreshRole: async () => location.reload(),
    logout: () => location.assign("/"),
  };
}
export function getSupabase() {
  return {
    auth: {
      updateUser: async (input) => {
        data.name = input.data.full_name;
        return save();
      },
    },
    rpc: async (fn, p) => {
      if (fn === "manage_employer_team_member") {
        const m = data.members.find((m) => m.user_id === p.p_target_user_id);
        if (p.p_action === "set_role") m.role = p.p_role;
        else m.state = p.p_action === "activate" ? "active" : "removed";
        return save();
      }
      if (fn !== "admin_resolve_report") throw Error(fn);
      row(data.reports, p.p_report_id).status = p.p_status;
      return save("Report " + p.p_status, p.p_report_id);
    },
    from(table) {
      let rows = copy(
        {
          employer_memberships: data.members,
          payment_orders: [],
          workers: data.workers,
          job_applications: data.apps,
          user_reports: data.reports,
        }[table],
      );
      return {
        select() {
          return this;
        },
        order() {
          return this;
        },
        eq(k, v) {
          rows = rows.filter((w) => w[k] === v);
          return this;
        },
        in(k, values) {
          rows = rows.filter((w) => values.includes(w[k]));
          return this;
        },
        ilike(k, q) {
          rows = rows.filter((w) =>
            w[k].toLowerCase().includes(q.slice(1, -1).toLowerCase()),
          );
          return this;
        },
        gte(k, d) {
          rows = rows.filter((w) => w[k] >= d);
          return this;
        },
        range(start, end) {
          return { count: rows.length, data: rows.slice(start, end + 1) };
        },
        limit(n) {
          return this.range(0, n - 1);
        },
      };
    },
  };
}
export const getLiveAdminJobs = async () => copy(data.jobs),
  getLiveEmployerJobs = getLiveAdminJobs;
export const getLiveAdminEmployers = async () => copy(data.orgs);
export const getLiveAdminAuditLog = async () => copy(data.audit);
export const getLiveAdminSupportTickets = async () => copy(data.tickets);
export const checkIsLiveAdmin = async () => true;
export const getLiveEmployerOrg = async () => ({
  id: "swift",
  legal_name: "SwiftKart",
  employer_type: "Enterprise",
  verification_state: "verified",
  role: "owner",
});
export const getLiveEmployerApplicants = async () => copy(data.apps);
export const getLiveEmployerInterviews = async () => copy(data.interviews);
export const getLiveConversations = async () => copy(data.threads);
export const getLiveNotifications = async () => copy(data.notices);
export const getLiveWorkerProfile = async () => null;
export const isVerifiedMobileRequiredError = () => false;
export async function reviewLiveJob(id, approved, reason) {
  const j = row(data.jobs, id);
  Object.assign(j, {
    status: approved ? "approved" : "draft",
    moderation_note: reason,
  });
  return save(approved ? "Job approved" : "Job sent back", j.title, reason);
}
export async function adminSetLiveJobState(id, status, reason) {
  row(data.jobs, id).status = status;
  return save("Job " + status, id, reason);
}
export async function adminReviewLiveEmployer(id, status, reason) {
  row(data.orgs, id).status = status;
  return save("Employer " + status, id, reason);
}
export async function adminUpdateLiveSupportTicket(id, status) {
  row(data.tickets, id).status = status;
  return save("Ticket " + status, id);
}
export async function createLiveJobDraft(input) {
  const id = uid();
  data.jobs.unshift({
    ...input,
    id,
    company: "SwiftKart",
    employer_status: "verified",
    employer_id: "swift",
    status: "draft",
    created_at: iso(),
  });
  save();
  return { ok: true, data: { jobId: id } };
}
export async function updateLiveJobDraft(id, input) {
  Object.assign(row(data.jobs, id), input);
  return save();
}
export async function submitLiveJobDraft(id) {
  row(data.jobs, id).status = "pending";
  return save();
}
export async function updateLiveEmployerJobState(id, s) {
  row(data.jobs, id).status = {
    pause: "paused",
    resume: "approved",
    close: "closed",
  }[s];
  return save();
}
export async function setLiveApplicationStatus(id, status) {
  const a = row(data.apps, id);
  a.status = status;
  a.history.push({ status, at: iso() });
  return save();
}
export async function scheduleLiveInterview(p) {
  const a = row(data.apps, p.applicationId);
  data.interviews.unshift({
    id: uid(),
    application_id: a.id,
    candidate_code: a.candidate_code,
    job_title: a.job_title,
    job_id: a.job_id,
    scheduled_at: p.scheduledAt,
    created_at: iso(),
    interview_mode: p.mode,
    location_or_details: p.locationOrDetails,
    status: "scheduled",
  });
  return setLiveApplicationStatus(a.id, "interview_scheduled");
}
export async function updateLiveInterviewOutcome(id, status) {
  row(data.interviews, id).status = status;
  return save();
}
export async function sendLiveMessage(id, text) {
  row(data.threads, id).messages.push({
    id: uid(),
    text,
    at: iso(),
    from: "me",
  });
  return save();
}
export async function createLiveCandidateInvitation(id, job, message) {
  const w = row(data.workers, id),
    thread = {
      id: uid(),
      participant: w.full_name,
      job_id: job,
      job_title: w.category,
      role: "Candidate",
      messages: [],
    };
  data.threads.unshift(thread);
  return sendLiveMessage(thread.id, message);
}
export async function createLiveApplicationInvitation(id, msg) {
  const a = row(data.apps, id);
  return createLiveCandidateInvitation(a.candidate_id, a.job_id, msg);
}
export async function markAllLiveNotificationsRead() {
  data.notices.forEach((n) => (n.read = true));
  return save();
}
export async function markLiveNotificationRead(id) {
  row(data.notices, id).read = true;
  return save();
}
export async function discoverLiveCandidates(city, area) {
  return data.workers
    .map((w) => ({
      id: w.id,
      code: w.full_name,
      city: w.city,
      area: "City centre",
      experience: "Fresher",
      vehicle: "Bike",
      own_vehicle: true,
      available: true,
      languages: ["Hindi"],
      skills: ["Delivery"],
      category: "Delivery",
    }))
    .filter((w) => (!city || w.city === city) && (!area || w.area === area));
}

// Migration 036 local walkthrough adapter stubs (strictly isolated to demo:dashboards)
const notesStore = {};
const savedCandidatesStore = new Set();

export const fetchBillingStatus = async () => ({
  paymentsEnabled: false,
  mode: "free_access",
  checkoutEnabled: false,
  subscriptionsEnabled: false,
  invoicesEnabled: false,
  paidJobPostingRequired: false,
  automaticChargesEnabled: false,
  backgroundBillingEnabled: false,
  message: "Payments are disabled. All core hiring features are available free of charge during launch.",
});

export const fetchAuthCapabilities = async () => ({
  phoneAuthEnabled: false,
  mode: "disabled",
  otpLength: 6,
  resendCooldownSeconds: 30,
  paymentsEnabled: false,
});

export const getLiveRecruiterNotes = async () => ({ ...notesStore });
export const saveLiveRecruiterNote = async (appId, note) => {
  notesStore[appId] = note;
  return { ok: true };
};
export const getLiveSavedCandidates = async () => Array.from(savedCandidatesStore);
export const toggleLiveSavedCandidate = async (_orgId, workerId) => {
  if (savedCandidatesStore.has(workerId)) {
    savedCandidatesStore.delete(workerId);
    return { ok: true, data: false };
  }
  savedCandidatesStore.add(workerId);
  return { ok: true, data: true };
};
export const getLiveApplicantDocuments = async () => ({ ok: true, data: [] });
export const createPrivateDocumentSignedUrl = async () => ({
  ok: false,
  error: "Signed resume links are only available in connected Supabase environments.",
});
export const updateLiveEmployerProfile = async (params) => {
  if (data.orgs[0] && params.legalName) data.orgs[0].name = params.legalName;
  return save("Company profile updated", params.legalName || "SwiftKart");
};
export const createLiveTeamInvitation = async (_orgId, email, role) => {
  save("Team invited", email, role);
  return { ok: true, data: { invitationId: uid() } };
};
export const rescheduleLiveInterview = async (p) => {
  const iv = row(data.interviews, p.interviewId);
  if (iv) {
    iv.scheduled_at = p.scheduledAt;
    iv.status = "rescheduled";
    if (p.locationOrDetails) iv.location_or_details = p.locationOrDetails;
  }
  return save("Interview rescheduled", p.interviewId);
};
export const adminReplyLiveSupportTicket = async (ticketId, body, status) => {
  const t = row(data.tickets, ticketId);
  if (t && status) t.status = status;
  return save("Ticket reply", ticketId, body);
};
export const adminRestoreLiveJob = async (jobId, reason) => {
  const j = row(data.jobs, jobId);
  if (j) j.status = "approved";
  return save("Job restored", jobId, reason);
};
export const adminSetLiveAccountState = async (userId, state, reason) =>
  save("Account " + state, userId, reason);
export const createLiveTeamInviteLink = async (_orgId, email, role) => {
  const token = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("") + "0000000000000000";
  save("Team invite link", email, role);
  return {
    ok: true,
    data: {
      invitationId: uid(),
      inviteToken: token,
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    },
  };
};
export const acceptLiveTeamInvite = async () => ({
  ok: true,
  data: { employerId: "swift", employerName: "SwiftKart", role: "recruiter" },
});
export const revokeLiveTeamInvite = async (id) => save("Revoke invite", id);
export const submitLiveAccountDeletionRequest = async (_identifier, _role, _reason) => ({
  ok: true,
  data: { referenceCode: "FW-DEL-LOCAL01", status: "received", verifiedSession: false },
});
export const executeSelfAccountDeletion = async () => ({
  ok: true,
  data: { referenceCode: "FW-DEL-LOCAL02", status: "completed" },
});
