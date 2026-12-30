"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { FaqAiMark } from "@/components/FaqAiMark";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

type AuthMode = "signin" | "signup" | "reset";

export function AuthView({ initialMode }: { initialMode: "signin" | "signup" }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);
  const announcerRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<AuthMode>(initialMode);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Modern Web Guidance: sync aria-invalid & aria-describedby with :user-invalid,
  // and announce newly invalid fields via one polite live region.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    const flagged = new WeakSet<Element>();
    const announced = new WeakSet<Element>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announceError = (el: HTMLInputElement) => {
      const errEl = el.dataset.error ? document.getElementById(el.dataset.error) : null;
      if (!errEl || !announcerRef.current) return;
      const label = el.labels?.[0]?.textContent?.trim();
      const text = errEl.textContent?.replace(/\s+/g, " ").trim() || "";
      clearTimeout(timer);
      announcerRef.current.textContent = "";
      timer = setTimeout(() => {
        if (announcerRef.current) {
          announcerRef.current.textContent = label ? `${label}: ${text}` : text;
        }
      }, 450);
    };

    const syncAria = (target: EventTarget | null, announce = false) => {
      if (!(target instanceof HTMLInputElement)) return;
      const supportsUserInvalid =
        typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
      const isInvalid = supportsUserInvalid
        ? target.matches(":user-invalid")
        : target.classList.contains("user-invalid-fallback");

      if (isInvalid) {
        if (announce && !announced.has(target)) {
          announceError(target);
          announced.add(target);
        }
        target.setAttribute("aria-invalid", "true");
        linkError(target, true);
        flagged.add(target);
      } else if (flagged.has(target) || target.getAttribute("aria-invalid") !== "true") {
        target.setAttribute("aria-invalid", "false");
        linkError(target, false);
        flagged.delete(target);
        announced.delete(target);
      }
    };

    form.querySelectorAll("input").forEach((el) => syncAria(el));

    const onBlur = (e: FocusEvent) => syncAria(e.target, true);
    const onInput = (e: Event) => {
      if (e.target instanceof HTMLInputElement && e.target.hasAttribute("aria-invalid")) {
        syncAria(e.target);
      }
    };
    const onInvalid = (e: Event) => {
      if (e.target instanceof HTMLInputElement) {
        announced.add(e.target);
        syncAria(e.target);
      }
    };

    form.addEventListener("blur", onBlur, true);
    form.addEventListener("input", onInput);
    form.addEventListener("invalid", onInvalid, true);

    return () => {
      clearTimeout(timer);
      form.removeEventListener("blur", onBlur, true);
      form.removeEventListener("input", onInput);
      form.removeEventListener("invalid", onInvalid, true);
    };
  }, [mode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();

      if (mode === "reset") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          }
        );
        if (resetErr) throw resetErr;
        setMessage("Password reset link sent — check your inbox.");
        return;
      }

      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: fullName.trim() ? { full_name: fullName.trim() } : undefined,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push("/dashboard");
          router.refresh();
        } else {
          setMessage(
            "Account created! Check your email to confirm your address, then sign in."
          );
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f7f7f4]">
      {/* Polite live region for accessible post-interaction errors */}
      <div
        ref={announcerRef}
        aria-live="polite"
        className="visually-hidden"
      />

      {/* Left Brand Showcase Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 xl:col-span-5 flex-col justify-between bg-[#0b1020] text-slate-100 p-10 xl:p-12 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
        />

        <div className="relative">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-white font-semibold tracking-tight"
          >
            <FaqAiMark className="h-8 w-8 rounded-[9px]" />
            <span className="text-base">FAQ AI</span>
          </Link>

          <h2 className="mt-12 text-3xl xl:text-4xl font-semibold tracking-tight leading-[1.12] text-white">
            Answers your visitors can{" "}
            <span className="font-serif italic font-normal text-indigo-300">
              verify
            </span>
            , not just read.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 max-w-sm">
            Build structured FAQs through guided choice questions, then serve
            strictly grounded RAG chat backed by Supabase pgvector and Google
            Gemini.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>Choice-driven interview from prompts, PDFs, DOCX, or URLs</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Curated-only RAG with exact inline citation pills</span>
            </li>
            <li className="flex items-start gap-2.5">
              <TrendingUp className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>Automatic Gaps Queue when a question isn&apos;t covered yet</span>
            </li>
          </ul>
        </div>

        {/* Realistic Grounded Answer Preview Card */}
        <div className="relative mt-10 rounded-2xl border border-slate-700/80 bg-slate-900/75 p-4 backdrop-blur-sm">
          <p className="text-xs text-slate-400 mb-2">Visitor asked:</p>
          <p className="text-xs font-medium text-white">
            &ldquo;Can I edit my FAQ without breaking the live link?&rdquo;
          </p>
          <div className="mt-3 rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-200 leading-relaxed">
            Yes — draft edits live separately and never affect visitors until you
            click Publish to promote a new snapshot.
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                [Publishing] Draft vs. live snapshots
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Focused Auth Column (form first for mobile keyboard clearance) */}
      <main className="lg:col-span-7 flex flex-col justify-start lg:justify-center px-4 py-8 sm:px-8 sm:py-12">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-between mb-6 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-semibold text-slate-900"
            >
              <FaqAiMark className="h-7 w-7" />
              <span>FAQ AI</span>
            </Link>
            <Link href="/" className="text-xs font-medium text-slate-600 hover:text-slate-900">
              Back home
            </Link>
          </div>

          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              {mode === "signup"
                ? "Create your account"
                : mode === "reset"
                ? "Reset your password"
                : "Sign in to FAQ AI"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === "signup"
                ? "Start turning notes, docs, and URLs into grounded FAQs."
                : mode === "reset"
                ? "Enter your account email and we'll send a reset link."
                : "Welcome back. Manage your FAQ docs and Gaps queue."}
            </p>

            <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === "signup" && (
                <div className="auth-field">
                  <label
                    htmlFor="full-name"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Name <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="full-name"
                    name="full-name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ada Obi"
                    className="auth-input w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition"
                  />
                </div>
              )}

              <div className="auth-field">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-800"
                >
                  Email address
                </label>
                {/* Hint placed above input so autocomplete/keyboard never obscures it */}
                <span id="email-hint" className="block text-xs text-slate-500 mt-0.5 mb-1.5">
                  Format: you@example.com
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint={mode === "reset" ? "done" : "next"}
                  aria-describedby="email-hint"
                  data-error="email-error"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="auth-input w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition"
                />
                <div id="email-error" className="field-error-msg">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Enter an email address in the format you@example.com.</span>
                </div>
              </div>

              {mode !== "reset" && (
                <div className="auth-field">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="password"
                      className="block text-sm font-medium text-slate-800"
                    >
                      Password
                    </label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("reset");
                          setError(null);
                          setMessage(null);
                        }}
                        className="text-xs font-medium text-indigo-700 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  {mode === "signup" && (
                    <span
                      id="password-rules"
                      className="password-rules block text-xs text-slate-500 mt-0.5 mb-1.5"
                    >
                      At least 8 characters. Password pasting and managers are supported.
                    </span>
                  )}

                  <div className={`relative ${mode === "signin" ? "mt-1.5" : ""}`}>
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={mode === "signup" ? 8 : 6}
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                      enterKeyHint="done"
                      aria-describedby={mode === "signup" ? "password-rules" : undefined}
                      data-error="password-error"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === "signup"
                          ? "At least 8 characters"
                          : "Enter your password"
                      }
                      className="auth-input w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div id="password-error" className="field-error-msg">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {mode === "signup"
                        ? "Use at least 8 characters for your password."
                        : "Enter your password (at least 6 characters)."}
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                  ? "Send reset link"
                  : "Sign in"}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
              {mode === "signup" ? (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    Sign in
                  </Link>
                </>
              ) : mode === "reset" ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setMessage(null);
                  }}
                  className="font-semibold text-indigo-700 hover:underline"
                >
                  Back to sign in
                </button>
              ) : (
                <>
                  New to FAQ AI?{" "}
                  <Link
                    href="/signup"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                      setMessage(null);
                    }}
                    className="font-semibold text-indigo-700 hover:underline"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
