import { useEffect, useState } from "react";
import { Link, useSearch, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { Heading } from "@/components/overview";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSupabase, fetchAuthCapabilities, fetchBillingStatus } from "@/lib/supabase";
import { ALL_CITIES } from "@/lib/locations";
import { DELIVERY_CATEGORIES } from "@/lib/taxonomy";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { resolveAccountIdentity } from "@/lib/identity";
import { initials, istDate } from "@/lib/format";
import { ADMIN_BASE, adminPath } from "@/lib/routes";
import type { Seeker } from "@/lib/workspace-data";

const size = 25;
export function AdminSeekers() {
  const { user, roleStatus } = useAuth();
  const query = useSearch();
  const id = new URLSearchParams(query).get("id");
  const [, go] = useLocation();
  const [page, setPage] = useState(0);
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [selected, setSelected] = useState<Seeker | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      setSearch(term.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-seekers", user?.id, page, search, id, statusFilter],
    enabled: !!roleStatus.isAdmin,
    queryFn: async () => {
      const db = getSupabase();
      if (!db) throw Error("Offline");
      let request = db
        .from("workers")
        .select(
          "id,full_name,category,city,account_state,vehicle_type,experience_band,created_at",
          { count: "exact" },
        );
      if (id) request = request.eq("id", id);
      else {
        if (search)
          request = request.ilike(
            "full_name",
            "%" + search.replace(/[\\%_]/g, "\\$&") + "%",
          );
        if (statusFilter !== "all")
          request = request.eq("account_state", statusFilter);
      }
      const result = await request
        .order("created_at", { ascending: false })
        .range(id ? 0 : page * size, id ? 0 : (page + 1) * size - 1);
      if (result.error) throw result.error;
      return { rows: result.data as Seeker[], count: result.count ?? 0 };
    },
  });
  const rows = data?.rows ?? [];
  const person = selected || (id ? rows[0] : null);
  return (
    <>
      <Heading
        title="Job seekers"
        description={
          data
            ? data.count.toLocaleString("en-IN") +
              (search || id ? " matching profiles" : " registered job seekers")
            : "Job seeker directory"
        }
      >
        {id ? (
          <Link className="fw-btn" href={adminPath("seekers")}>
            All job seekers
          </Link>
        ) : (
          <>
            <select
              aria-label="Filter by account status"
              className="fw-btn"
              value={statusFilter}
              onChange={(e) => {
                setPage(0);
                setStatusFilter(e.target.value as "all" | "active" | "suspended");
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <input
              className="fw-btn"
              aria-label="Find job seeker"
              placeholder="Search by name"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
            <button
              className="fw-btn hot"
              disabled={!rows.length}
              onClick={() => setSelected(rows[0])}
            >
              View profile
            </button>
          </>
        )}
      </Heading>
      <div className="fw-panel fw-table">
        <div className="fw-row p-6">
          <h2>Recent records</h2>
          <small>Showing {rows.length} records</small>
        </div>
        <table>
          <thead>
            <tr>
              {["Candidate", "City", "Preferred job", "Status", ""].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((w, i) => (
              <tr key={w.id}>
                <td>
                  <button className="fw-pair" onClick={() => setSelected(w)}>
                    <span
                      className={
                        "fw-avatar " + ["indigo", "green", "gold"][i % 3]
                      }
                    >
                      {initials(w.full_name || "") || "JS"}
                    </span>
                    {w.full_name || "Job seeker"}
                  </button>
                </td>
                <td>{w.city || "—"}</td>
                <td>{w.category?.replaceAll("_", " ") || "Not specified"}</td>
                <td>
                  <span
                    className={
                      "fw-tag " +
                      (w.account_state === "active" ? "green" : "gold")
                    }
                  >
                    {w.account_state}
                  </span>
                </td>
                <td>
                  <button
                    aria-label={"View " + w.full_name}
                    onClick={() => setSelected(w)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="fw-empty">
            {isLoading ? (
              "Loading profiles…"
            ) : error ? (
              <button className="fw-link" onClick={() => refetch()}>
                Could not load profiles. Try again
              </button>
            ) : (
              "No matching profiles"
            )}
          </p>
        )}
        {data && data.count > size && (
          <div className="fw-row p-4">
            <button
              className="fw-btn"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            Page {page + 1} of {Math.ceil(data.count / size)}
            <button
              className="fw-btn"
              disabled={(page + 1) * size >= data.count}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
      <Dialog
        open={!!person}
        onOpenChange={(v) => {
          if (!v) {
            setSelected(null);
            if (id) go(adminPath("seekers"));
          }
        }}
      >
        {person && (
          <DialogContent>
            <DialogTitle>{person.full_name || "Job seeker"}</DialogTitle>
            <DialogDescription>
              Registered {istDate(person.created_at)} · {person.account_state}
            </DialogDescription>
            {Object.entries({
              City: person.city,
              "Preferred job": person.category,
              Experience: person.experience_band,
              Vehicle: person.vehicle_type,
            }).map(([key, value]) => (
              <p key={key} className="flex justify-between border-t pt-3">
                <b>{key}</b>
                {value?.replaceAll("_", " ") || "Not specified"}
              </p>
            ))}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function AdminSettings() {
  const { user, roleStatus, logout } = useAuth();
  const { lang, setLang } = useI18n();
  const identity = resolveAccountIdentity({ user, roleStatus, lang });
  const { data: billing } = useQuery({
    queryKey: ["admin-billing-status"],
    queryFn: fetchBillingStatus,
    staleTime: 60000,
  });
  const { data: caps } = useQuery({
    queryKey: ["admin-auth-capabilities"],
    queryFn: ({ signal }) => fetchAuthCapabilities(signal),
    staleTime: 60000,
  });
  const rows = [
    [identity.displayName, "Administrator", "Platform", "Active", ""],
    [
      "Payments feature flag",
      billing?.paymentsEnabled ? "ENABLED" : "DISABLED (Free Launch Mode)",
      "Server controlled",
      billing?.paymentsEnabled ? "Paid" : "Free Access",
      "",
    ],
    [
      "SMS OTP provider",
      caps?.phoneAuthEnabled ? `${caps.provider || "configured"} (${caps.mode})` : "Disabled / pending config",
      "Auth",
      caps?.phoneAuthEnabled ? "Active" : "Paused",
      "",
    ],
    [
      "Supported locations",
      `${ALL_CITIES.length} Indian cities`,
      "Discovery",
      "Active",
      "",
    ],
    [
      "Job categories",
      `${DELIVERY_CATEGORIES.length} logistics categories`,
      "Marketplace",
      "Active",
      adminPath("jobs"),
    ],
    [
      "Interface language",
      lang === "en" ? "English" : "हिन्दी",
      "Personal",
      "Change",
      "language",
    ],
    ["Time zone", "India (IST)", "Platform", "Enabled", ""],
    [
      "Employer verification",
      "Required",
      "All employers",
      "Enabled",
      adminPath("employers"),
    ],
    ["Safety reports", "Review queue", "Reports", "View", adminPath("reports")],
    ["Audit history", "Append-only log", "Security", "View", adminPath("audit")],
  ];
  return (
    <>
      <Heading
        title="Admin settings"
        description="Administrator profile and workspace preferences"
      >
        <Link href={ADMIN_BASE} className="fw-btn hot">
          Overview
        </Link>
      </Heading>
      <div className="fw-panel fw-table">
        <div className="fw-row p-6">
          <h2>Workspace details</h2>
          <small>Showing {rows.length} records</small>
        </div>
        <table>
          <thead>
            <tr>
              {["Setting", "Value", "Scope", "State", ""].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, value, scope, state, href], i) => (
              <tr key={key}>
                <td>
                  <span className="fw-pair">
                    <span
                      className={
                        "fw-avatar rounded-xl " +
                        ["indigo", "green", "gold"][i % 3]
                      }
                    >
                      <LayoutGrid size={18} />
                    </span>
                    {key}
                  </span>
                </td>
                <td>{value}</td>
                <td>{scope}</td>
                <td>
                  {href === "language" ? (
                    <button
                      onClick={() => setLang(lang === "hi" ? "en" : "hi")}
                      className="fw-tag blue"
                    >
                      {state}
                    </button>
                  ) : (
                    <span className="fw-tag green">{state}</span>
                  )}
                </td>
                <td>
                  {href.startsWith("/") && (
                    <Link href={href} aria-label={key}>
                      <ChevronRight size={18} />
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="fw-btn mt-6" onClick={logout}>
        Sign out
      </button>
    </>
  );
}
