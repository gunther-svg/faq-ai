"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { RagChatPanel } from "@/components/RagChatPanel";
import type { FaqVersion } from "@/lib/types";
import { ChevronDown, Search, Sparkles } from "lucide-react";

interface Props {
  doc: {
    id: string;
    title: string;
    slug: string;
    description: string;
  };
  version: FaqVersion;
}

export function PublicFaqView({ doc, version }: Props) {
  const [search, setSearch] = useState("");
  const [openIds, setOpenIds] = useState<string[]>(() => {
    const first = version.snapshot_json.categories[0]?.items[0]?.id;
    return first ? [first] : [];
  });
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return version.snapshot_json.categories;
    return version.snapshot_json.categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (it) =>
            it.question.toLowerCase().includes(q) ||
            it.answer.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [search, version.snapshot_json.categories]);

  function toggleOpen(id: string) {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleCitationClick(itemId: string) {
    setOpenIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
    setHighlightId(itemId);
    setTimeout(() => {
      document.getElementById(`pub-item-${itemId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);
    setTimeout(() => setHighlightId(null), 2400);
  }

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-gray-900">
              {doc.title}
            </h1>
            {doc.description && (
              <p className="mt-0.5 text-sm text-gray-600">{doc.description}</p>
            )}
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            FAQ AI
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 items-start">
        {/* Left: Browseable FAQ Accordion */}
        <div className="lg:col-span-7 space-y-6">
          <div className="relative">
            <Search className="h-4 w-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {filteredCategories.map((cat) => (
            <section key={cat.id} className="space-y-2.5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                {cat.title}
              </h2>
              <div className="space-y-2">
                {cat.items.map((item) => {
                  const isOpen = openIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      id={`pub-item-${item.id}`}
                      className={`rounded-2xl border bg-white transition ${
                        highlightId === item.id
                          ? "border-indigo-500 ring-2 ring-indigo-100"
                          : "border-gray-200"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleOpen(item.id)}
                        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                      >
                        <span className="text-sm font-semibold text-gray-900">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-gray-400 transition ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 pt-0 text-sm leading-relaxed text-gray-700 whitespace-pre-wrap">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Right: Strict RAG Chat */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 h-[calc(100vh-110px)] min-h-[480px]">
          <RagChatPanel
            docId={doc.id}
            scope="published"
            title="Ask FAQ AI"
            logGap={true}
            onCitationClick={handleCitationClick}
          />
        </div>
      </main>
    </div>
  );
}
