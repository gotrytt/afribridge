"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, Mail, User as UserIcon } from "lucide-react";
import { useFirebase } from "@/lib/firebase/provider";

export function AuthPortal({ initialMode }: { initialMode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const {
    authReady,
    firebaseUser,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useFirebase();

  const [mode, setMode] = useState<"sign-in" | "sign-up" | "reset">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authReady && firebaseUser) {
      router.replace(nextPath);
    }
  }, [authReady, firebaseUser, router, nextPath]);

  async function handleGoogle() {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const synced = await signInWithGoogle();
      if (synced) {
        router.push(nextPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setPending(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "reset") {
        await sendPasswordReset(email);
        setNotice("Password reset instructions sent to your email.");
        setMode("sign-in");
        setPending(false);
        return;
      }
      if (mode === "sign-up") {
        await signUpWithEmail(name, email, password);
        router.push(nextPath);
        return;
      }
      await signInWithEmail(email, password);
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand-wordmark">
            Afri<span>Bridge</span>
          </Link>
          <div className="shrink-0">
            <Link href="/marketplace" className="btn btn-secondary">
              Explore catalogue
            </Link>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 grid lg:grid-cols-12 gap-10 items-center">
        <section className="lg:col-span-6 space-y-6 reveal-enter">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#b85d38]">
            Lagos · Abuja · London
          </p>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14211a] leading-[1.08]">
            Authentic Nigerian craft, ready for instant UK checkout.
          </h1>
          <p className="text-base text-[#5c6a61] leading-relaxed max-w-xl">
            Sign in to browse ready-to-buy textiles, botanical skincare, small-batch
            pantry goods and Kano leatherwork, add directly to your bag, and pay
            securely via Stripe.
          </p>
          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[rgba(20,33,26,0.09)]">
            <div>
              <div className="text-xl font-bold num text-[#14211a]">18+</div>
              <div className="text-xs text-[#5c6a61] mt-0.5">
                Ready-to-ship listings
              </div>
            </div>
            <div>
              <div className="text-xl font-bold num text-[#14211a]">5–7d</div>
              <div className="text-xs text-[#5c6a61] mt-0.5">
                Tracked UK air dispatch
              </div>
            </div>
            <div>
              <div className="text-xl font-bold num text-[#14211a]">Stripe</div>
              <div className="text-xs text-[#5c6a61] mt-0.5">
                Direct GBP card checkout
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6">
          <div className="surface-card p-7 sm:p-9 max-w-md mx-auto shadow-sm reveal-enter">
            {mode !== "reset" && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f3f2ec] mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-in");
                    setError(null);
                  }}
                  className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                    mode === "sign-in"
                      ? "bg-white text-[#14211a] shadow-sm"
                      : "text-[#5c6a61] hover:text-[#14211a]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-up");
                    setError(null);
                  }}
                  className={`py-2 text-sm font-semibold rounded-lg transition-colors ${
                    mode === "sign-up"
                      ? "bg-white text-[#14211a] shadow-sm"
                      : "text-[#5c6a61] hover:text-[#14211a]"
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            <h2 className="text-2xl font-bold text-[#14211a]">
              {mode === "sign-in"
                ? "Welcome back"
                : mode === "sign-up"
                  ? "Create your buyer account"
                  : "Reset your password"}
            </h2>
            <p className="mt-1.5 text-sm text-[#5c6a61]">
              {mode === "reset"
                ? "Enter your email address to receive a password reset link."
                : "Instant access to curated Nigerian products and Stripe checkout."}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mt-4 p-3 rounded-xl bg-[#eef7f0] border border-[#cfe5d4] text-[#176b4b] text-sm flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {mode !== "reset" && (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={handleGoogle}
                  className="mt-5 w-full btn btn-secondary py-3 justify-center font-semibold"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-[#8a978e]">
                  <span className="flex-1 h-px bg-[rgba(20,33,26,0.09)]" />
                  <span>or with email</span>
                  <span className="flex-1 h-px bg-[rgba(20,33,26,0.09)]" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "sign-up" && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-[#14211a] mb-1.5"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="w-4 h-4 text-[#8a978e] absolute left-3.5 top-3"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Amara Okafor"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#14211a] mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#8a978e] absolute left-3.5 top-3"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm"
                  />
                </div>
              </div>

              {mode !== "reset" && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-[#14211a]"
                    >
                      Password
                    </label>
                    {mode === "sign-in" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("reset");
                          setError(null);
                        }}
                        className="text-xs font-medium text-[#176b4b] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#8a978e] absolute left-3.5 top-3"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={pending}
                className="btn btn-primary w-full py-3 mt-1"
              >
                <span>
                  {pending
                    ? "Please wait…"
                    : mode === "sign-in"
                      ? "Sign in and shop"
                      : mode === "sign-up"
                        ? "Create account & browse products"
                        : "Send reset link"}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {mode === "reset" && (
                <button
                  type="button"
                  onClick={() => setMode("sign-in")}
                  className="btn btn-ghost w-full"
                >
                  Back to sign in
                </button>
              )}
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
