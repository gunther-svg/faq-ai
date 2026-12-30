"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { generateUniqueSlug } from "@/lib/export";
import type { FaqDoc } from "@/lib/types";
import {
  Plus,
  Loader2,
  FileQuestion,
  ExternalLink,
  AlertCircle,
  Sparkles,
  Trash2,
  Lock,
  Link2,
  Globe,
  Cpu,
} from "lucide-react";

interface Props {
  userId: string;
  initialDocs: FaqDoc[];
  gapCounts: Record<string, number>;
  itemCounts: Record<string, number>;
}

function VisibilityBadge({ visibility }: { visibility: FaqDoc["visibility"] }) {
  if (visibility === "public") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <Globe className="h-3 w-3" /> Public
      </span>
    );
  }
  if (visibility === "unlisted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
        <Link2 className="h-3 w-3" /> Unlisted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
      <Lock className="h-3 w-3" /> Private
    </span>
  );
}

export function DashboardClient({
  userId,
  initialDocs,
  gapCounts,
  itemCounts,
}: Props) {
  const router = useRouter();
  const [docs, setDocs] = useState<FaqDoc[]>(initialDocs);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    label: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setAiStatus(d))
      .catch(() => {});
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data, error: insertErr } = await supabase
        .from("faq_docs")
        .insert({
          owner_id: userId,
          title: title.trim(),
          slug: generateUniqueSlug(title.trim()),
          description: description.trim(),
          visibility: "private",
        })
        .select("*")
        .single();

      if (insertErr || !data) throw insertErr ?? new Error("Failed to create doc");
      router.push(`/docs/${data.id}/create`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create FAQ doc");
      setCreating(false);
    }
  }

  async function handleDelete(docId: string) {
    if (!confirm("Delete this FAQ doc and all its items, versions, and gaps?")) return;
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("faq_docs")
      .delete()
      .eq("id", docId);
    if (!delErr) {
      setDocs((prev) => prev.filter((d) => d.id !== docId));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            Your FAQ Docs
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Create guided FAQs, test strict RAG chat, and close unanswered visitor gaps.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {aiStatus && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                aiStatus.configured
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
              title={
                aiStatus.configured
                  ? `Active AI provider: ${aiStatus.label}`
                  : "Set GEMINI_API_KEY, OPENAI_API_KEY, or AI_GATEWAY_API_KEY in env vars to enable AI interview & generation."
              }
            >
              <Cpu className="h-3.5 w-3.5" />
              {aiStatus.configured ? `AI: ${aiStatus.label}` : "AI key not set (FTS mode)"}
            </span>
          )}
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New FAQ Doc
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="mb-8 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">
            Start a new FAQ document
          </h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Topic / Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Shipping, Returns & Care FAQ"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Short description (optional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What should this FAQ help people understand?"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Continue to Creator Studio
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {docs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <FileQuestion className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-gray-900">
            No FAQ docs yet
          </h3>
          <p className="mt-1 text-sm text-gray-600 max-w-sm mx-auto">
            Create your first FAQ doc from a topic prompt, uploaded notes/PDFs, or
            a website URL — guided by AI multiple-choice questions.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New FAQ Doc
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {docs.map((doc) => {
            const gaps = gapCounts[doc.id] ?? 0;
            const items = itemCounts[doc.id] ?? 0;
            return (
              <div
                key={doc.id}
                className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <VisibilityBadge visibility={doc.visibility} />
                    <button
                      onClick={() => handleDelete(doc.id)}
                      title="Delete doc"
                      className="text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-600 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <Link href={`/docs/${doc.id}`} className="block">
                    <h3 className="font-semibold text-gray-900 group-hover:text-indigo-700 transition line-clamp-1">
                      {doc.title}
                    </h3>
                  </Link>
                  <p className="mt-1 text-xs text-gray-600 line-clamp-2 min-h-[2rem]">
                    {doc.description || "No description yet."}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-3">
                    <span>{items} FAQs</span>
                    {gaps > 0 && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {gaps} gap{gaps === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/docs/${doc.id}/create`}
                      className="font-medium text-gray-600 hover:text-indigo-600"
                    >
                      Interview
                    </Link>
                    <Link
                      href={`/docs/${doc.id}`}
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      Open
                    </Link>
                    {doc.published_version_id && doc.visibility !== "private" && (
                      <Link
                        href={`/f/${doc.slug}`}
                        target="_blank"
                        title="Open live share link"
                        className="text-gray-400 hover:text-gray-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
