import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";
import { createLiveTeamInviteLink, revokeLiveTeamInvite } from "@/lib/repo";
import { istDate, inr, initials } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Heading } from "./overview";

type Member = { user_id: string; role: string; state: string };
type Change = {
  member: Member;
  action: "remove" | "set_role" | "activate";
  role: string;
};
type Payment = {
  id: string;
  purpose: string;
  state: string;
  amount_inr: number;
  created_at: string;
};
export function TeamRoster({
  orgId,
  orgName,
}: {
  orgId: string;
  orgName: string;
}) {
  const { user, roleStatus } = useAuth();
  const { toast } = useToast();
  const [pending, setPending] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "recruiter" | "viewer">("recruiter");
  const [inviting, setInviting] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<{ id: string; url: string; expiresAt: string; email: string } | null>(null);

  async function submitInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim() || inviting) return;
    setInviting(true);
    try {
      const res = await createLiveTeamInviteLink(orgId, inviteEmail.trim(), inviteRole, 168);
      if (!res.ok || !res.data) {
        toast({ title: "Could not create invite link", description: res.error, variant: "destructive" });
        return;
      }
      const origin = typeof window !== "undefined" ? window.location.origin : "https://fleetwala.app";
      setGeneratedLink({
        id: res.data.invitationId,
        url: `${origin}/invite/${res.data.inviteToken}`,
        expiresAt: res.data.expiresAt,
        email: inviteEmail.trim().toLowerCase(),
      });
      toast({
        title: "Single-use invite link created",
        description: "Share this link directly with your teammate. Email delivery sends once SMTP is configured.",
      });
      setInviteEmail("");
      setInviteOpen(false);
    } finally {
      setInviting(false);
    }
  }

  async function copyInviteLink() {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink.url);
      toast({ title: "Invite link copied" });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  }

  async function revokeGenerated() {
    if (!generatedLink) return;
    const res = await revokeLiveTeamInvite(generatedLink.id);
    if (res.ok) {
      setGeneratedLink(null);
      toast({ title: "Invite link revoked" });
    } else {
      toast({ title: "Revoke failed", description: res.error, variant: "destructive" });
    }
  }
  const {
    data: members = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["membership", orgId, user?.id],
    queryFn: async () => {
      const db = getSupabase();
      if (!db) throw Error();
      const { data, error } = await db
        .from("employer_memberships")
        .select("user_id,role,state")
        .eq("employer_id", orgId)
        .order("created_at")
        .limit(250);
      if (error) throw error;
      return data as Member[];
    },
  });
  const owner = members.some(
    (m) => m.user_id === user?.id && m.role === "owner" && m.state === "active",
  );
  const label = (m: Member) =>
    m.user_id === user?.id
      ? user.user_metadata?.full_name || "You"
      : "Member " + m.user_id.slice(0, 8);
  async function apply() {
    const db = getSupabase();
    if (!db || !pending || busy) return;
    setBusy(true);
    try {
      const { error } = await db.rpc("manage_employer_team_member", {
        p_employer_id: orgId,
        p_target_user_id: pending.member.user_id,
        p_action: pending.action,
        p_role: pending.role,
      });
      if (error) throw error;
      await refetch();
      setPending(null);
      toast({ title: "Team access updated" });
    } catch {
      toast({
        title: "Could not update team access",
        description:
          "Check your owner permissions and mobile verification, then try again.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Team"
        description={"Manage access to the " + orgName + " workspace."}
      >
        <Link href="/employer/company" className="fw-btn">
          Company profile
        </Link>
        {owner && roleStatus.phoneVerified && (
          <button type="button" className="fw-btn hot" onClick={() => setInviteOpen(true)} data-testid="button-open-team-invite">
            Invite recruiter
          </button>
        )}
      </Heading>
      {generatedLink && (
        <div className="fw-panel" style={{ padding: 16, marginBottom: 16, border: "1px solid #ffce32", background: "#fff9e2" }} data-testid="box-generated-invite-link">
          <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>
            Single-use invite link for {generatedLink.email}
          </p>
          <p style={{ fontSize: 12, color: "#546686", marginBottom: 8 }}>
            Expires {istDate(generatedLink.expiresAt)}. Share privately — email sending is pending Custom SMTP.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input type="text" readOnly value={generatedLink.url} className="fw-input" style={{ flex: 1, minWidth: 220, fontFamily: "monospace", fontSize: 11 }} />
            <button type="button" className="fw-btn hot" onClick={copyInviteLink}>Copy link</button>
            <button type="button" className="fw-btn" onClick={revokeGenerated}>Revoke</button>
          </div>
        </div>
      )}
      <div className="fw-panel fw-table">
        <table>
          <thead>
            <tr>
              {["Member", "Role", "Access", "Status", ""].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((m, i) => {
              const editable =
                owner &&
                m.user_id !== user?.id &&
                m.role !== "owner" &&
                roleStatus.phoneVerified;
              return (
                <tr key={m.user_id}>
                  <td>
                    <div className="fw-pair">
                      <span
                        className={
                          "fw-avatar " + ["indigo", "gold", "green"][i % 3]
                        }
                      >
                        {initials(label(m))}
                      </span>
                      {label(m)}
                    </div>
                  </td>
                  <td className="capitalize">
                    {editable && m.state === "active" ? (
                      <select
                        aria-label={"Role for " + label(m)}
                        value={m.role}
                        onChange={(e) =>
                          setPending({
                            member: m,
                            role: e.target.value,
                            action: "set_role",
                          })
                        }
                      >
                        <option value="recruiter">Recruiter</option>
                        <option value="manager">Manager</option>
                      </select>
                    ) : (
                      m.role
                    )}
                  </td>
                  <td>
                    {m.state !== "active"
                      ? "No access"
                      : m.role === "owner"
                        ? "All workspace settings"
                        : "Jobs and applicants"}
                  </td>
                  <td>
                    <span
                      className={
                        "fw-tag " + (m.state === "active" ? "green" : "gold")
                      }
                    >
                      {m.state}
                    </span>
                  </td>
                  <td>
                    {editable && (
                      <button
                        className="fw-link"
                        onClick={() =>
                          setPending({
                            member: m,
                            role: m.role,
                            action:
                              m.state === "removed" ? "activate" : "remove",
                          })
                        }
                      >
                        {m.state === "removed" ? "Restore" : "Remove"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {error ? (
          <button className="fw-empty" onClick={() => refetch()}>
            Could not load the team. Try again
          </button>
        ) : (
          !members.length && (
            <p className="fw-empty">
              {isLoading ? "Loading members…" : "No members found."}
            </p>
          )
        )}
      </div>
      {owner && !roleStatus.phoneVerified && (
        <Link href="/verify-mobile?next=%2Femployer%2Fteam" className="fw-link">
          Verify your mobile to manage access
        </Link>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        Invitations are stored securely in the database. Automated invitation emails activate once Custom SMTP is configured.
      </p>
      <Dialog open={inviteOpen} onOpenChange={(v) => { if (!inviting) setInviteOpen(v); }}>
        <DialogContent>
          <DialogTitle>Invite team member</DialogTitle>
          <DialogDescription>Add a recruiter, hiring manager, or viewer to {orgName}.</DialogDescription>
          <form onSubmit={submitInvite} className="space-y-3 text-sm">
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Work email address</span>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="recruiter@company.com"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                data-testid="input-invite-email"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Role</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "manager" | "recruiter" | "viewer")}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                data-testid="select-invite-role"
              >
                <option value="recruiter">Recruiter</option>
                <option value="manager">Manager</option>
                <option value="viewer">Viewer</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="fw-btn" disabled={inviting} onClick={() => setInviteOpen(false)}>Cancel</button>
              <button type="submit" className="fw-btn hot" disabled={inviting} data-testid="button-submit-team-invite">
                {inviting ? "Saving…" : "Save invitation"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!pending}
        onOpenChange={(v) => {
          if (!busy && !v) setPending(null);
        }}
      >
        {pending && (
          <DialogContent>
            <DialogTitle>Confirm access change</DialogTitle>
            <DialogDescription>
              {pending.action === "set_role"
                ? "Change role to " + pending.role
                : pending.action === "remove"
                  ? "Remove access"
                  : "Restore access"}{" "}
              for {label(pending.member)}?
            </DialogDescription>
            <div className="flex justify-end gap-4">
              <button disabled={busy} onClick={() => setPending(null)}>
                Cancel
              </button>
              <button disabled={busy} onClick={apply}>
                Confirm
              </button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
export function BillingHistory({ orgId }: { orgId: string }) {
  const { user } = useAuth();
  const {
    data: orders = [],
    error,
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["billing", orgId, user?.id],
    queryFn: async () => {
      const db = getSupabase();
      if (!db) throw Error();
      const { data, error } = await db
        .from("payment_orders")
        .select("id,created_at,purpose,amount_inr,state")
        .eq("employer_id", orgId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as Payment[];
    },
  });
  return (
    <section className="fw-panel fw-table mb-6">
      <div className="fw-row p-5">
        <h2>Billing history</h2>
        <small>Recent orders</small>
      </div>
      <table>
        <thead>
          <tr>
            {["Order", "Date", "Service", "Amount", "Status"].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td>{o.id.slice(0, 8).toUpperCase()}</td>
              <td>{istDate(o.created_at)}</td>
              <td className="capitalize">{o.purpose.replaceAll("_", " ")}</td>
              <td>{inr(o.amount_inr)}</td>
              <td>
                <span
                  className={
                    "fw-tag " + (o.state === "succeeded" ? "green" : "gold")
                  }
                >
                  {o.state}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {error ? (
        <button className="fw-empty" onClick={() => refetch()}>
          Could not load billing history. Try again
        </button>
      ) : (
        !orders.length && (
          <p className="fw-empty">
            {isLoading
              ? "Loading billing history…"
              : "No payments yet. Orders will appear here when checkout is available."}
          </p>
        )
      )}
    </section>
  );
}
