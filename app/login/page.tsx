"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import styles from "./login.module.css";

function AuthGateway() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTarget =
    requestedRedirect &&
    requestedRedirect.startsWith("/") &&
    !requestedRedirect.startsWith("//") &&
    !requestedRedirect.includes("\\")
      ? requestedRedirect
      : "/dashboard";
  const isLocked = searchParams.get("locked") === "true";
  const initialMode = searchParams.get("mode") === "join" ? "join" : "signin";

  const [mode, setMode] = useState<"signin" | "join">(initialMode);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resendNotice, setResendNotice] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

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

  const [errorMsg, setErrorMsg] = useState("");
  const authMessages: Record<string, string> = {
    verified: "Email verified. You can now sign in.",
    "verification-sent": "Check your inbox for a verification link before signing in.",
    "verification-invalid": "That verification link is invalid, expired, or already used.",
    "verification-unavailable": "Email verification is unavailable right now. Please try again later.",
    "provider-failed": "Sign-in could not be completed. Try again or use email and password.",
    "provider-unavailable": "That sign-in provider is not configured yet.",
  };
  const authStatus = searchParams.get("auth");
  const noticeMsg = resendNotice || (authStatus ? authMessages[authStatus] ?? "" : "");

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
        setNeedsVerification(data.code === "EMAIL_NOT_VERIFIED");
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
      router.replace(target);
      router.refresh();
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

      setVerificationSent(true);
      setErrorMsg("");
      setLoading(false);
    } catch {
      setLoading(false);
      setErrorMsg("Network error. Please try again.");
    }
  };

  const handleResendVerification = async (targetEmail: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not resend verification email.");
      } else {
        setResendNotice(data.message || "Check your inbox for a verification link.");
        setNeedsVerification(false);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const oauthButtons = (
    <div className={styles.oauthStack}>
      <a
        className={styles.oauthBtn}
        href={`/api/auth/google?redirect=${encodeURIComponent(redirectTarget)}`}
      >
        Continue with Google
      </a>
      <a
        className={styles.oauthBtn}
        href={`/api/auth/github?redirect=${encodeURIComponent(redirectTarget)}`}
      >
        Continue with GitHub
      </a>
      <a
        className={styles.oauthBtn}
        href={`/api/auth/microsoft?redirect=${encodeURIComponent(redirectTarget)}`}
      >
        Continue with Microsoft
      </a>
    </div>
  );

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
        {noticeMsg && (
          <div role="status" className={styles.statusMessage}>
            {noticeMsg}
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
              <div role="alert" className={styles.errorMessage}>
                Error: {errorMsg}
              </div>
            )}

            {oauthButtons}

            {needsVerification && (
              <button
                type="button"
                className={styles.resendBtn}
                onClick={() => handleResendVerification(email)}
                disabled={loading || !email.trim()}
              >
                Resend verification email
              </button>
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
                  Continue with a provider or register by email. Email sign-up requires a verification link.
                </p>
              </div>

              {verificationSent ? (
                <div className={styles.submittedCard} role="status">
                  <span className={styles.submittedBadge}>VERIFICATION REQUIRED</span>
                  <h3 className={styles.submittedTitle}>Check your email</h3>
                  <p className={styles.submittedDesc}>
                    We sent a one-time verification link to {joinEmail}. It expires in 30 minutes.
                  </p>
                  <button
                    type="button"
                    className={styles.resendBtn}
                    onClick={() => handleResendVerification(joinEmail)}
                    disabled={loading || !joinEmail.trim()}
                  >
                    {loading ? "Sending..." : "Resend verification email"}
                  </button>
                </div>
              ) : (
                <>
                  {oauthButtons}
                  <div className={styles.divider}>
                    <span className={styles.dividerLine} />
                    <span className={styles.dividerText}>or sign up with email</span>
                    <span className={styles.dividerLine} />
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
                </>
              )}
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
