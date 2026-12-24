"use client";

import { motion } from "motion/react";
import { ArrowRight, Cloud, KeyRound, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Mode = "login" | "signup";
interface Status {
  hasAccounts: boolean;
  signupAllowed: boolean;
  cloud: boolean;
}

function Field({
  icon: Icon,
  label,
  hint,
  ...input
}: { icon: typeof UserRound; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-xs text-muted">
        {label}
        {hint && <span className="text-2xs text-faint">{hint}</span>}
      </span>
      <span className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-3 transition-colors focus-within:border-accent/60 focus-within:bg-bg/80">
        <Icon className="size-3.5 shrink-0 text-faint" />
        <input {...input} className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-faint focus-visible:outline-none" />
      </span>
    </label>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((s: Status) => {
        setStatus(s);
        // Brand-new install with nowhere else to find accounts: go straight to sign-up.
        // With cloud storage, your account may already exist there, so stay on login.
        if (mode === "login" && !s.hasAccounts && !s.cloud && s.signupAllowed) router.replace("/signup");
      })
      .catch(() => {});
  }, [mode, router]);

  const signup = mode === "signup";
  const first = signup && status && !status.hasAccounts;
  const closed = signup && status && !status.signupAllowed;
  const mismatch = signup && confirm.length > 0 && confirm !== password;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signup && password !== confirm) {
      setError("The passwords don't match");
      setShake((s) => s + 1);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Something went wrong");
      const next = params.get("next");
      // Full reload: nothing cached from a previous account survives.
      window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : String(err));
      setShake((s) => s + 1);
      setPassword("");
      setConfirm("");
    }
  };

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, x: shake ? [0, -8, 8, -5, 5, 0] : 0 }}
      transition={{ duration: 0.35 }}
      className="w-full max-w-sm rounded-2xl border border-line bg-surface p-7 shadow-2xl shadow-black/50"
    >
      <div className="mb-5 flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-xp text-sm font-bold text-white shadow-[0_0_20px_-4px] shadow-accent">
          T
        </span>
        <span className="text-[15px] font-semibold tracking-tight text-fg">Thuwi</span>
      </div>

      <h1 className="text-[17px] font-semibold tracking-tight text-fg">{signup ? (first ? "Create your account" : "Create an account") : "Welcome back"}</h1>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {signup
          ? first
            ? "You're the first one here. Anything already in this Thuwi becomes yours."
            : "Every account has its own projects, habits, ranks and backups."
          : status?.cloud && !status.hasAccounts
            ? "New device? Log in with your Thuwi account and your data comes down from the cloud."
            : "Log in to pick up where you left off."}
      </p>

      {closed ? (
        <div className="mt-5 rounded-lg border border-line bg-bg/40 p-3 text-xs text-fg-2">
          Sign-up is turned off on this server. Ask its owner, or{" "}
          <Link href="/login" className="text-accent-2 hover:underline">
            log in
          </Link>
          .
        </div>
      ) : (
        <div className="mt-5 space-y-3.5">
          <Field
            icon={UserRound}
            label="Username"
            hint={signup ? "3–32 characters" : undefined}
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
          />
          <Field
            icon={KeyRound}
            label="Password"
            hint={signup ? "8+ characters" : undefined}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
          />
          {signup && (
            <Field
              icon={KeyRound}
              label="Confirm password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          )}
        </div>
      )}

      {(error || mismatch) && <div className="mt-2.5 text-xs text-hp">{error || "The passwords don't match"}</div>}

      {!closed && (
        <button
          disabled={busy || !username || !password || (signup && (password.length < 8 || !confirm))}
          className={cn(
            "mt-5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent text-[13px] font-medium text-white hover:bg-[#6b77e0] disabled:opacity-50",
          )}
        >
          {busy ? (signup ? "Creating…" : status?.cloud ? "Fetching your data…" : "Logging in…") : signup ? "Create account" : "Log in"}
          {!busy && <ArrowRight className="size-3.5" />}
        </button>
      )}

      {status?.cloud && (
        <div className="mt-3 flex items-center justify-center gap-1.5 text-2xs text-faint">
          <Cloud className="size-3" /> Synced with your cloud storage
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4 text-center text-xs text-muted">
        {signup ? (
          status?.hasAccounts !== false && (
            <>
              Already have an account?{" "}
              <Link href="/login" className="text-accent-2 hover:underline">
                Log in
              </Link>
            </>
          )
        ) : status?.signupAllowed === false ? (
          <span className="text-faint">Sign-up is turned off on this server</span>
        ) : (
          <>
            New here?{" "}
            <Link href="/signup" className="text-accent-2 hover:underline">
              Create an account
            </Link>
          </>
        )}
      </div>
    </motion.form>
  );
}

export function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 [background-image:radial-gradient(ellipse_at_top,rgba(94,106,210,0.12),transparent_60%)]">
      {children}
    </div>
  );
}
