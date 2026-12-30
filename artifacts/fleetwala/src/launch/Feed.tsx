import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getLiveJobs, getLiveSavedJobs, toggleLiveSavedJob } from "@/lib/repo";
import { useAuth } from "@/lib/auth-context";
import { art, brand, cities } from "./shared";

const tabs = ["Jobs", "Saved", "Applied", "Chats", "Profile"];
const icons = [
  "BriefcaseBusiness",
  "Bookmark1",
  "FileText",
  "MessageCircle",
  "UserRound",
];
const paths = ["/", "/saved", "/applications", "/messages", "/profile"];
const categories = ["All", "Delivery", "Warehouse", "Driver", "Hub staff"];
const sample = [
  ["Delivery Partner", "SwiftKart", "22,000 – 30,000", "Flexible"],
  ["Warehouse Associate", "Packwise", "18,000 – 24,000", "Day shift"],
  ["Driver", "SwiftKart", "21,000 – 28,000", "Day shift"],
  ["Hub staff", "Packwise", "17,000 – 22,000", "Night shift"],
];
export function Feed({
  demo,
  city,
  setCity,
  name,
}: {
  demo: boolean;
  city: string;
  setCity: (city: string) => void;
  name: string;
}) {
  const [, go] = useLocation();
  const { session } = useAuth();
  const cache = useQueryClient();
  const [q, search] = useState("");
  const [cat, select] = useState("All");
  const [tab, open] = useState(0);
  const [saved, save] = useState<string[]>([]);
  const [applied, apply] = useState<string[]>([]);
  const [panel, show] = useState("");
  const [minimum, setMinimum] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const key = ["worker-saved-jobs", session?.user.id];
  const jobs = useQuery({
    queryKey: ["launch-jobs"],
    queryFn: getLiveJobs,
    enabled: !demo,
  });
  const bookmarks = useQuery({
    queryKey: key,
    queryFn: getLiveSavedJobs,
    enabled: !demo,
  });
  const ids = demo ? saved : bookmarks.data || [];
  const rows = demo
    ? cities.flatMap((location, i) =>
        sample.map(([title, company, salary, shift], j) => ({
          id: location + j,
          title,
          company,
          city: location,
          area: ["MP Nagar", "Vijay Nagar", "City Centre"][i],
          category: categories[j + 1],
          shift,
          pay: "₹" + salary,
          amount: Number(salary.split(" ")[0].replace(",", "")),
          unit: "month",
          verified: true,
          extra: "Incentives",
          time: 12 + j * 15 + " min ago",
        })),
      )
    : (jobs.data || []).map((j) => {
        const daily = j.compensation_mode === "daily",
          order = j.compensation_mode === "per_order";
        const amount =
          (daily
            ? j.daily_pay_inr
            : order
              ? j.per_order_pay_inr
              : j.min_salary) || 0;
        return {
          ...j,
          amount,
          pay:
            "₹" +
            amount.toLocaleString("en-IN") +
            (daily || order
              ? ""
              : " – " + j.max_salary.toLocaleString("en-IN")),
          unit: daily ? "day" : order ? "order" : "month",
          verified: j.employer_status === "verified",
          extra: j.incentive_summary,
          time: new Date(j.created_at).toLocaleDateString("en-IN"),
        };
      });
  const filtered = rows.filter((j) =>
    tab === 1
      ? ids.includes(j.id)
      : tab === 2
        ? applied.includes(j.id)
        : j.city.toLowerCase() === city.toLowerCase() &&
          (!minimum || (j.unit === "month" && j.amount >= minimum)) &&
          (cat === "All" ||
            (j.title + " " + j.category)
              .toLowerCase()
              .includes(cat.split(" ")[0].toLowerCase())) &&
          [j.title, j.company, j.area]
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
  );
  const detail = rows.find((j) => j.id === panel);
  function modal(id: string) {
    show(id);
    ref.current?.showModal();
  }
  function navigate(i: number) {
    if (i && !demo) go(paths[i]);
    else open(i);
  }
  async function toggle(id: string) {
    if (busy) return;
    const current = ids.includes(id);
    if (demo)
      return save(current ? saved.filter((s) => s !== id) : [...saved, id]);
    setBusy(true);
    setError("");
    try {
      const result = await toggleLiveSavedJob(id, current);
      if (result === current) throw Error();
      await cache.invalidateQueries({ queryKey: key });
    } catch {
      setError("Could not update saved jobs. Retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="fw-feed">
      <header>
        {brand}
        <button
          aria-label="Notifications"
          onClick={() => (demo ? modal("Notifications") : go("/notifications"))}
        >
          {art("Bell", 22)}
        </button>
        <button aria-label="My profile" onClick={() => navigate(4)}>
          {name[0].toUpperCase()}
        </button>
      </header>
      {!tab && (
        <>
          <button className="fw-city" onClick={() => modal("Choose your city")}>
            {art("MapPin", 20)} Jobs in <b>{city}</b>
            {art("ChevronDown", 16)}
          </button>
          <label className="fw-search">
            {art("Search", 20)}
            <input
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
              placeholder="Search jobs, companies or areas"
            />
          </label>
          <div className="fw-banner">
            <b>
              Earn up to
              <br />
              ₹30,000/month
            </b>
            {art("Frame", 168)}
          </div>
          <div className="fw-cats">
            {categories.map((c) => (
              <button
                key={c}
                aria-pressed={cat === c}
                onClick={() => select(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>
        {tab ? tabs[tab] : "Recommended for you"}
        {!tab && (
          <button onClick={() => modal("Filters")}>
            {art("SlidersHorizontal", 16)} Filters {minimum ? "•" : ""}
          </button>
        )}
      </h3>
      {error && <p role="alert">{error}</p>}
      {tab === 4 ? (
        <p>
          {name} · {city} · Demo profile
        </p>
      ) : tab === 3 ? (
        <p>No conversations yet.</p>
      ) : jobs.isLoading ? (
        "Loading jobs…"
      ) : jobs.isError ? (
        <button onClick={() => jobs.refetch()}>Retry loading jobs</button>
      ) : !filtered.length ? (
        <p>No jobs found.</p>
      ) : (
        filtered.map((j, i) => (
          <article key={j.id}>
            <div className="fw-company">
              <strong>
                {j.company.replace(/[^A-Z]/g, "").slice(0, 2) || j.company[0]}
              </strong>
              <div>
                <b>{j.title}</b>
                <small>
                  {j.company}{" "}
                  {j.verified && art(i ? "BadgeCheck1" : "BadgeCheck", 14)}
                </small>
              </div>
              <button
                disabled={busy}
                aria-label={"Save " + j.title}
                aria-pressed={ids.includes(j.id)}
                onClick={() => toggle(j.id)}
              >
                {art("Bookmark", 20)}
              </button>
            </div>
            <b>{j.pay}</b> / {j.unit}
            <small>
              {art("MapPin1", 16)} {j.area}, {j.city}
              {demo ? " · 2.4 km" : ""}
            </small>
            <div className="fw-tags">
              <span>{j.shift}</span>
              {demo && <span>Freshers OK</span>}
              {j.extra && <em>{j.extra}</em>}
            </div>
            <footer>
              {j.time}
              <button
                onClick={() => (demo ? modal(j.id) : go("/jobs/" + j.id))}
              >
                View job {art("ArrowRight", 16)}
              </button>
            </footer>
          </article>
        ))
      )}
      <nav>
        {tabs.map((t, i) => (
          <button key={t} aria-current={tab === i} onClick={() => navigate(i)}>
            <span>{art(icons[i], 22)}</span>
            {t}
          </button>
        ))}
      </nav>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close();
        }}
      >
        <div>
          <button
            className="fw-grip"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          />
          <h2>{detail?.title || panel}</h2>
          {panel === "Choose your city" ? (
            <>
              <p>Show jobs near your preferred location.</p>
              {cities.map((c) => (
                <button
                  key={c}
                  className="fw-option"
                  aria-pressed={city === c}
                  onClick={() => {
                    setCity(c);
                    ref.current?.close();
                  }}
                >
                  {art("MapPin2", 22)}
                  {c}
                  {city === c && art("CircleCheck", 22)}
                </button>
              ))}
            </>
          ) : panel === "Filters" ? (
            <>
              {[0, 18000, 20000, 25000].map((n) => (
                <button
                  key={n}
                  className="fw-option"
                  aria-pressed={minimum === n}
                  onClick={() => {
                    setMinimum(n);
                    ref.current?.close();
                  }}
                >
                  {n
                    ? "From ₹" + n.toLocaleString("en-IN") + " / month"
                    : "Any pay"}
                </button>
              ))}
            </>
          ) : detail ? (
            <>
              <p>
                {detail.company} · {detail.city} · {detail.shift}
              </p>
              <p>{detail.pay} / month</p>
              <button
                className="fw-action"
                disabled={applied.includes(detail.id)}
                onClick={() => {
                  apply([...applied, detail.id]);
                  ref.current?.close();
                }}
              >
                {applied.includes(detail.id) ? "Applied" : "Apply in demo"}
              </button>
            </>
          ) : (
            <p>No new notifications.</p>
          )}
        </div>
      </dialog>
    </section>
  );
}
