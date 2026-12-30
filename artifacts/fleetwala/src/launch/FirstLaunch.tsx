import { useRef, useState, useEffect } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAuth } from "@/lib/auth-context";
import {
  fetchAuthCapabilities,
  getSupabase,
  sendPhoneOtp,
  verifyPhoneOtp,
} from "@/lib/supabase";
import { resolveUserRoleStatus, saveLiveWorkerProfileV2 } from "@/lib/repo";
import { Feed } from "./Feed";
import "./launch.css";

import { art, brand, cities } from "./shared";
const slides = [
  [
    "01Earnings",
    "#ffdd69",
    "डिलीवरी करके कमाएँ",
    "हर महीने ₹30,000 तक",
    "कमाई शहर, शिफ्ट और इंसेंटिव पर निर्भर है।",
  ],
  [
    "02NearbyJobs",
    "#fff3c4",
    "घर के पास ढूँढें",
    "अपनी पसंद का काम",
    "दूरी, सैलरी और शिफ्ट देखकर नौकरी चुनें।",
  ],
  [
    "03Apply",
    "#ffe68b",
    "आवेदन करें और",
    "इंटरव्यू तय करें",
    "अपना प्रोफ़ाइल बनाकर सीधे भर्तीकर्ता से बात करें।",
  ],
];

async function uploadResume(file: File) {
  const client = getSupabase();
  if (!client) throw Error("Please sign in again.");
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw Error("Please sign in again.");
  const { data } = await client
    .from("workers")
    .select("id")
    .eq("user_id", user.id)
    .single();
  if (!data) throw Error("Profile unavailable. Retry the upload.");
  const path = user.id + "/" + crypto.randomUUID() + ".pdf";
  const bucket = client.storage.from("worker-private-documents");
  const result = await bucket.upload(path, file, {
    contentType: "application/pdf",
  });
  if (result.error)
    throw Error("Upload failed. Retry or remove the attachment.");
  const { error } = await client.from("worker_documents").insert({
    worker_id: data.id,
    storage_path: path,
    document_kind: "other",
    original_filename: file.name.slice(0, 200),
    mime_type: "application/pdf",
    byte_size: file.size,
  });
  if (error) {
    await bucket.remove([path]);
    throw Error("Could not attach résumé. Please retry.");
  }
}

export default function FirstLaunch() {
  const [, go] = useLocation();
  const demo = new URLSearchParams(useSearch()).get("demo") === "1";
  const { session, roleStatus, refreshRole } = useAuth();
  const swiped = useRef(false);
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState(demo ? "9876543210" : "");
  const [otp, setOtp] = useState(demo ? "123456" : "");
  const [name, setName] = useState(demo ? "Rahul Verma" : "");
  const [city, setCity] = useState(cities[0]);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [timer, setTimer] = useState(0);
  const touch = useRef<[number, number] | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = step === 3 || step === 4;
  const verify = step === 4;
  useEffect(() => {
    if (sheet) dialog.current?.showModal();
  }, [sheet]);
  useEffect(() => {
    if (!timer) return;
    const id = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(id);
  }, [timer]);
  function move(n: number) {
    setError("");
    setStep(n);
  }
  async function advance(form: HTMLFormElement, resend = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (step === 3 || resend) {
        if (!demo) {
          const caps = await fetchAuthCapabilities();
          if (!caps?.phoneAuthEnabled)
            throw Error("Mobile OTP is unavailable. Use email to continue.");
          const res = await sendPhoneOtp(phone, "worker", "en");
          if (!res.ok) throw Error(res.error);
          setTimer(caps.resendCooldownSeconds || 30);
          setOtp("");
        }
        move(4);
      } else if (verify) {
        if (demo) {
          if (otp !== "123456") throw Error("Enter demo OTP 123456.");
        } else {
          const res = await verifyPhoneOtp(phone, otp, "en");
          if (!res.ok) throw Error(res.error);
          const status = await resolveUserRoleStatus();
          if (status.role === "admin" || status.role === "employer")
            return go("/");
          if (status.onboarded) {
            setCity(status.workerProfile?.city || cities[0]);
            move(6);
            return;
          }
        }
        move(5);
      } else {
        if (name.trim().length < 2) throw Error("Enter your full name.");
        if (!demo) {
          const data = new FormData(form);
          const result = await saveLiveWorkerProfileV2({
            first_name: name.trim(),
            full_name: name.trim(),
            phone,
            city,
            area: city,
            state_name: "Madhya Pradesh",
            experience: String(data.get("experience")),
            preferred_categories: [String(data.get("job"))],
            available: true,
            discoverable: false,
            age_confirmed: true,
          });
          if (!result.ok)
            throw Error(result.error || "Could not save profile.");
          if (file) await uploadResume(file);
          await refreshRole();
        }
        move(6);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (
      !demo &&
      session &&
      roleStatus.onboarded &&
      roleStatus.workerProfile &&
      !roleStatus.isEmployer &&
      !roleStatus.isAdmin &&
      step === 0
    ) {
      setCity(roleStatus.workerProfile.city || cities[0]);
      setStep(6);
    }
  }, [demo, session, roleStatus, step]);
  const slide = slides[Math.min(step, 2)];
  const submit = (label: string) => (
    <>
      {error && <p role="alert">{error}</p>}
      <button className="fw-action" disabled={busy}>
        {busy ? "Please wait…" : label + "  →"}
      </button>
    </>
  );
  return (
    <div className="fw-stage">
      <main className="fw">

        {!demo && step < 3 && (
          <Link className="fw-browse" href="/jobs">
            Browse jobs
          </Link>
        )}
        {step < 5 && (
          <section
            className="fw-tour"
            tabIndex={0}
            onPointerDown={(e) => {
              swiped.current = false;
              touch.current = [e.clientX, e.clientY];
            }}
            onPointerCancel={() => (touch.current = undefined)}
            onPointerUp={(e) => {
              if (!touch.current || sheet) return;
              const [x, y] = touch.current;
              touch.current = undefined;
              const dx = e.clientX - x;
              swiped.current = Math.abs(dx) > 12;
              if (Math.abs(dx) > Math.max(45, Math.abs(e.clientY - y)))
                move(Math.min(2, Math.max(0, step - Math.sign(dx))));
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") move(Math.max(0, step - 1));
              if (e.key === "ArrowRight") move(Math.min(2, step + 1));
            }}
          >
            {brand}
            <div
              className="fw-art"
              style={{ background: slide[1] }}
              onClick={() => {
                if (!swiped.current && step < 2) move(step + 1);
              }}
            >
              {art(sheet ? (verify ? "Verify" : "Phone") : slide[0])}
            </div>
            <div lang="hi" aria-live="polite">
              <h1>
                {slide[2]}
                <br />
                {slide[3]}
              </h1>
              <p>{slide[4]}</p>
            </div>
            <div className="fw-progress">
              {slides.map((s, i) => (
                <i key={s[0]} aria-current={i === Math.min(step, 2)} />
              ))}
              {step < 2 && (
                <button aria-label="Next slide" onClick={() => move(step + 1)}>
                  →
                </button>
              )}
            </div>
            <button
              disabled={step !== 2}
              className="fw-action"
              onClick={() => {
                if (!demo) {
                  try {
                    localStorage.setItem("fw.intro.seen", "1");
                  } catch {}
                  if (session) {
                    if (roleStatus.isEmployer || roleStatus.isAdmin)
                      return go("/");
                    setCity(roleStatus.workerProfile?.city || cities[0]);
                    return move(roleStatus.workerProfile ? 6 : 5);
                  }
                }
                move(3);
              }}
            >
              Start  →
            </button>
          </section>
        )}
        {sheet && (
          <dialog
            ref={dialog}
            onCancel={(e) => {
              e.preventDefault();
              if (!busy) move(step - 1);
            }}
            onClick={(e) => {
              if (e.target === dialog.current && !busy) move(step - 1);
            }}
          >
            <form
              key={step}
              onSubmit={(e) => {
                e.preventDefault();
                void advance(e.currentTarget);
              }}
            >
              <button
                type="button"
                aria-label="Back"
                className="fw-grip"
                disabled={busy}
                onClick={() => move(step - 1)}
              />
              <h2>{verify ? "Verify your number" : "Your mobile number"}</h2>
              <p>
                {verify
                  ? (demo ? "Demo code" : "Code") +
                    " sent to +91 ••••••" +
                    phone.slice(-4)
                  : demo
                    ? "Use the sample number to try FleetWala."
                    : "Enter your mobile number to receive an OTP."}
              </p>
              <label className="fw-phone">
                {!verify && "+91  │  "}
                <input
                  aria-label={verify ? "OTP" : "Mobile number"}
                  required
                  disabled={busy}
                  inputMode="numeric"
                  autoComplete={verify ? "one-time-code" : "tel-national"}
                  pattern={verify ? "[0-9]{6}" : "[6-9][0-9]{9}"}
                  maxLength={verify ? 6 : 10}
                  value={verify ? otp : phone}
                  onChange={(e) =>
                    (verify ? setOtp : setPhone)(
                      e.target.value.replace(/\D/g, ""),
                    )
                  }
                />
              </label>
              <p>
                {demo ? (
                  verify ? (
                    "Demo OTP  ·  123456"
                  ) : (
                    "No real SMS will be sent."
                  )
                ) : verify ? (
                  <button
                    disabled={busy || timer > 0}
                    type="button"
                    onClick={(e) => void advance(e.currentTarget.form!, true)}
                  >
                    Resend OTP {timer || ""}
                  </button>
                ) : (
                  <Link href="/signup?role=worker">Continue with email</Link>
                )}
              </p>
              {submit(verify ? "Verify OTP" : "Get OTP")}
            </form>
          </dialog>
        )}
        {step === 5 && (
          <form
            className="fw-profile"
            onSubmit={(e) => {
              e.preventDefault();
              void advance(e.currentTarget);
            }}
          >
            {brand}
            <h1>Create your profile</h1>
            <label>
              Full name
              <input
                required
                autoComplete="name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Your city
              <select value={city} onChange={(e) => setCity(e.target.value)}>
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Experience
              <select
                name="experience"
                defaultValue={demo ? "1–3 years" : "Fresher"}
              >
                {["Fresher", "Less than 1 year", "1–3 years", "3+ years"].map(
                  (c) => (
                    <option key={c}>{c}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Preferred job type
              <select name="job">
                <option value="ecommerce_delivery">Delivery</option>
                <option value="food_delivery">Food delivery</option>
                <option value="grocery_delivery">Grocery delivery</option>
              </select>
            </label>
            <div>
              <b>Resume</b>
              <span style={{ float: "right" }}>Optional</span>
              <label className="fw-upload">
                {art("Resume", 20)}
                <span>
                  {file?.name || "Upload resume"}
                  <small>
                    {file
                      ? Math.ceil(file.size / 1024) + " KB"
                      : (demo ? "PDF, DOC or DOCX" : "PDF") + " · Max 5 MB"}
                  </small>
                </span>
                {file ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setFile(undefined)}
                  >
                    Remove
                  </button>
                ) : (
                  <input
                    type="file"
                    disabled={busy}
                    accept={demo ? ".pdf,.doc,.docx" : ".pdf"}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      e.target.value = "";
                      if (
                        !f.size ||
                        f.size > 5242880 ||
                        !(demo ? /\.(pdf|docx?)$/i : /\.pdf$/i).test(f.name)
                      )
                        return setError("Choose a supported file up to 5 MB.");
                      setError("");
                      setFile(f);
                    }}
                  />
                )}
              </label>
            </div>
            {!demo && (
              <label>
                <input type="checkbox" required /> I confirm I am 18 or older
              </label>
            )}
            {submit("Find jobs")}
          </form>
        )}
        {step === 6 && (
          <Feed
            demo={demo}
            city={city}
            setCity={setCity}
            name={name || roleStatus.workerProfile?.first_name || "Worker"}
          />
        )}
      </main>
    </div>
  );
}

