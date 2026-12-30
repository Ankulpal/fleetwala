import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  Users,
  Check,
  Bell,
  Building2,
  MessageSquare,
  ChevronRight,
  Plus,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  active,
  day,
  dayIndex,
  hired,
  shortlisted,
  type AdminData,
} from "@/lib/workspace-data";
import type { Application, Interview, Job } from "@/lib/types";
import { ago, initials } from "@/lib/format";
import { adminPath } from "@/lib/routes";
import { Icon } from "./workspace";

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="fw-heading">
      <div>
        <h1 data-testid="text-page-title">{title}</h1>
        <p>{description}</p>
      </div>
      <div className="fw-actions">{children}</div>
    </div>
  );
}
function Period({
  days,
  change,
}: {
  days: number;
  change: (days: number) => void;
}) {
  return (
    <select
      aria-label="Reporting period"
      className="fw-btn"
      value={days}
      onChange={(e) => change(Number(e.target.value))}
    >
      {[7, 14, 30].map((d) => (
        <option key={d} value={d}>
          Last {d} days
        </option>
      ))}
    </select>
  );
}
const colors = ["gold", "indigo", "violet", "green"];
function StatCard({
  i,
  title,
  value,
  href,
  dates,
  admin,
  detail,
}: {
  i: number;
  title: string;
  value: number;
  href: string;
  dates?: string[];
  admin?: boolean;
  detail?: string;
}) {
  const Glyph = (
    admin
      ? [BriefcaseBusiness, Users, Building2, Bell]
      : [BriefcaseBusiness, Users, CalendarDays, Check]
  )[i];
  const values = Array.from(
    { length: 7 },
    (_, k) =>
      dates?.filter((d) => dayIndex(d) === dayIndex() - 6 + k).length ?? 0,
  );
  const stroke = ["#f6ac00", "#4354ed", "#913beb", "#00836b"][i];
  const points = values
    .map((n, k) => k * 16 + "," + (37 - (34 * n) / Math.max(1, ...values)))
    .join(" ");
  const tone = (admin ? ["gold", "indigo", "green", "rose"] : colors)[i];
  return (
    <Link className="fw-panel fw-stat" href={href}>
      <div className="fw-stat-title">
        <span className={"fw-icon " + tone}>
          <Glyph size={18} />
        </span>
        {title}
        {admin && <ArrowUpRight size={20} />}
      </div>
      <div className="fw-row">
        <strong>{value.toLocaleString("en-IN")}</strong>
        {admin && detail && (
          <span className={"fw-tag " + (i === 3 ? "rose" : "green")}>
            {detail}
          </span>
        )}
      </div>
      {!admin && (
        <>
          <small>+{values.reduce((x, y) => x + y, 0)} this week</small>
          <svg
            aria-hidden="true"
            className="fw-trend"
            viewBox="0 0 96 42"
            preserveAspectRatio="none"
          >
            <polygon
              points={"0,42 " + points + " 96,42"}
              fill={stroke}
              opacity=".12"
            />
            <polyline
              points={points}
              fill="none"
              stroke={stroke}
              strokeWidth="2.4"
            />
          </svg>
        </>
      )}
    </Link>
  );
}
function ActivityChart({
  apps,
  days,
  admin = false,
  children,
}: {
  apps: { created_at: string; status: string }[];
  days: number;
  admin?: boolean;
  children?: ReactNode;
}) {
  const secondary = admin ? "Hires" : "Shortlisted";
  const rows = Array.from({ length: days }, (_, i) => {
    const index = dayIndex() - days + 1 + i;
    const group = apps.filter((a) => dayIndex(a.created_at) === index);
    const label = new Date(index * day).toLocaleDateString(
      "en-IN",
      days === 7
        ? { weekday: "short", timeZone: "UTC" }
        : { day: "numeric", month: "short", timeZone: "UTC" },
    );
    return {
      label,
      Applications: group.length,
      [secondary]: group.filter((a) =>
        admin ? hired(a.status) : shortlisted(a.status),
      ).length,
    };
  });
  const axis = [
    <CartesianGrid key="grid" vertical={false} stroke="#e6ecf6" />,
    <XAxis
      key="x"
      dataKey="label"
      stroke="#566b90"
      axisLine={false}
      tickLine={false}
      tickMargin={10}
      minTickGap={16}
    />,
    <YAxis
      key="y"
      width={38}
      allowDecimals={false}
      axisLine={false}
      tickLine={false}
      stroke="#566b90"
    />,
    <Tooltip key="tip" />,
  ];
  return (
    <section className="fw-panel fw-block">
      <div className="fw-row">
        <h2>{admin ? "Hiring activity" : "Application trends"}</h2>
        {children}
      </div>
      <div className="fw-legend">
        <span>Applications</span>
        <span>{secondary}</span>
      </div>
      <div
        className="fw-chart"
        aria-label={
          "Applications by submission date and current " +
          secondary.toLowerCase()
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          {admin ? (
            <BarChart data={rows} margin={{ bottom: 8, right: 12 }}>
              {axis}
              <Bar
                dataKey="Applications"
                isAnimationActive={false}
                fill="#726ce0"
                radius={[5, 5, 0, 0]}
                maxBarSize={24}
              />
              <Bar
                dataKey={secondary}
                isAnimationActive={false}
                fill="#ffce36"
                radius={[5, 5, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          ) : (
            <AreaChart data={rows} margin={{ bottom: 8, right: 16 }}>
              {axis}
              <defs>
                <linearGradient id="appFade" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#4352da" stopOpacity=".24" />
                  <stop offset="100%" stopColor="#4352da" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="Applications"
                isAnimationActive={false}
                stroke="#3e50dd"
                fill="url(#appFade)"
                strokeWidth={3}
              />
              <Area
                type="monotone"
                dataKey={secondary}
                isAnimationActive={false}
                stroke="#f6ac00"
                fill="none"
                strokeWidth={2.5}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
function downloadReport(jobs: Job[], apps: Application[], days: number) {
  const csv = [
    ["Job title", "Location", "Status", "Applications", "Shortlisted", "Hired"],
    ...jobs.map((j) => {
      const a = apps.filter(
        (x) => x.job_id === j.id && dayIndex(x.created_at) > dayIndex() - days,
      );
      return [
        j.title,
        j.city,
        j.status,
        a.length,
        a.filter((x) => shortlisted(x.status)).length,
        a.filter((x) => hired(x.status)).length,
      ];
    }),
  ]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^(?=\s*[=+@-])/, "'")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "FleetWala-hiring-" + days + "-days.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function HiringOverview({
  jobs,
  apps,
  interviews,
  firstName,
}: {
  jobs: Job[];
  apps: Application[];
  interviews: Interview[];
  firstName: string;
}) {
  const [days, setDays] = useState(7);
  const hour =
    (new Date().getUTCHours() +
      5 +
      (new Date().getUTCMinutes() >= 30 ? 1 : 0)) %
    24;
  const meetings = interviews
    .filter(
      (i) =>
        ["scheduled", "accepted", "rescheduled"].includes(i.status) &&
        dayIndex(i.scheduled_at) === dayIndex(),
    )
    .sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
  const fresh = apps.filter((a) => a.status === "applied").length;
  const stats = [
    jobs.filter(active),
    apps,
    interviews,
    apps.filter((a) => hired(a.status)),
  ];
  return (
    <>
      <Heading
        title={
          firstName
            ? "Good " +
              (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening") +
              ", " +
              firstName
            : "Hiring overview"
        }
        description={
          "You have " +
          fresh +
          " new application" +
          (fresh === 1 ? "" : "s") +
          " to review and " +
          meetings.length +
          " interview" +
          (meetings.length === 1 ? "" : "s") +
          " today."
        }
      >
        <button
          className="fw-btn"
          onClick={() => downloadReport(jobs, apps, days)}
        >
          <Icon name="Chart" />
          Hiring report
        </button>
        <Link className="fw-btn hot" href="/employer/jobs?new=1">
          <Plus size={20} /> Post a job
        </Link>
      </Heading>
      <div className="fw-stats">
        {["Active jobs", "Applicants", "Interviews", "Hired"].map(
          (title, i) => (
            <StatCard
              key={title}
              i={i}
              title={title}
              value={stats[i].length}
              dates={stats[i].map((row) =>
                i === 3 && "history" in row
                  ? row.history.find((h) => hired(h.status))?.at ||
                    row.created_at
                  : row.created_at,
              )}
              href={
                "/employer/" +
                ["jobs", "applicants", "interviews", "applicants"][i]
              }
            />
          ),
        )}
      </div>
      <div className="fw-middle">
        <ActivityChart apps={apps} days={days}>
          <Period days={days} change={setDays} />
        </ActivityChart>
        <section className="fw-panel fw-block">
          <div className="fw-row">
            <h2>Today’s interviews</h2>
            <Link className="fw-link" href="/employer/interviews">
              View all
            </Link>
          </div>
          {meetings.slice(0, 3).map((m, i) => (
            <Link
              className="fw-list meeting"
              href="/employer/interviews"
              key={m.id}
            >
              <span className={"fw-avatar " + ["indigo", "gold", "green"][i]}>
                {initials(m.candidate_code || "Candidate")}
              </span>
              <span>
                {m.candidate_code || "Candidate"}
                <small>{m.job_title}</small>
              </span>
              {new Date(m.scheduled_at).toLocaleTimeString("en-IN", {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Link>
          ))}
          {!meetings.length && (
            <div className="fw-empty">
              No interviews scheduled today.
              <br />
              <Link className="fw-link" href="/employer/applicants">
                Review applicants →
              </Link>
            </div>
          )}
        </section>
      </div>
      <div className="fw-row mb-3">
        <h2>Recent job posts</h2>
        <Link className="fw-link" href="/employer/jobs">
          View all jobs  →
        </Link>
      </div>
      <div className="fw-panel fw-table">
        <table>
          <thead>
            <tr>
              {[
                "Job title",
                "Location",
                "Applicants",
                "Shortlisted",
                "Status",
                "",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jobs.slice(0, 2).map((j) => {
              const group = apps.filter((a) => a.job_id === j.id);
              return (
                <tr key={j.id}>
                  <td>
                    <Link href={"/employer/jobs?id=" + j.id}>{j.title}</Link>
                  </td>
                  <td>{j.city}</td>
                  <td>{group.length}</td>
                  <td>{group.filter((a) => shortlisted(a.status)).length}</td>
                  <td>
                    <span
                      className={"fw-tag " + (active(j) ? "green" : "gold")}
                    >
                      {active(j)
                        ? "Live"
                        : j.status === "approved"
                          ? "Expired"
                          : j.status}
                    </span>
                  </td>
                  <td>
                    <Link
                      aria-label={"Applicants for " + j.title}
                      href={"/employer/applicants?job=" + j.id}
                    >
                      <ChevronRight size={17} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!jobs.length && (
          <div className="fw-empty">
            Post your first job to start receiving applications.
          </div>
        )}
      </div>
    </>
  );
}
export function PlatformOverview({ data }: { data: AdminData }) {
  const [days, setDays] = useState(7);
  const { jobs, orgs, total, reports, counts, pending, checks, support, apps } =
    data;
  const queue = ["jobs", "employers", "reports", "support"] as const;
  const items = [
    ...reports.map((r) => [
      r.reason_code?.replaceAll("_", " ") || "User report",
      r.report_kind,
      "Safety report",
      "Open",
      r.created_at,
      "reports",
      "rose",
    ]),
    ...pending.map((j) => [
      j.title,
      j.company,
      "Job approval",
      "In review",
      j.created_at,
      "jobs?id=" + j.id,
      "indigo",
    ]),
    ...checks.map((o) => [
      "Business documents",
      o.name,
      "Verification",
      "Pending",
      o.joined,
      "employers?id=" + o.id,
      "gold",
    ]),
    ...support.map((t) => [
      t.subject,
      t.topic,
      "Support",
      "Open",
      t.created_at,
      "support",
      "blue",
    ]),
  ];
  const live = jobs.filter(active);
  return (
    <>
      <Heading
        title="Platform overview"
        description={
          new Date().toLocaleDateString("en-GB", {
            timeZone: "Asia/Kolkata",
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }) + "    /    All cities"
        }
      >
        <Period days={days} change={setDays} />
        <Link className="fw-btn hot" href={adminPath("jobs")}>
          Review jobs
        </Link>
      </Heading>
      <div className="fw-stats">
        {["Active jobs", "Job seekers", "Employers", "Open reports"].map(
          (title, i) => (
            <StatCard
              key={title}
              admin
              i={i}
              title={title}
              value={[live.length, total, orgs.length, counts.reports][i]}
              detail={
                [
                  counts.jobs + " pending",
                  undefined,
                  counts.employers + " pending",
                  counts.reports ? "Review" : "",
                ][i]
              }
              href={adminPath(
                ["jobs?status=approved", "seekers", "employers", "reports"][i],
              )}
            />
          ),
        )}
      </div>
      <div className="fw-middle">
        <ActivityChart apps={apps} days={days} admin>
          <small>Last {days} days</small>
        </ActivityChart>
        <section className="fw-panel fw-block">
          <div className="fw-row">
            <h2>Review queue</h2>
            <span className="fw-tag gold">
              {Object.values(counts).reduce((x, y) => x + y, 0)} open
            </span>
          </div>
          {queue.map((slug, i) => {
            const Glyph = [BriefcaseBusiness, Building2, Bell, MessageSquare][
              i
            ];
            return (
              <Link key={slug} className="fw-list" href={adminPath(slug)}>
                <span
                  className={
                    "fw-icon " + ["gold", "green", "rose", "indigo"][i]
                  }
                >
                  <Glyph size={18} />
                </span>
                <span>
                  {
                    [
                      "Job approvals",
                      "Employer checks",
                      "Safety reports",
                      "Support tickets",
                    ][i]
                  }
                </span>
                <b>{counts[slug]}</b>
                <ChevronRight size={15} />
              </Link>
            );
          })}
        </section>
      </div>
      <section className="fw-panel fw-block">
        <div className="fw-row mb-2">
          <h2>Needs your attention</h2>
          <Link className="fw-link" href={adminPath("audit")}>
            View audit log  →
          </Link>
        </div>
        <div className="fw-table">
          <table>
            <tbody>
              {items
                .slice(0, 3)
                .map(([title, sub, kind, status, date, target, tone], i) => (
                  <tr key={i}>
                    <td>
                      <div className="fw-pair">
                        <span className={"fw-icon " + tone}>
                          {initials(sub || title)}
                        </span>
                        <span>
                          {title}
                          <small>{sub}</small>
                        </span>
                      </div>
                    </td>
                    <td>{kind}</td>
                    <td>
                      <span className={"fw-tag " + tone}>{status}</span>
                    </td>
                    <td>{date && ago(date)}</td>
                    <td>
                      <Link className="fw-link" href={adminPath(target)}>
                        Review  →
                      </Link>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!items.length && (
          <p className="fw-empty">
            All caught up. New submissions and reports will appear here.
          </p>
        )}
      </section>
      <section className="fw-panel fw-block mt-6">
        <div className="fw-row mb-2">
          <h2>Platform snapshot &amp; city analytics</h2>
          <small>
            {data.verifiedOrgsCount} verified employers · {data.apps.length} applications (30d) · {data.hiresCount} hires
          </small>
        </div>
        <div className="fw-table">
          <table>
            <thead>
              <tr>
                <th>City</th>
                <th>Total jobs</th>
                <th>Active jobs</th>
              </tr>
            </thead>
            <tbody>
              {data.cityAnalytics.map((row) => (
                <tr key={row.city}>
                  <td>{row.city}</td>
                  <td>{row.jobs}</td>
                  <td><span className="fw-tag green">{row.activeJobs}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.cityAnalytics.length && <p className="fw-empty">No city analytics recorded yet.</p>}
      </section>
    </>
  );
}
