import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Globe,
  MessageSquareQuote,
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
    <div className="min-h-screen flex flex-col bg-[#fafafa]">
      <Navbar userEmail={user?.email} />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Guided FAQ Creator + Strict RAG Chat
            </div>
            <h1 className="text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl sm:leading-[1.12]">
              Build a curated FAQ through smart questions. Let anyone chat with it.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-gray-600">
              Start from a topic prompt, upload docs, or shallow-crawl a website.
              Answer a few single and multiple-choice questions to generate a clean,
              categorized FAQ — then publish a strictly grounded RAG assistant that
              cites exact entries and logs what&apos;s missing.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={user ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition"
              >
                {user ? "Open Dashboard" : "Create your first FAQ"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-medium text-gray-800 hover:bg-gray-50 transition"
              >
                Sign in
              </Link>
            </div>
          </div>

          {/* 3-Step Visual Loop Preview */}
          <div className="mt-16 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-gray-900">
                1. Choice-Driven Interview
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Upload PDFs/DOCX/MD, paste notes, or shallow-crawl a site. Answer
                adaptive single &amp; multi-choice chips at Quick, Standard, or Deep
                depth — or hit Generate anytime.
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-gray-900">
                2. Curated-Only RAG Truth
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Edit inline, organize into categories, export to MD/HTML/JSON/PDF,
                and publish immutable snapshots. Visitors chat with RAG that{" "}
                <span className="font-medium text-gray-800">only</span> retrieves
                from your approved FAQ.
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <TrendingUp className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-gray-900">
                3. Unanswered Gaps Queue
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                When RAG says &ldquo;not covered yet,&rdquo; it groups and counts
                those questions automatically so you can draft an answer with AI and
                close the gap in one click.
              </p>
            </div>
          </div>

          {/* Supported Inputs strip */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareQuote className="h-4 w-4 text-gray-400" />
              Topic Prompt
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-gray-400" />
              PDF, DOCX, TXT, MD
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-gray-400" />
              Shallow URL Crawl
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-gray-400" />
              Private / Unlisted / Public Links
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
