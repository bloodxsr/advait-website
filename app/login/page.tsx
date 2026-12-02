"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import styles from "./login.module.css";

function AuthGateway() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTarget =
    requestedRedirect && requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//")
      ? requestedRedirect
      : "/dashboard";
  const isLocked = searchParams.get("locked") === "true";
  const initialMode = searchParams.get("mode") === "join" ? "join" : "signin";

  const [mode, setMode] = useState<"signin" | "join">(initialMode);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Sign-in form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Account registration form state
  const [fullName, setFullName] = useState("");
  const [githubUser, setGithubUser] = useState("");
  const [joinEmail, setJoinEmail] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [joinPasswordConfirmation, setJoinPasswordConfirmation] = useState("");
  const [intentNote, setIntentNote] = useState("");

  useEffect(() => {
    if (searchParams.get("mode") === "join") {
      setMode("join");
    } else if (searchParams.get("mode") === "signin") {
      setMode("signin");
    }
  }, [searchParams]);

  const [errorMsg, setErrorMsg] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Authentication failed");
        setLoading(false);
        return;
      }

      // If user is admin and redirect wasn't custom, send to /admin
      let target = redirectTarget;
      if (data.user?.role === "admin") {
        target = (!redirectTarget || redirectTarget === "/dashboard") ? "/admin" : redirectTarget;
      } else {
        if (target === "/admin") {
          target = "/dashboard";
        }
      }

      // Full navigation ensures fresh session cookies are sent to server & middleware
      window.location.href = target;
    } catch {
      setErrorMsg("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    if (joinPassword !== joinPasswordConfirmation) {
      setErrorMsg("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fullName,
          email: joinEmail,
          password: joinPassword,
          github: githubUser.replace(/^@/, "").trim() || undefined,
          intentNote: intentNote.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Registration failed");
        setLoading(false);
        return;
      }

      router.replace(redirectTarget === "/admin" ? "/dashboard" : redirectTarget);
    } catch {
      setLoading(false);
      setErrorMsg("Network error. Please try again.");
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        {/* ── Top Masthead / Brand Row ──────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerTop}>
            <span className={styles.headerIndex}>
              {mode === "signin" ? "Member Sign In" : "Create an account"}
            </span>
            <span className={styles.headerMeta}>SEASON // 2026</span>
          </div>

          <div className={styles.brandRow}>
            <Link className={styles.brand} href="/" aria-label="Advait Home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/advait-logo.png"
                alt="ADVAIT"
                className={styles.brandLogoImg}
                fetchPriority="high"
                decoding="async"
              />
            </Link>
          </div>

          <h1 className={styles.title}>
            {mode === "signin" ? "Member Authorization" : "Join Advait"}
          </h1>
          <p className={styles.subtitle}>
            {mode === "signin"
              ? "Access member dossiers, active engineering workstreams, and research archives."
              : "Create your member account with an email address and password."}
          </p>
        </div>

        {/* ── Lock Notification (if bounced from protected page) ──────── */}
        {isLocked && (
          <div className={styles.notice}>
            <span className={styles.noticeBadge}>Sign in required</span>
            <span>Please authenticate with your member credentials to access this system.</span>
          </div>
        )}

        {/* ── Mode Toggle Tabs ────────────────────────────────────────── */}
        <div className={styles.tabTrack} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`${styles.tabBtn} ${
              mode === "signin" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setMode("signin")}
          >
            <span className={styles.tabNum}>01</span>
            <span>MEMBER SIGN IN</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "join"}
            className={`${styles.tabBtn} ${
              mode === "join" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setMode("join")}
          >
            <span className={styles.tabNum}>02</span>
            <span>JOIN / CREATE ACCOUNT</span>
          </button>
        </div>

        {/* ── MODE: SIGN IN ───────────────────────────────────────────── */}
        {mode === "signin" && (
          <div className={styles.flowWrap}>
            {/* Error Message */}
            {errorMsg && (
              <div style={{ color: "#ef4444", fontSize: "12.5px", fontFamily: "var(--font-mono)", textAlign: "center", padding: "8px", background: "rgba(239, 68, 68, 0.1)", borderRadius: "6px", border: "1px solid rgba(239, 68, 68, 0.3)" }}>
                Error: {errorMsg}
              </div>
            )}

            {/* Divider */}
            <div className={styles.divider}>
              <span className={styles.dividerLine} />
              <span className={styles.dividerText}>or operator email authorization</span>
              <span className={styles.dividerLine} />
            </div>

            {/* Credentials Form */}
            <form className={styles.form} onSubmit={handleSignIn}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="signin-email">
                  <span>OPERATOR EMAIL ADDRESS</span>
                  <span className={styles.reqMarker}>*</span>
                </label>
                <input
                  id="signin-email"
                  type="email"
                  className={styles.input}
                  placeholder="builder@advait.collective"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className={styles.field}>
                <div className={styles.labelRow}>
                  <label className={styles.label} htmlFor="signin-password">
                    <span>SECURITY KEY / PASSPHRASE</span>
                    <span className={styles.reqMarker}>*</span>
                  </label>
                  <button
                    type="button"
                    className={styles.togglePasswordBtn}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  className={styles.input}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={loading}
              >
                <span>{loading ? "AUTHORIZING SESSION..." : "AUTHORIZE & ENTER"}</span>
                <span className={styles.btnArrow}>→</span>
              </button>
            </form>

          </div>
        )}

        {/* ── MODE: CREATE ACCOUNT ────────────────────────────────────── */}
        {mode === "join" && (
          <div className={styles.flowWrap}>
            {errorMsg && (
              <div role="alert" className={styles.errorMessage}>
                {errorMsg}
              </div>
            )}

            <div className={styles.applicationSection}>
              <div className={styles.formHeader}>
                <h3 className={styles.formTitle}>Create your account</h3>
                <p className={styles.formDesc}>
                  Register with your name, email, and a password. The other details are optional.
                </p>
              </div>

              <form className={styles.form} onSubmit={handleJoinSubmit}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-name">
                    Full name <span className={styles.reqMarker}>*</span>
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    className={styles.input}
                    placeholder="Your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-email">
                    Email address <span className={styles.reqMarker}>*</span>
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    className={styles.input}
                    placeholder="you@example.com"
                    value={joinEmail}
                    onChange={(e) => setJoinEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-password">
                    Password <span className={styles.reqMarker}>*</span>
                  </label>
                  <input
                    id="join-password"
                    type="password"
                    className={styles.input}
                    placeholder="At least 6 characters"
                    value={joinPassword}
                    onChange={(e) => setJoinPassword(e.target.value)}
                    minLength={6}
                    required
                    autoComplete="new-password"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-password-confirmation">
                    Confirm password <span className={styles.reqMarker}>*</span>
                  </label>
                  <input
                    id="join-password-confirmation"
                    type="password"
                    className={styles.input}
                    placeholder="Enter your password again"
                    value={joinPasswordConfirmation}
                    onChange={(e) => setJoinPasswordConfirmation(e.target.value)}
                    minLength={6}
                    required
                    autoComplete="new-password"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-github">
                    GitHub username (optional)
                  </label>
                  <input
                    id="join-github"
                    type="text"
                    className={styles.input}
                    placeholder="@username"
                    value={githubUser}
                    onChange={(e) => setGithubUser(e.target.value)}
                    autoComplete="username"
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.label} htmlFor="join-note">
                    What are you interested in? (optional)
                  </label>
                  <textarea
                    id="join-note"
                    rows={3}
                    className={styles.textarea}
                    placeholder="A short note about what you would like to work on."
                    value={intentNote}
                    onChange={(e) => setIntentNote(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={loading}
                >
                  <span>{loading ? "Creating account..." : "Create account"}</span>
                  <span className={styles.btnArrow}>→</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <div className={styles.footer}>
          <span className={styles.footerTag}>
            {mode === "signin" ? "Advait sign in" : "Advait account registration"}
          </span>
          <span className={styles.footerText}>
            Advait Collective · 2026 Term
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense fallback={<div className={styles.container} />}>
      <AuthGateway />
    </Suspense>
  );
}
