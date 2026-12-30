import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { FaqAiMark } from "@/components/FaqAiMark";
import { LandingSandbox } from "@/components/LandingSandbox";
import { LandingAccordion } from "@/components/LandingAccordion";
import {
  ArrowRight,
  Download,
  FileText,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f7f4]">
      <Navbar userEmail={user?.email} showSectionLinks />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden hero-grid border-b border-slate-200/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-indigo-500/10 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-24">
            <div className="mx-auto max-w-3xl text-center animate-rise">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/90 px-3.5 py-1 text-xs font-medium text-indigo-800 shadow-2xs mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Guided FAQ Creator + Strictly Grounded RAG
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-6xl sm:leading-[1.06]">
                Turn scattered docs into answers people{" "}
                <span className="font-serif italic font-normal text-indigo-700">
                  can actually trust.
                </span>
              </h1>

              <p className="mt-6 text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl mx-auto">
                Start with a topic, PDFs, or a website URL. Answer quick single &amp;
                multiple-choice questions to generate a clean FAQ — then publish a
                curated-only RAG assistant that cites every answer and tracks what&apos;s missing.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={user ? "/dashboard" : "/signup"}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition"
                >
                  {user ? "Open your dashboard" : "Start building free"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#sandbox"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition"
                >
                  Try interactive demo
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Zero ungrounded guesses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-indigo-600" />
                  PDF · DOCX · MD · TXT
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-indigo-600" />
                  Shallow URL crawl
                </span>
              </div>
            </div>

            {/* Interactive Product Sandbox */}
            <div
              id="sandbox"
              className="mt-14 scroll-mt-24 animate-rise animate-rise-delay-1"
            >
              <LandingSandbox />
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section
          id="features"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 scroll-mt-16"
        >
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-700">
              One closed loop
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Designed so your FAQ gets sharper every week.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-12">
            {/* Wide card 1 */}
            <div className="md:col-span-7 rounded-3xl border border-slate-200 bg-white p-7 flex flex-col justify-between">
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 mb-5">
                  <Sparkles className="h-5 w-5" />
                </span>
                <h3 className="text-xl font-semibold text-slate-900">
                  Adaptive single &amp; multi-choice interviews
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 max-w-xl">
                  Skip blank-page paralysis. Pick Quick (4–6 Qs), Standard (8–12 Qs),
                  or Deep depth. The AI reads your uploaded docs or crawled pages, spots
                  what&apos;s ambiguous, and interviews you with fast clickable chips +
                  optional free text.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Audience tone", "Exceptions", "Pricing rules", "Edge cases"].map(
                  (chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-slate-200 bg-[#f7f7f4] px-3 py-1 text-xs font-medium text-slate-700"
                    >
                      {chip}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Narrow dark showcase card */}
            <div className="md:col-span-5 rounded-3xl bg-[#0b1020] text-slate-100 p-7 flex flex-col justify-between">
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 mb-5">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h3 className="text-xl font-semibold text-white">
                  Strict curated-only RAG
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  Raw uploads stay private for generation only. Visitor chat uses
                  hybrid pgvector + full-text search over your approved FAQ snapshot
                  with two-gate grounding verification.
                </p>
              </div>
              <p className="mt-6 font-mono text-[11px] text-emerald-400">
                ✓ exact item citations · ✓ &ldquo;not covered yet&rdquo; fallback
              </p>
            </div>

            {/* Bottom 3 equal cards */}
            <div className="md:col-span-4 rounded-3xl border border-slate-200 bg-white p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 mb-4">
                <TrendingUp className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                Gaps Queue loop
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Unanswered visitor questions are deduplicated semantically and counted.
                Draft an answer with AI and republish in seconds.
              </p>
            </div>

            <div className="md:col-span-4 rounded-3xl border border-slate-200 bg-white p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800 mb-4">
                <Layers className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                Draft &amp; snapshot safety
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Edit inline and test against Draft RAG side-by-side without ever
                disrupting visitors on your live published link.
              </p>
            </div>

            <div className="md:col-span-4 rounded-3xl border border-slate-200 bg-white p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 mb-4">
                <Download className="h-4.5 w-4.5" />
              </span>
              <h3 className="text-base font-semibold text-slate-900">
                Share &amp; export anywhere
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Private, Unlisted, or Public share links — plus one-click export to
                Markdown, standalone HTML, JSON, and print-ready PDF.
              </p>
            </div>
          </div>
        </section>

        {/* Native accessible FAQ Accordion */}
        <LandingAccordion />

        {/* Closing CTA Band */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-[#0b1020] px-6 py-14 sm:px-12 sm:py-16 text-center text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.28),transparent_58%)]"
            />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Ready to build your first{" "}
                <span className="font-serif italic font-normal text-indigo-300">
                  grounded
                </span>{" "}
                FAQ?
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-300">
                Go from rough notes or a live URL to a published, chat-ready FAQ in
                minutes — powered by Google Gemini and Supabase pgvector.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={user ? "/dashboard" : "/signup"}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-indigo-50 transition"
                >
                  {user ? "Go to Dashboard" : "Create free account"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!user && (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-6 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Sign in
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <FaqAiMark className="h-5 w-5" />
            <span>FAQ AI</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-slate-900">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-slate-900">
              Create account
            </Link>
            <a href="#faq" className="hover:text-slate-900">
              FAQ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
