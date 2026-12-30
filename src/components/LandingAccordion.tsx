"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

const ITEMS = [
  {
    q: "How is FAQ AI different from dropping a PDF into a generic chatbot?",
    a: "Generic chatbots guess across messy source files and hallucinate when policy details are ambiguous. FAQ AI interviews you with quick single and multiple-choice questions to lock down exact facts, then restricts RAG retrieval strictly to your curated, published FAQ entries.",
  },
  {
    q: "Can visitors see my raw uploaded PDFs or crawled pages?",
    a: "Never. Source materials (uploads, notes, and shallow-crawled pages) are creator-only inputs for the AI interview and FAQ generator. Both the draft test chat and the live share link search only the curated FAQ index.",
  },
  {
    q: "What happens when someone asks a question my FAQ doesn't cover?",
    a: "Instead of making up an answer, RAG AI replies that the topic isn't covered yet, shows the closest related entries if any exist, and logs the anonymized question to your Gaps Queue — grouped by similarity with a hit count so you know what to add next.",
  },
  {
    q: "Can I edit the live FAQ safely without breaking my shared link?",
    a: "Yes. Every edit stays in your working Draft (with its own side-by-side RAG test chat). Visitors on your Private, Unlisted, or Public link always see your latest published version snapshot until you click Publish again.",
  },
  {
    q: "What formats can I import and export?",
    a: "Import from a topic prompt, pasted notes, PDF, DOCX, TXT, MD, or a same-domain shallow URL crawl (depth 1, up to 12 pages). Export your finished FAQ as Markdown, standalone HTML, JSON, or print-ready PDF.",
  },
];

export function LandingAccordion() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [allOpen, setAllOpen] = useState(false);

  function syncAllOpenState() {
    const details = containerRef.current?.querySelectorAll("details");
    if (!details || details.length === 0) return;
    setAllOpen(Array.from(details).every((d) => d.open));
  }

  function handleToggleAll() {
    const details = containerRef.current?.querySelectorAll("details");
    if (!details) return;
    const next = !allOpen;
    details.forEach((d) => {
      d.open = next;
    });
    setAllOpen(next);
  }

  return (
    <section
      id="faq"
      aria-labelledby="landing-faq-heading"
      className="mx-auto max-w-4xl px-4 py-20 sm:px-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-700">
            Questions
          </p>
          <h2
            id="landing-faq-heading"
            className="mt-2 text-3xl font-semibold tracking-tight text-slate-900"
          >
            Built with our own standards
          </h2>
        </div>

        <button
          type="button"
          onClick={handleToggleAll}
          aria-expanded={allOpen}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
        >
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>

      <div ref={containerRef} className="faq-accordion space-y-3">
        {ITEMS.map((item, idx) => (
          <details
            key={item.q}
            open={idx === 0}
            onToggle={syncAllOpenState}
            className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs transition hover:border-slate-300"
          >
            <summary className="text-sm font-semibold text-slate-900 select-none">
              <ChevronDown
                className="faq-chevron h-4 w-4 text-indigo-600"
                aria-hidden="true"
              />
              <span>{item.q}</span>
            </summary>
            <div className="pl-7 pt-3 text-sm leading-relaxed text-slate-600">
              {item.a}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
