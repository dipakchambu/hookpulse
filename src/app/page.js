"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Crown,
  Flame,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Play,
  RotateCcw,
  Sparkles,
  TriangleAlert,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";

const PLATFORMS = ["YouTube Shorts", "Instagram Reels", "Rumble", "TikTok"];
const STORAGE_KEY = "hookpulse-usage-v1";
const PRO_STORAGE_KEY = "hookpulse_pro";
const FREE_CHECKS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const INITIAL_USAGE = { remaining: FREE_CHECKS, resetAt: 0 };
const SAMPLE_SCRIPT =
  "I thought saving money meant cutting every small thing, like coffee and dinner with friends. But checking three forgotten subscriptions made the biggest difference. Here's a five-minute audit that helped me keep more of my paycheck every month without coupons.";
const POLICY_TEXT = {
  terms: {
    title: "Terms & Conditions",
    paragraphs: [
      "HookPulse provides a digital, AI-assisted script-analysis service that reviews short-form video scripts and offers editing, retention, and packaging suggestions.",
      "You may use HookPulse for personal or commercial creator work. You are responsible for the content you submit and for having the rights and permissions needed to use it.",
      "AI suggestions are provided for informational and creative assistance. Results vary, and HookPulse does not guarantee views, engagement, revenue, or viral outcomes.",
    ],
  },
  privacy: {
    title: "Privacy Policy",
    paragraphs: [
      "Scripts and transcripts you submit are processed through AI APIs solely to generate your requested audit. HookPulse does not sell your scripts or transcripts.",
      "Payment details are handled by Razorpay. HookPulse does not collect or store your full payment-card details. Your Pro status and license key are stored in your browser’s local storage.",
      "Information sent to service providers is used to operate the service and provide the features you request.",
    ],
  },
  refunds: {
    title: "Refund Policy",
    paragraphs: [
      "HookPulse Pro is a digital service with access provided immediately after payment verification and license-key issuance.",
      "If a technical issue prevents you from activating or accessing Pro, contact support@hookpulse.app. We will review refund requests related to unresolved access issues within 48 hours of receiving them.",
    ],
  },
  contact: {
    title: "Contact Us",
    paragraphs: [
      "For account, payment, privacy, or technical support, email support@hookpulse.app. We aim to respond to all support requests within 24 hours.",
    ],
  },
};

function subscribeToReadiness() {
  return () => {};
}

function getClientReadiness() {
  return true;
}

function getServerReadiness() {
  return false;
}

function subscribeToProState(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener("hookpulse-pro-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("hookpulse-pro-change", onChange);
  };
}

function getProSnapshot() {
  try {
    return localStorage.getItem(PRO_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function getServerProSnapshot() {
  return "";
}

function parseProState(snapshot) {
  try {
    const stored = JSON.parse(snapshot || "null");
    if (stored?.isPro === true && typeof stored.licenseKey === "string") {
      return { isPro: true, licenseKey: stored.licenseKey };
    }
  } catch {
    // Ignore malformed local data and keep the account on the free plan.
  }
  return { isPro: false, licenseKey: "" };
}

function saveProLicense(licenseKey) {
  localStorage.setItem(
    PRO_STORAGE_KEY,
    JSON.stringify({ isPro: true, licenseKey }),
  );
  window.dispatchEvent(new Event("hookpulse-pro-change"));
}

function getStoredUsage() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!stored || Date.now() >= stored.resetAt) {
      return { remaining: FREE_CHECKS, resetAt: Date.now() + DAY_MS };
    }
    return {
      remaining: Math.max(0, Math.min(FREE_CHECKS, Number(stored.remaining) || 0)),
      resetAt: stored.resetAt,
    };
  } catch {
    return { remaining: FREE_CHECKS, resetAt: Date.now() + DAY_MS };
  }
}

function scoreColor(score) {
  if (score < 50) return "text-rose-400";
  if (score < 75) return "text-amber-300";
  return "text-emerald-300";
}

function highlightCues(text) {
  return text.split(/(\[[^\]]+\])/g).map((part, index) =>
    /^\[[^\]]+\]$/.test(part) ? (
      <span
        key={`${part}-${index}`}
        className="rounded-md border border-violet-400/20 bg-violet-400/10 px-1.5 py-0.5 font-semibold text-violet-300"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function CopyButton({ value, label = "Copy", className = "" }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-400/40 hover:bg-violet-400/10 hover:text-white ${className}`}
      aria-live="polite"
    >
      {copied ? <Check size={14} /> : <Copy size={13} />}
      {copied ? "Copied!" : label}
    </button>
  );
}

function SectionHeading({ eyebrow, title, icon: Icon }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <div className="flex size-9 items-center justify-center rounded-xl border border-violet-400/15 bg-violet-400/10 text-violet-300">
        <Icon size={17} />
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">
          {eyebrow}
        </p>
        <h2 className="text-base font-semibold tracking-tight text-white">{title}</h2>
      </div>
    </div>
  );
}

export default function Home() {
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [niche, setNiche] = useState("");
  const [script, setScript] = useState("");
  const [usage, setUsage] = useState(() =>
    typeof window === "undefined" ? INITIAL_USAGE : getStoredUsage(),
  );
  const ready = useSyncExternalStore(
    subscribeToReadiness,
    getClientReadiness,
    getServerReadiness,
  );
  const proSnapshot = useSyncExternalStore(
    subscribeToProState,
    getProSnapshot,
    getServerProSnapshot,
  );
  const { isPro } = useMemo(() => parseProState(proSnapshot), [proSnapshot]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [licenseInput, setLicenseInput] = useState("");
  const [activationLoading, setActivationLoading] = useState(false);
  const [activationFeedback, setActivationFeedback] = useState(null);
  const [paymentClaimStatus, setPaymentClaimStatus] = useState("idle");
  const [paymentClaimError, setPaymentClaimError] = useState("");
  const [backupLicenseKey, setBackupLicenseKey] = useState("");
  const [paymentBannerDismissed, setPaymentBannerDismissed] = useState(false);
  const [activePolicy, setActivePolicy] = useState(null);

  const wordCount = useMemo(
    () => script.trim().split(/\s+/).filter(Boolean).length,
    [script],
  );
  const duration = Math.ceil(wordCount / 2.3);

  useEffect(() => {
    const paymentId = new URLSearchParams(window.location.search).get("razorpay_payment_id");
    if (!paymentId) return undefined;

    window.history.replaceState({}, "", window.location.pathname);
    let active = true;
    const timer = window.setTimeout(async () => {
      setPaymentClaimStatus("verifying");
      try {
        const response = await fetch("/api/claim-razorpay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId }),
        });
        const payload = await response.json();
        if (!response.ok || payload.valid !== true || !payload.licenseKey) {
          throw new Error(payload.error || "Payment could not be verified.");
        }

        if (!active) return;
        saveProLicense(payload.licenseKey);
        setBackupLicenseKey(payload.licenseKey);
        setPaymentBannerDismissed(false);
        setPaymentClaimStatus("verified");
      } catch (claimError) {
        if (!active) return;
        setPaymentClaimError(claimError.message || "Payment could not be verified. Please try again.");
        setPaymentClaimStatus("error");
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  function persistUsage(nextUsage) {
    setUsage(nextUsage);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUsage));
    } catch {
      // The current session remains usable when browser storage is unavailable.
    }
  }

  async function analyze(event) {
    event.preventDefault();
    setError("");
    if (!script.trim()) {
      setError("Add a script or transcript before running an audit.");
      return;
    }
    if (!ready) return;
    if (!isPro && usage.remaining <= 0) {
      setShowUpgrade(true);
      return;
    }

    setLoading(true);
    setResult(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, niche, script }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "The audit could not be completed. Try again.");
      }

      setResult(payload);
      if (!isPro) {
        persistUsage({ ...usage, remaining: Math.max(0, usage.remaining - 1) });
      }
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (requestError) {
      setError(requestError.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function resetDemoLimit() {
    const nextUsage = { remaining: FREE_CHECKS, resetAt: Date.now() + DAY_MS };
    persistUsage(nextUsage);
    setShowUpgrade(false);
  }

  async function activateLicense(event) {
    event.preventDefault();
    const submittedValue = licenseInput.trim();
    const isRazorpayPayment = /^pay_/i.test(submittedValue);
    const normalizedKey = submittedValue.toUpperCase();
    if (!submittedValue) {
      setActivationFeedback({ type: "error", message: "Enter a license key to activate Pro." });
      return;
    }

    setActivationLoading(true);
    setActivationFeedback(null);
    try {
      const response = await fetch(
        isRazorpayPayment ? "/api/claim-razorpay" : "/api/verify-license",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isRazorpayPayment
              ? { paymentId: submittedValue }
              : { licenseKey: normalizedKey },
          ),
        },
      );
      const payload = await response.json();
      if (!response.ok || payload.valid !== true || (isRazorpayPayment && !payload.licenseKey)) {
        setActivationFeedback({
          type: "error",
          message: payload.error || "Invalid or expired license key.",
        });
        return;
      }

      const activatedLicenseKey = payload.licenseKey || normalizedKey;
      saveProLicense(activatedLicenseKey);
      if (isRazorpayPayment) {
        setBackupLicenseKey(activatedLicenseKey);
        setPaymentBannerDismissed(false);
        setPaymentClaimStatus("verified");
      }
      setActivationFeedback({
        type: "success",
        message: isRazorpayPayment
          ? "Payment verified! Pro is unlocked. Save your backup key from the banner."
          : "Pro Unlocked! Enjoy unlimited audits.",
      });
      window.setTimeout(() => setShowUpgrade(false), 1400);
    } catch (activationError) {
      setActivationFeedback({
        type: "error",
        message: activationError.message || "Activation failed. Please try again.",
      });
    } finally {
      setActivationLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_at_50%_-20%,rgba(139,92,246,0.17),transparent_65%)]" />
      <header className="relative z-10 border-b border-white/[0.06]">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2.5" aria-label="HookPulse home">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-950/40">
              <Flame size={19} fill="currentColor" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              Hook<span className="text-violet-300">Pulse</span>
            </span>
          </a>
          <div className="flex items-center gap-2">
            {isPro ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-gradient-to-r from-amber-300/10 to-emerald-300/10 px-3.5 py-2 text-[11px] font-bold tracking-wider text-emerald-200 sm:text-xs">
                <Crown size={15} className="text-amber-300" />
                PRO UNLIMITED
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-zinc-300 sm:px-3.5 sm:text-xs">
                  <Zap size={14} className="text-amber-300" fill="currentColor" />
                  <span>
                    <span className="font-bold text-white">{ready ? usage.remaining : FREE_CHECKS}/3</span>
                    <span className="hidden sm:inline"> Free Checks Left Today</span>
                    <span className="sm:hidden"> left today</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActivationFeedback(null);
                    setShowUpgrade(true);
                  }}
                  className="rounded-full border border-violet-400/25 bg-violet-400/[0.08] px-3 py-2 text-[11px] font-semibold text-violet-200 transition hover:border-violet-300/45 hover:bg-violet-400/15 sm:text-xs"
                >
                  Enter Key
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {(paymentClaimStatus === "verifying" ||
        (paymentClaimStatus === "verified" && !paymentBannerDismissed) ||
        (paymentClaimStatus === "error" && !paymentBannerDismissed)) && (
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          {paymentClaimStatus === "verifying" && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 rounded-xl border border-violet-300/20 bg-violet-300/[0.08] px-4 py-3 text-sm text-violet-100"
            >
              <LoaderCircle size={16} className="animate-spin" />
              Verifying your payment...
            </div>
          )}
          {paymentClaimStatus === "verified" && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.08] p-4 text-emerald-100 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  Payment Verified! HookPulse Pro is unlocked. Save your backup license key for other devices:
                </p>
                <p className="mt-2 break-all rounded-lg border border-emerald-200/10 bg-black/20 px-3 py-2 font-mono text-sm text-emerald-200">
                  {backupLicenseKey}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <CopyButton
                  value={backupLicenseKey}
                  label="Copy Key"
                  className="border-emerald-200/20 text-emerald-100 hover:border-emerald-200/40 hover:bg-emerald-200/10"
                />
                <button
                  type="button"
                  onClick={() => setPaymentBannerDismissed(true)}
                  aria-label="Dismiss payment confirmation"
                  className="rounded-lg p-2 text-emerald-100/70 transition hover:bg-emerald-200/10 hover:text-emerald-50"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
          {paymentClaimStatus === "error" && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.08] px-4 py-3 text-sm text-rose-200"
            >
              <span>{paymentClaimError}</span>
              <button
                type="button"
                onClick={() => setPaymentBannerDismissed(true)}
                aria-label="Dismiss payment error"
                className="rounded-lg p-1.5 transition hover:bg-rose-200/10"
              >
                <X size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <section className="mx-auto mb-9 max-w-3xl text-center sm:mb-11">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-400/15 bg-violet-400/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-violet-200 sm:text-[11px]">
            <Sparkles size={13} />
            Your next scroll-stopping video starts here
          </div>
          <h1 className="text-[2.4rem] font-semibold leading-[1.05] tracking-[-0.055em] text-white sm:text-6xl">
            Make every second
            <br className="hidden sm:block" />{" "}
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">
              impossible to skip.
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            Get an instant AI audit of your hook, retention, and packaging—before you hit record.
          </p>
        </section>

        <form
          onSubmit={analyze}
          className="mx-auto max-w-3xl rounded-2xl border border-white/[0.09] bg-zinc-900/80 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-7"
        >
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <label className="text-sm font-semibold text-zinc-200">Choose your platform</label>
              <span className="hidden items-center gap-1 text-[11px] text-zinc-500 sm:flex">
                <LockKeyhole size={12} /> Platform-tuned advice
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PLATFORMS.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setPlatform(item)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:text-[13px] ${
                    platform === item
                      ? "border-violet-400/45 bg-violet-400/10 text-violet-100 shadow-[inset_0_0_18px_rgba(139,92,246,0.08)]"
                      : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-5">
            <label htmlFor="niche" className="mb-2 block text-sm font-semibold text-zinc-200">
              Niche / Topic <span className="font-normal text-zinc-500">(optional)</span>
            </label>
            <input
              id="niche"
              value={niche}
              onChange={(event) => setNiche(event.target.value)}
              placeholder="e.g., Personal Finance, AI Tools, Storytelling"
              maxLength={120}
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-zinc-950/70 px-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-400/10"
            />
          </div>

          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="script" className="text-sm font-semibold text-zinc-200">
              Script or Transcript
            </label>
            <button
              type="button"
              onClick={() => setScript(SAMPLE_SCRIPT)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 transition hover:text-violet-200"
            >
              <WandSparkles size={13} />
              Fill Sample Script
            </button>
          </div>
          <textarea
            id="script"
            value={script}
            onChange={(event) => setScript(event.target.value)}
            placeholder="Paste your rough script or transcript here..."
            rows={8}
            maxLength={12000}
            className="w-full resize-y rounded-xl border border-white/[0.09] bg-zinc-950/70 px-3.5 py-3 text-sm leading-6 text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-400/10 sm:min-h-52"
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
            <span>{script.length}/12,000 characters</span>
            <span className="inline-flex items-center gap-1.5">
              <span>{wordCount} words</span>
              <span className="text-zinc-700">·</span>
              <Clock3 size={12} />
              <span>~{duration}s spoken</span>
            </span>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-3 py-2 text-sm text-rose-300">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading || !ready}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> Scoring your script...
              </>
            ) : (
              <>
                <Zap size={16} fill="currentColor" /> Score &amp; Optimize Script
                <ChevronRight size={16} className="ml-auto hidden sm:block" />
              </>
            )}
          </button>
          <p className="mt-3 text-center text-[11px] text-zinc-600">
            Your script is only used to generate this audit.
          </p>
        </form>

        {result && (
          <section id="results" className="mx-auto mt-10 max-w-5xl scroll-mt-8 space-y-5 sm:mt-14 sm:space-y-6">
            <div className="overflow-hidden rounded-2xl border border-white/[0.09] bg-zinc-900/80">
              <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr] sm:items-center sm:p-7">
                <div className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-1">
                  <div className={`text-6xl font-bold leading-none tracking-[-0.06em] ${scoreColor(result.hook_score)}`}>
                    {result.hook_score}
                    <span className="text-2xl text-zinc-600">/100</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">Hook score</span>
                </div>
                <div className="sm:border-l sm:border-white/[0.08] sm:pl-7">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">First 3 seconds, analyzed</span>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                        result.drop_off_risk === "Low"
                          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
                          : result.drop_off_risk === "High"
                            ? "border-rose-400/20 bg-rose-400/10 text-rose-300"
                            : "border-amber-400/20 bg-amber-400/10 text-amber-300"
                      }`}
                    >
                      {result.drop_off_risk} drop-off risk
                    </span>
                  </div>
                  <p className="max-w-3xl text-sm leading-6 text-zinc-300">{result.hook_diagnosis}</p>
                </div>
              </div>
              <div className="h-1 w-full bg-zinc-800">
                <div
                  className={`h-full transition-all duration-700 ${
                    result.hook_score < 50 ? "bg-rose-400" : result.hook_score < 75 ? "bg-amber-300" : "bg-emerald-300"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, result.hook_score))}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.09] bg-zinc-900/70 p-4 sm:p-6">
              <SectionHeading eyebrow="Three ways to open" title="Rewritten hooks" icon={Lightbulb} />
              <div className="grid gap-3 md:grid-cols-3">
                {result.rewritten_hooks?.map((hook, index) => (
                  <article key={`${hook.angle}-${index}`} className="flex flex-col rounded-xl border border-white/[0.08] bg-zinc-950/50 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-violet-400/20 bg-violet-400/[0.08] px-2.5 py-1 text-[10px] font-semibold text-violet-200">
                        {hook.angle}
                      </span>
                      <CopyButton value={hook.script} />
                    </div>
                    <p className="flex-1 text-sm font-medium leading-6 text-zinc-100">{hook.script}</p>
                    <div className="mt-4 border-t border-white/[0.06] pt-3">
                      <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300/80">On screen · 0–3s</p>
                      <p className="text-xs leading-5 text-zinc-400">{hook.visual_cue}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {result.retention_fixes?.length > 0 && (
              <div className="rounded-2xl border border-white/[0.09] bg-zinc-900/70 p-4 sm:p-6">
                <SectionHeading eyebrow="Keep them watching" title="Retention drop-off fixes" icon={TriangleAlert} />
                <div className="space-y-3">
                  {result.retention_fixes.map((fix, index) => (
                    <article key={`${fix.segment}-${index}`} className="rounded-xl border border-white/[0.07] bg-zinc-950/40 p-4">
                      <div className="mb-3 flex items-start gap-2">
                        <ArrowDown size={15} className="mt-0.5 shrink-0 text-rose-300" />
                        <p className="text-sm font-medium leading-5 text-zinc-200">&ldquo;{fix.segment}&rdquo;</p>
                      </div>
                      <div className="grid gap-3 pl-6 sm:grid-cols-2">
                        <div>
                          <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Why viewers swipe</p>
                          <p className="text-xs leading-5 text-zinc-400">{fix.problem}</p>
                        </div>
                        <div>
                          <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-300/80">Try this instead</p>
                          <p className="text-xs leading-5 text-zinc-300">{fix.fix}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-white/[0.09] bg-zinc-900/70 p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <SectionHeading eyebrow="Tightened for watch time" title="Polished script" icon={Play} />
                <CopyButton value={result.polished_script} label="Copy Script" />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-300">
                {highlightCues(result.polished_script || "")}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.09] bg-zinc-900/70 p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <SectionHeading eyebrow="Ready to publish" title="Packaging & SEO" icon={BadgeCheck} />
                <CopyButton
                  value={result.packaging?.tags?.map((tag) => (tag.startsWith("#") ? tag : `#${tag}`)).join(" ")}
                  label="Copy All Tags"
                />
              </div>
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-zinc-950/40 p-4">
                  <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">SEO title</p>
                  <p className="text-sm font-semibold text-white">{result.packaging?.seo_title}</p>
                </div>
                <div>
                  <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Caption</p>
                  <p className="text-sm leading-6 text-zinc-300">{result.packaging?.caption}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.packaging?.tags?.map((tag) => {
                    const hashtag = tag.startsWith("#") ? tag : `#${tag}`;
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => navigator.clipboard?.writeText(hashtag)}
                        title="Click to copy hashtag"
                        className="rounded-full border border-violet-400/15 bg-violet-400/[0.06] px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:border-violet-400/35 hover:bg-violet-400/10"
                      >
                        {hashtag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-600">
              {isPro ? (
                <span className="text-emerald-300">Pro Unlimited · audits never run out</span>
              ) : (
                <>
                  One audit down · <span className="text-zinc-400">{usage.remaining} free {usage.remaining === 1 ? "check" : "checks"} remaining today</span>
                </>
              )}
            </p>
          </section>
        )}

        <footer className="mx-auto mt-12 flex max-w-5xl flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-5 text-xs text-zinc-500 sm:flex-row">
          <p className="text-center text-zinc-600 sm:text-left">
            Made for creators who respect the first three seconds.
          </p>
          <nav aria-label="Policies and support" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {[
              ["terms", "Terms & Conditions"],
              ["privacy", "Privacy Policy"],
              ["refunds", "Refund Policy"],
              ["contact", "Contact Us"],
            ].map(([policy, label]) => (
              <a
                key={policy}
                href={`#${policy}`}
                onClick={(event) => {
                  event.preventDefault();
                  setActivePolicy(policy);
                }}
                className="transition hover:text-zinc-200"
              >
                {label}
              </a>
            ))}
          </nav>
        </footer>
      </div>

      {showUpgrade && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowUpgrade(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-title"
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-violet-400/20 bg-zinc-900 p-6 shadow-2xl shadow-black/50 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setShowUpgrade(false)}
              aria-label="Close upgrade dialog"
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-500 transition hover:bg-white/[0.06] hover:text-white"
            >
              <X size={17} />
            </button>
            <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white">
              <Zap size={22} fill="currentColor" />
            </div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">HookPulse Pro</p>
            <h2 id="upgrade-title" className="text-2xl font-semibold tracking-tight text-white">Keep the momentum.</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              You’ve used today’s free audits. Go unlimited and keep every idea scroll-stopping.
            </p>
            <div className="my-6 rounded-xl border border-white/[0.08] bg-zinc-950/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold text-white">HookPulse Pro</span>
                <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300">Unlimited Audits</span>
              </div>
              <p className="text-2xl font-bold text-white">$7<span className="text-sm font-medium text-zinc-500">/mo</span></p>
              <p className="mt-1 text-xs text-zinc-500">or ₹299/mo · Cancel anytime</p>
            </div>
            <a
              href="https://rzp.io/rzp/l0ypbnU"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-sm font-bold text-white transition hover:from-violet-500 hover:to-fuchsia-500"
            >
              Get HookPulse Pro <ArrowUpRight size={15} />
            </a>
            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/[0.08]" />
              <span className="text-[10px] font-medium text-zinc-500">Already purchased? Activate below</span>
              <span className="h-px flex-1 bg-white/[0.08]" />
            </div>
            <form onSubmit={activateLicense} className="space-y-3">
              <label htmlFor="license-key" className="sr-only">License key</label>
              <input
                id="license-key"
                value={licenseInput}
                onChange={(event) => setLicenseInput(event.target.value)}
                placeholder="Paste a Razorpay Payment ID (pay_...) or license key"
                autoComplete="off"
                maxLength={100}
                className="h-11 w-full rounded-xl border border-white/[0.1] bg-zinc-950 px-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-400/10"
              />
              <button
                type="submit"
                disabled={activationLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] text-sm font-semibold text-zinc-100 transition hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {activationLoading ? (
                  <>
                    <LoaderCircle size={15} className="animate-spin" /> Verifying license...
                  </>
                ) : (
                  "Activate Pro"
                )}
              </button>
              {activationFeedback && (
                <p
                  role={activationFeedback.type === "error" ? "alert" : "status"}
                  className={`text-center text-xs ${
                    activationFeedback.type === "success" ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {activationFeedback.message}
                </p>
              )}
            </form>
            {!isPro && (
              <button
                type="button"
                onClick={resetDemoLimit}
                className="mt-4 flex w-full items-center justify-center gap-1.5 text-[11px] text-zinc-600 transition hover:text-zinc-300"
              >
                <RotateCcw size={11} /> Reset Demo Limit
              </button>
            )}
          </section>
        </div>
      )}

      {activePolicy && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActivePolicy(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="policy-title"
            className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl shadow-black/50 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setActivePolicy(null)}
              aria-label="Close policy"
              className="absolute right-4 top-4 rounded-lg p-2 text-zinc-500 transition hover:bg-white/[0.06] hover:text-white"
            >
              <X size={17} />
            </button>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">
              HookPulse
            </p>
            <h2 id="policy-title" className="mb-5 pr-8 text-2xl font-semibold tracking-tight text-white">
              {POLICY_TEXT[activePolicy].title}
            </h2>
            <div className="space-y-4 text-sm leading-6 text-zinc-300">
              {POLICY_TEXT[activePolicy].paragraphs.map((paragraph) => (
                <p key={paragraph}>
                  {paragraph.split(/(support@hookpulse\.app)/g).map((part, index) =>
                    part === "support@hookpulse.app" ? (
                      <a
                        key={index}
                        href="mailto:support@hookpulse.app"
                        className="font-medium text-violet-300 underline decoration-violet-300/30 underline-offset-4 hover:text-violet-200"
                      >
                        {part}
                      </a>
                    ) : (
                      <span key={index}>{part}</span>
                    ),
                  )}
                </p>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
