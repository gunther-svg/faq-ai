"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ListChecks,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";

type DemoTab = "interview" | "rag" | "gaps";

const AUDIENCES = [
  { id: "shoppers", label: "Retail customers" },
  { id: "devs", label: "Technical teams" },
  { id: "internal", label: "Internal staff" },
];

const POLICIES = [
  { id: "30days", label: "30-day free returns" },
  { id: "exchange", label: "Exchanges only" },
  { id: "damaged", label: "Instant replacement if damaged" },
];

const RAG_PRESETS = [
  {
    q: "How long do I have to return an order?",
    answered: true,
    answer:
      "You have 30 days from delivery to return unused items in original packaging for a full refund. Damaged items are replaced immediately at no cost.",
    citation: "[Returns & Care] What is your return policy?",
  },
  {
    q: "Where do you ship from?",
    answered: true,
    answer:
      "Orders ship from our Lagos studio within 2 business days via tracked courier across Nigeria and international destinations.",
    citation: "[Shipping] Dispatch & transit times",
  },
  {
    q: "Do you offer wholesale pricing?",
    answered: false,
    answer:
      "This isn't covered in this FAQ yet. I can only answer from the curated FAQ document.",
    citation: null,
  },
];

const INITIAL_GAPS = [
  {
    id: "g1",
    q: "Do you offer wholesale pricing?",
    hits: 14,
    draft: "Yes — orders of 25+ pieces qualify for tiered studio pricing. Email wholesale@example.com for the line sheet.",
  },
  {
    id: "g2",
    q: "Are your ceramic glazes dishwasher safe?",
    hits: 9,
    draft: "All stoneware pieces are fired with food-safe glaze and are top-rack dishwasher safe; handwashing preserves matte finishes.",
  },
];

export function LandingSandbox() {
  const [tab, setTab] = useState<DemoTab>("interview");

  // Interview state
  const [audience, setAudience] = useState("shoppers");
  const [policies, setPolicies] = useState<string[]>(["30days", "damaged"]);

  // RAG state
  const [selectedRagIdx, setSelectedRagIdx] = useState(0);

  // Gaps state
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);

  function togglePolicy(id: string) {
    setPolicies((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((p) => p !== id)
          : prev
        : [...prev, id]
    );
  }

  const toneLine =
    audience === "shoppers"
      ? "friendly, plain-language policy"
      : audience === "devs"
      ? "concise, SLA-focused documentation"
      : "clear internal SOP guidance";

  const policySummary = [
    policies.includes("30days") ? "free returns within 30 days of delivery" : null,
    policies.includes("exchange") ? "size or color exchanges within 14 days" : null,
    policies.includes("damaged")
      ? "instant replacement if an item arrives damaged"
      : null,
  ]
    .filter(Boolean)
    .join(", plus ");

  const activeRag = RAG_PRESETS[selectedRagIdx];
  const openGapCount = INITIAL_GAPS.filter((g) => !resolvedIds.includes(g.id)).length;

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_70px_-28px_rgba(15,23,42,0.18)] overflow-hidden">
      {/* Window bar + interactive mode tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/90 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="ml-2 text-xs font-mono text-slate-500">faq-ai / studio</span>
        </div>

        <div
          role="tablist"
          aria-label="Interactive product preview"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
        >
          <button
            role="tab"
            type="button"
            aria-selected={tab === "interview"}
            onClick={() => setTab("interview")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "interview"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Choice Interview
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === "rag"}
            onClick={() => setTab("rag")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "rag"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Strict RAG Chat
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === "gaps"}
            onClick={() => setTab("gaps")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "gaps"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Gaps Queue
            {openGapCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                  tab === "gaps"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {openGapCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab panels */}
      <div className="p-5 sm:p-7">
        {tab === "interview" && (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  Q1 · Single choice
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  Who will read and chat with this FAQ?
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {AUDIENCES.map((opt) => {
                    const active = audience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAudience(opt.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  Q2 · Multiple choice
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  Which return rules should we state?
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {POLICIES.map((opt) => {
                    const active = policies.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => togglePolicy(opt.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-indigo-600 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-600"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-indigo-600" />}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-[#f7f7f4] p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-3">
                <span className="inline-flex items-center gap-1.5 text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live drafted entry
                </span>
                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5">
                  {toneLine.split(",")[0]}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">
                  What is your return &amp; replacement policy?
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Written as {toneLine}: We offer {policySummary}. Reach out with
                  your order number so our team can help quickly.
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === "rag" && (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Click a visitor question to test grounding:
              </p>
              {RAG_PRESETS.map((preset, idx) => (
                <button
                  key={preset.q}
                  type="button"
                  onClick={() => setSelectedRagIdx(idx)}
                  className={`w-full rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition ${
                    selectedRagIdx === idx
                      ? "border-indigo-600 bg-indigo-50/70 text-indigo-950"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{preset.q}</span>
                    {!preset.answered && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Missing
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-[#f7f7f4] p-4 sm:p-5 space-y-3">
              <div className="flex justify-end">
                <div className="rounded-2xl bg-slate-900 px-4 py-2 text-xs font-medium text-white max-w-[85%]">
                  {activeRag.q}
                </div>
              </div>
              <div
                className={`rounded-2xl border p-4 text-xs leading-relaxed ${
                  activeRag.answered
                    ? "border-slate-200 bg-white text-slate-800"
                    : "border-amber-200 bg-amber-50 text-amber-950"
                }`}
              >
                <p>{activeRag.answer}</p>
                {activeRag.answered ? (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                      <ShieldCheck className="h-3 w-3" />
                      {activeRag.citation}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      CURATED-ONLY RAG
                    </span>
                  </div>
                ) : (
                  <div className="mt-3 pt-2.5 border-t border-amber-200/70 flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Automatically logged to the creator&apos;s Gaps Queue.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === "gaps" && (
          <div className="space-y-3">
            {INITIAL_GAPS.map((gap) => {
              const resolved = resolvedIds.includes(gap.id);
              return (
                <div
                  key={gap.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#f7f7f4] p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          resolved
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {resolved ? "Added to FAQ" : "Open gap"}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        Asked {gap.hits} times
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{gap.q}</p>
                    <p className="mt-1 text-xs text-slate-600">{gap.draft}</p>
                  </div>
                  <button
                    type="button"
                    disabled={resolved}
                    onClick={() => setResolvedIds((prev) => [...prev, gap.id])}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                      resolved
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-indigo-600 text-white hover:bg-indigo-700"
                    }`}
                  >
                    {resolved ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Published
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Add to FAQ
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
