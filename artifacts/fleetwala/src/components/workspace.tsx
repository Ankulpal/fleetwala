import { useState, useEffect, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, ChevronDown, ChevronRight, Menu, X } from "lucide-react";
import { initials } from "@/lib/format";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { ADMIN_BASE, adminPath } from "@/lib/routes";
import { FleetWalaMark } from "@/components/brand-logo";
import type { AccountIdentity } from "@/lib/identity";
import "./workspace.css";

const menus = {
  employer: [
    ["", "Overview", "Grid"],
    ["jobs", "Jobs", "Bag"],
    ["applicants", "Applicants", "Users"],
    ["candidates", "Talent pool", "Star"],
    ["interviews", "Interviews", "Cal"],
    ["messages", "Messages", "Chat"],
    ["team", "Team", "Users"],
    ["billing", "Billing", "Card"],
    ["company", "Company", "Org"],
  ],
  admin: [
    ["", "Overview", "Grid"],
    ["jobs", "Job reviews", "Bag"],
    ["employers", "Employers", "Org"],
    ["seekers", "Job seekers", "Users"],
    ["reports", "Reports", "Bell"],
    ["support", "Support", "Chat"],
    ["audit", "Audit log", "Chart"],
    ["settings", "Settings", "Card"],
  ],
};
export function Icon({ name }: { name: string }) {
  return (
    <img
      alt=""
      width={20}
      height={20}
      src={import.meta.env.BASE_URL + "workspace/" + name + ".svg"}
    />
  );
}

type Props = {
  role: keyof typeof menus;
  identity: AccountIdentity;
  logout: () => void;
  language: () => void;
  online: boolean;
  unread: number;
  children: ReactNode;
  counts?: Record<string, number>;
  priority?: string;
  searchItems?: [string, string][];
};

export function Workspace({
  role,
  identity,
  logout,
  language,
  online,
  unread,
  children,
  counts = {},
  priority,
  searchItems = [],
}: Props) {
  const admin = role === "admin",
    root = admin ? ADMIN_BASE : "/" + role,
    nav = menus[role];
  const [loc, go] = useLocation();
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const org = identity.organizationName || "My company";
  const href = (page: string) => root + (page ? "/" + page : "");
  const current = nav.find(([slug]) => href(slug) === loc)?.[1];
  const results = [
    ...nav.map(([slug, label]) => [label, href(slug)]),
    ...searchItems,
  ]
    .filter(([label]) =>
      label.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice(0, 9);
  useEffect(() => {
    setOpen(false);
    setQuery("");
    window.scrollTo(0, 0);
  }, [loc]);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const photo = identity.avatarUrl;
  const showPhoto = photo && photo !== failedPhoto &&
    /^https:\/\/lh[0-9]+\.googleusercontent\.com\//i.test(photo);
  const avatar = admin ? (
    <span className="fw-avatar gold">{identity.initials}</span>
  ) : (
    <span
      className="fw-avatar gold"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        borderRadius: 14,
        overflow: "hidden",
        background: "linear-gradient(145deg, #ffe996, #ffce36 75%)",
        color: "#14233f",
        fontWeight: 800,
        boxShadow: "0 0 0 2px #fff, 0 0 0 3px #f5d87d",
      }}
    >
      {showPhoto ? (
        <img
          src={photo}
          alt=""
          referrerPolicy="no-referrer"
          style={{ width: "100%", height: "100%", objectFit: "cover", minWidth: 0, minHeight: 0 }}
          onError={() => setFailedPhoto(photo)}
        />
      ) : (
        identity.initials || "FW"
      )}
    </span>
  );
  const side = (
    <>
      <Link href={root} className="fw-brand">
        <FleetWalaMark size={30} />
        FleetWala
      </Link>
      {admin && (
        <Link className="fw-profile" href={adminPath("settings")}>
          <b className="fw-avatar">{identity.initials}</b>
          <span>
            {identity.displayName}
            <small>Administrator</small>
          </span>
        </Link>
      )}
      <nav>
        {nav.map(([slug, label, icon], index) => (
          <div key={slug}>
            {index === 0 && <h3>{admin ? "Platform" : "Hiring"}</h3>}
            {index === (admin ? 4 : 6) && (
              <h3>{admin ? "Operations" : "Workspace"}</h3>
            )}
            <Link
              href={href(slug)}
              onClick={() => setOpen(false)}
              aria-current={loc === href(slug) ? "page" : undefined}
            >
              <Icon name={icon} />
              {label}
              {!!counts[slug] && (
                <b className={slug === "reports" ? "rose" : ""}>
                  {counts[slug]}
                </b>
              )}
            </Link>
          </div>
        ))}
      </nav>
      <div className="fw-base">
        {admin ? (
          <>
            <Link href={adminPath("reports")} className="fw-plan">
              <b>
                <Icon name="Bell" />{" "}
                {priority ? "Priority report" : "Safety reports"}
              </b>
              <small>{priority || "Review platform safety"}</small>Review
              reports →
            </Link>
            <small>FleetWala  /  Admin</small>
          </>
        ) : (
          <>
            <Link href="/employer/billing" className="fw-plan">
              <b>
                Free launch access <ArrowUpRight size={19} />
              </b>
              <small>All core hiring features unlocked · Payments off</small>
            </Link>
            <button onClick={logout}>
              <Icon name="Out" />
              Sign out
            </button>
          </>
        )}
      </div>
    </>
  );
  return (
    <div
      className={"fw " + role}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          setQuery("");
        }
      }}
    >
      {open && (
        <button
          className="fw-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"fw-rail " + (open ? "visible" : "")}>{side}</aside>
      <div className="fw-body">
        <header className="fw-top">
          <button
            type="button"
            className="fw-menu"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          {admin ? (
            <div className="fw-org">
              Admin console <ChevronRight size={16} />
              <small>{current}</small>
            </div>
          ) : (
            <Link className="fw-org" href="/employer/company">
              <span className="fw-avatar blue">{initials(org)}</span>
              <span>{org}</span>
              <ChevronDown size={17} />
            </Link>
          )}
          <div
            className="fw-search"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setQuery("");
            }}
          >
            <Icon name="Search" />
            <input
              aria-label="Search workspace"
              type="search"
              value={query}
              placeholder={
                admin
                  ? "Search jobs, users or companies"
                  : "Search jobs or candidates"
              }
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) {
                  go(results[0][1]);
                  setQuery("");
                }
              }}
            />
            {query.trim() && (
              <div className="fw-panel">
                {results.length ? (
                  results.map(([label, target], i) => (
                    <Link
                      key={target + i}
                      href={target}
                      onClick={() => setQuery("")}
                    >
                      {label}
                    </Link>
                  ))
                ) : (
                  <p>No results found</p>
                )}
              </div>
            )}
          </div>
          <Link
            className="fw-bell"
            href={admin ? adminPath("reports") : "/employer/notifications"}
            aria-label={admin ? "Reports" : "Notifications"}
          >
            <Icon name="Bell" />
            {(admin ? counts.reports : unread) > 0 && <i />}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger
              className="fw-account"
              aria-label="Account menu"
            >
              {avatar}
              {!admin && (
                <span>
                  {identity.displayName}
                  <small>{identity.roleSubtitle || "Hiring manager"}</small>
                </span>
              )}
              <ChevronDown size={16} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() =>
                  go(admin ? adminPath("settings") : "/employer/company")
                }
              >
                {admin ? "Settings" : "Company profile"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={language}>
                English / हिन्दी
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => go(admin ? adminPath("support") : "/support")}
              >
                Support
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={logout}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main>
          {!online && (
            <p role="alert">
              You’re offline. Reconnect to refresh this workspace.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
