"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toHtml, toMarkdown } from "@/lib/export";
import { RagChatPanel } from "@/components/RagChatPanel";
import { ChannelsCard } from "@/components/ChannelsCard";
import type {
  FaqCategory,
  FaqChannel,
  FaqDoc,
  FaqItem,
  FaqVersion,
  SnapshotCategory,
  UnansweredGap,
  Visibility,
} from "@/lib/types";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

interface Props {
  initialDoc: FaqDoc;
  initialCategories: FaqCategory[];
  initialItems: FaqItem[];
  initialVersions: FaqVersion[];
  initialGaps: UnansweredGap[];
  initialChannels: FaqChannel[];
}

export function FaqWorkspace({
  initialDoc,
  initialCategories,
  initialItems,
  initialVersions,
  initialGaps,
  initialChannels,
}: Props) {
  const [doc, setDoc] = useState<FaqDoc>(initialDoc);
  const [categories, setCategories] = useState<FaqCategory[]>(initialCategories);
  const [items, setItems] = useState<FaqItem[]>(initialItems);
  const [versions, setVersions] = useState<FaqVersion[]>(initialVersions);
  const [gaps, setGaps] = useState<UnansweredGap[]>(initialGaps);

  const [tab, setTab] = useState<"editor" | "gaps" | "share">("editor");
  const [highlightItemId, setHighlightItemId] = useState<string | null>(null);
  const [newCategoryTitle, setNewCategoryTitle] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [embedAccent, setEmbedAccent] = useState("#4338ca");
  const [embedPosition, setEmbedPosition] = useState<"right" | "left">("right");
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  // Gap draft modal state
  const [activeGap, setActiveGap] = useState<UnansweredGap | null>(null);
  const [gapHint, setGapHint] = useState("");
  const [gapAnswer, setGapAnswer] = useState("");
  const [gapCategoryId, setGapCategoryId] = useState<string>(initialCategories[0]?.id ?? "");
  const [draftingGap, setDraftingGap] = useState(false);

  const openGaps = gaps.filter((g) => g.status === "open");

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  function buildSnapshotCategories(): SnapshotCategory[] {
    const out: SnapshotCategory[] = categories.map((cat) => ({
      id: cat.id,
      title: cat.title,
      position: cat.position,
      items: items
        .filter((it) => it.category_id === cat.id)
        .sort((a, b) => a.position - b.position)
        .map((it) => ({
          id: it.id,
          question: it.question,
          answer: it.answer,
          position: it.position,
        })),
    }));
    const uncat = items.filter(
      (it) => !it.category_id || !categories.some((c) => c.id === it.category_id)
    );
    if (uncat.length > 0) {
      out.push({
        id: "general",
        title: "General",
        position: out.length,
        items: uncat.map((it) => ({
          id: it.id,
          question: it.question,
          answer: it.answer,
          position: it.position,
        })),
      });
    }
    return out;
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCategoryTitle.trim()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("faq_categories")
      .insert({
        doc_id: doc.id,
        title: newCategoryTitle.trim(),
        position: categories.length,
      })
      .select("*")
      .single();
    if (!error && data) {
      setCategories((prev) => [...prev, data]);
      if (!gapCategoryId) setGapCategoryId(data.id);
      setNewCategoryTitle("");
    }
  }

  async function deleteCategory(catId: string) {
    if (!confirm("Delete this category? Items inside will remain uncategorized.")) return;
    const supabase = createClient();
    await supabase.from("faq_categories").delete().eq("id", catId);
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    setItems((prev) =>
      prev.map((it) => (it.category_id === catId ? { ...it, category_id: null } : it))
    );
  }

  async function addItem(categoryId: string | null) {
    const supabase = createClient();
    const catItems = items.filter((it) => it.category_id === categoryId);
    const { data, error } = await supabase
      .from("faq_items")
      .insert({
        doc_id: doc.id,
        category_id: categoryId,
        question: "New question?",
        answer: "Write your clear, grounded answer here.",
        position: catItems.length,
        status: "draft",
      })
      .select("*")
      .single();
    if (!error && data) {
      setItems((prev) => [...prev, data]);
      setHighlightItemId(data.id);
    }
  }

  async function saveItem(item: FaqItem, patch: Partial<FaqItem>) {
    const updated = { ...item, ...patch };
    setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
    const supabase = createClient();
    await supabase
      .from("faq_items")
      .update({
        question: updated.question,
        answer: updated.answer,
        status: updated.status,
        position: updated.position,
        category_id: updated.category_id,
      })
      .eq("id", item.id);
  }

  async function deleteItem(itemId: string) {
    const supabase = createClient();
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    await supabase.from("faq_items").delete().eq("id", itemId);
    notify("Item deleted — reindex draft when ready.");
  }

  async function moveItem(item: FaqItem, dir: -1 | 1) {
    const siblings = items
      .filter((it) => it.category_id === item.category_id)
      .sort((a, b) => a.position - b.position);
    const idx = siblings.findIndex((s) => s.id === item.id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= siblings.length) return;
    const other = siblings[targetIdx];
    await Promise.all([
      saveItem(item, { position: targetIdx }),
      saveItem(other, { position: idx }),
    ]);
  }

  async function regenerateItem(item: FaqItem) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/docs/${doc.id}/items/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Regeneration failed");
      setItems((prev) => prev.map((it) => (it.id === item.id ? data.item : it)));
      notify("Answer regenerated & draft RAG updated.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not regenerate");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReindexDraft() {
    setReindexing(true);
    try {
      const res = await fetch(`/api/docs/${doc.id}/reindex`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reindex failed");
      notify(`Draft RAG synced (${data.indexed} items, ${data.model}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Reindex failed");
    } finally {
      setReindexing(false);
    }
  }

  async function handlePublish(nextVisibility?: Visibility) {
    setPublishing(true);
    try {
      const res = await fetch(`/api/docs/${doc.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      setDoc(data.doc);
      setVersions((prev) => [
        data.version,
        ...prev.map((v) => ({ ...v, is_published: false })),
      ]);
      notify(`Published v${data.version.version_number} (${data.indexed} chunks indexed).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  async function updateVisibility(visibility: Visibility) {
    const supabase = createClient();
    setDoc((prev) => ({ ...prev, visibility }));
    await supabase.from("faq_docs").update({ visibility }).eq("id", doc.id);
    notify(`Visibility updated to ${visibility}.`);
  }

  async function handleDraftGapAnswer() {
    if (!activeGap) return;
    setDraftingGap(true);
    try {
      const res = await fetch(`/api/docs/${doc.id}/gaps/${activeGap.id}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hint: gapHint }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Draft failed");
      setGapAnswer(data.draftAnswer);
    } catch (err) {
      notify(err instanceof Error ? err.message : "AI draft failed");
    } finally {
      setDraftingGap(false);
    }
  }

  async function resolveGapToFaq() {
    if (!activeGap || !gapAnswer.trim()) return;
    const supabase = createClient();
    let targetCatId = gapCategoryId || categories[0]?.id || null;
    if (!targetCatId) {
      const { data: cat } = await supabase
        .from("faq_categories")
        .insert({ doc_id: doc.id, title: "General", position: 0 })
        .select("*")
        .single();
      if (cat) {
        setCategories([cat]);
        targetCatId = cat.id;
      }
    }

    const { data: newItem, error } = await supabase
      .from("faq_items")
      .insert({
        doc_id: doc.id,
        category_id: targetCatId,
        question: activeGap.canonical_question,
        answer: gapAnswer.trim(),
        position: items.length,
        status: "reviewed",
      })
      .select("*")
      .single();

    if (!error && newItem) {
      setItems((prev) => [...prev, newItem]);
      await supabase
        .from("unanswered_gaps")
        .update({ status: "resolved", resolved_item_id: newItem.id })
        .eq("id", activeGap.id);
      setGaps((prev) =>
        prev.map((g) =>
          g.id === activeGap.id
            ? { ...g, status: "resolved", resolved_item_id: newItem.id }
            : g
        )
      );
      setActiveGap(null);
      setGapAnswer("");
      setGapHint("");
      await handleReindexDraft();
      notify("Gap added to FAQ and draft RAG updated! Publish to go live.");
    }
  }

  async function dismissGap(gapId: string) {
    const supabase = createClient();
    setGaps((prev) =>
      prev.map((g) => (g.id === gapId ? { ...g, status: "dismissed" } : g))
    );
    await supabase
      .from("unanswered_gaps")
      .update({ status: "dismissed" })
      .eq("id", gapId);
  }

  function downloadFile(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExport(format: "md" | "html" | "json") {
    const cats = buildSnapshotCategories();
    if (format === "md") {
      downloadFile(toMarkdown(doc.title, doc.description, cats), `${doc.slug}.md`, "text/markdown");
    } else if (format === "html") {
      downloadFile(toHtml(doc.title, doc.description, cats), `${doc.slug}.html`, "text/html");
    } else {
      downloadFile(
        JSON.stringify({ title: doc.title, description: doc.description, categories: cats }, null, 2),
        `${doc.slug}.json`,
        "application/json"
      );
    }
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://faq-ai-eight.vercel.app";
  const shareUrl = `${origin}/f/${doc.slug}`;
  const embedSnippet = `<script src="${origin}/embed.js" data-slug="${doc.slug}" data-accent="${embedAccent}" data-position="${embedPosition}" async></script>`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 mb-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All FAQ Docs
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {doc.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/docs/${doc.id}/create`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            AI Interview
          </Link>
          <button
            onClick={handleReindexDraft}
            disabled={reindexing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reindexing ? "animate-spin" : ""}`} />
            Sync Draft RAG
          </button>
          <button
            onClick={() => handlePublish()}
            disabled={publishing || items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Rocket className="h-3.5 w-3.5" />
            )}
            Publish
          </button>
          {doc.published_version_id && doc.visibility !== "private" && (
            <Link
              href={`/f/${doc.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Live View
            </Link>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="no-print flex items-center gap-1 border-b border-gray-200">
        <button
          onClick={() => setTab("editor")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${
            tab === "editor"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          Editor &amp; Live RAG ({items.length})
        </button>
        <button
          onClick={() => setTab("gaps")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition ${
            tab === "gaps"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          Gaps Queue
          {openGaps.length > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              {openGaps.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab("share")}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${
            tab === "share"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          Versions, Share &amp; Export
        </button>
      </div>

      {tab === "editor" && (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Left: Curated FAQ Editor */}
          <div className="lg:col-span-7 space-y-4">
            <form onSubmit={addCategory} className="no-print flex gap-2">
              <input
                type="text"
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="Add category (e.g., Pricing, Shipping, Security)..."
                className="flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Plus className="h-4 w-4" />
                Category
              </button>
            </form>

            {categories.length === 0 && items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-gray-800">No FAQ entries yet</p>
                <p className="mt-1 text-xs text-gray-500">
                  Run the AI Interview to populate this doc automatically, or add a category above.
                </p>
                <Link
                  href={`/docs/${doc.id}/create`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Launch AI Creator
                </Link>
              </div>
            ) : (
              categories.map((cat) => {
                const catItems = items
                  .filter((it) => it.category_id === cat.id)
                  .sort((a, b) => a.position - b.position);
                return (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-gray-900">{cat.title}</h2>
                      <div className="no-print flex items-center gap-2">
                        <button
                          onClick={() => addItem(cat.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200"
                        >
                          <Plus className="h-3 w-3" /> Add Q&amp;A
                        </button>
                        <button
                          onClick={() => deleteCategory(cat.id)}
                          className="text-gray-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {catItems.map((item, idx) => (
                        <div
                          key={item.id}
                          id={`faq-item-${item.id}`}
                          className={`rounded-xl border p-3.5 transition ${
                            highlightItemId === item.id
                              ? "border-indigo-500 ring-2 ring-indigo-100 bg-indigo-50/20"
                              : "border-gray-200 bg-gray-50/50"
                          }`}
                        >
                          <input
                            type="text"
                            value={item.question}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, question: e.target.value } : it
                                )
                              )
                            }
                            onBlur={(e) => saveItem(item, { question: e.target.value })}
                            className="w-full bg-transparent text-sm font-semibold text-gray-900 outline-none focus:bg-white focus:rounded px-1 -mx-1"
                          />
                          <textarea
                            rows={2}
                            value={item.answer}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, answer: e.target.value } : it
                                )
                              )
                            }
                            onBlur={(e) => saveItem(item, { answer: e.target.value })}
                            className="mt-1.5 w-full resize-y bg-transparent text-sm text-gray-700 leading-relaxed outline-none focus:bg-white focus:rounded px-1 -mx-1"
                          />

                          <div className="no-print mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200/70">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() =>
                                  saveItem(item, {
                                    status: item.status === "reviewed" ? "draft" : "reviewed",
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  item.status === "reviewed"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {item.status === "reviewed" ? "Reviewed" : "Draft"}
                              </button>
                              <button
                                onClick={() => regenerateItem(item)}
                                disabled={busyId === item.id}
                                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                              >
                                {busyId === item.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3 w-3" />
                                )}
                                Regenerate
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => moveItem(item, -1)}
                                disabled={idx === 0}
                                className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => moveItem(item, 1)}
                                disabled={idx === catItems.length - 1}
                                className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => deleteItem(item.id)}
                                className="p-1 text-gray-400 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Live Side-by-Side Draft RAG Test Chat */}
          <div className="no-print lg:col-span-5 lg:sticky lg:top-20 h-[calc(100vh-140px)] min-h-[500px]">
            <RagChatPanel
              docId={doc.id}
              scope="draft"
              title="Draft RAG Test Chat"
              logGap={false}
              onCitationClick={(id) => {
                setHighlightItemId(id);
                document.getElementById(`faq-item-${id}`)?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
                setTimeout(() => setHighlightItemId(null), 2200);
              }}
            />
          </div>
        </div>
      )}

      {tab === "gaps" && (
        <div className="space-y-4">
          {gaps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
              <AlertCircle className="h-8 w-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-gray-800">No unanswered gaps yet</p>
              <p className="mt-1 text-xs text-gray-500 max-w-md mx-auto">
                When visitors ask questions that your published FAQ doesn&apos;t cover,
                they&apos;ll appear here grouped by similarity so you can close them.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {gaps.map((gap) => (
                <div
                  key={gap.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          gap.status === "open"
                            ? "bg-amber-100 text-amber-800"
                            : gap.status === "resolved"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {gap.status}
                      </span>
                      <span className="text-xs font-medium text-gray-500">
                        Asked {gap.hit_count} time{gap.hit_count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-gray-900">
                      {gap.canonical_question}
                    </p>
                  </div>
                  {gap.status === "open" && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setActiveGap(gap);
                          setGapAnswer("");
                          setGapHint("");
                          setGapCategoryId(categories[0]?.id ?? "");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Answer &amp; Add
                      </button>
                      <button
                        onClick={() => dismissGap(gap.id)}
                        className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Answer Gap Modal */}
          {activeGap && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-gray-900">
                      Turn Gap into FAQ Entry
                    </h3>
                    <p className="text-xs text-gray-600 mt-1">
                      {activeGap.canonical_question}
                    </p>
                  </div>
                  <button onClick={() => setActiveGap(null)} className="text-gray-400 hover:text-gray-700">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    value={gapCategoryId}
                    onChange={(e) => setGapCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  >
                    {categories.length === 0 ? (
                      <option value="">General</option>
                    ) : (
                      categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Optional fact/hint for AI draft
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={gapHint}
                      onChange={(e) => setGapHint(e.target.value)}
                      placeholder="e.g., Free returns within 30 days"
                      className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm"
                    />
                    <button
                      onClick={handleDraftGapAnswer}
                      disabled={draftingGap}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3 py-2 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-60"
                    >
                      {draftingGap ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      AI Draft
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Answer
                  </label>
                  <textarea
                    rows={4}
                    value={gapAnswer}
                    onChange={(e) => setGapAnswer(e.target.value)}
                    placeholder="Write or refine the curated answer..."
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setActiveGap(null)}
                    className="rounded-xl px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={resolveGapToFaq}
                    disabled={!gapAnswer.trim()}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Add to FAQ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "share" && (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Sharing & Visibility */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-gray-900">
              Shareable Link &amp; Visibility
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(["private", "unlisted", "public"] as Visibility[]).map((v) => (
                <button
                  key={v}
                  onClick={() => updateVisibility(v)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium capitalize transition ${
                    doc.visibility === v
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
              <span className="flex-1 truncate text-xs text-gray-700 font-mono">
                {shareUrl}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="pt-2 border-t border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-1.5">
                <Download className="h-4 w-4 text-indigo-600" />
                Export FAQ
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleExport("md")}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Markdown (.md)
                </button>
                <button
                  onClick={() => handleExport("html")}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  HTML (.html)
                </button>
                <button
                  onClick={() => handleExport("json")}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  JSON (.json)
                </button>
                <button
                  onClick={() => window.print()}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Print / PDF
                </button>
              </div>
            </div>
          </div>

          {/* Version History */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <History className="h-4 w-4 text-indigo-600" />
              Version History
            </h2>
            {versions.length === 0 ? (
              <p className="text-xs text-gray-500">
                No published snapshots yet. Click Publish above to create v1 and enable your share link.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-gray-900">
                        v{v.version_number}
                      </span>
                      <span className="ml-2 text-gray-500">
                        {new Date(v.created_at).toLocaleString()}
                      </span>
                    </div>
                    {v.is_published && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                        Live
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Embeddable Widget Card */}
          <div className="md:col-span-2 rounded-2xl border border-indigo-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  Embed Widget on Any Website
                </h2>
                <p className="mt-0.5 text-xs text-gray-600">
                  Paste one &lt;script&gt; tag before &lt;/body&gt; on any client site. Uses Shadow DOM so styles never clash, and stays strictly grounded in your published FAQ.
                </p>
              </div>
              {(!doc.published_version_id || doc.visibility === "private") && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-medium text-amber-800">
                  Publish &amp; set to Unlisted or Public to activate
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-gray-700">
                Accent color
                <input
                  type="color"
                  value={embedAccent}
                  onChange={(e) => setEmbedAccent(e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-gray-300 bg-white p-0.5"
                />
                <span className="font-mono text-gray-500">{embedAccent}</span>
              </label>

              <div className="inline-flex items-center gap-1.5">
                <span className="font-medium text-gray-700">Corner:</span>
                {(["right", "left"] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setEmbedPosition(pos)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition ${
                      embedPosition === pos
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    Bottom {pos}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1020] px-4 py-3">
              <code className="flex-1 min-w-[200px] overflow-x-auto text-xs text-indigo-200 font-mono whitespace-nowrap">
                {embedSnippet}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(embedSnippet);
                  setCopiedEmbed(true);
                  setTimeout(() => setCopiedEmbed(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-indigo-50 transition"
              >
                {copiedEmbed ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedEmbed ? "Copied" : "Copy snippet"}
              </button>
            </div>
          </div>

          {/* WhatsApp & Email Auto-Reply Channels */}
          <ChannelsCard
            docId={doc.id}
            origin={origin}
            initialChannels={initialChannels}
            isPublishedPublic={Boolean(doc.published_version_id && doc.visibility !== "private")}
          />
        </div>
      )}
    </div>
  );
}
