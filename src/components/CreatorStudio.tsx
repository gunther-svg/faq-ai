"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  FaqDoc,
  InterviewDepth,
  InterviewSession,
  InterviewTurn,
  SourceMaterial,
} from "@/lib/types";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Globe,
  Loader2,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

interface Props {
  doc: FaqDoc;
  initialSources: SourceMaterial[];
  initialSession: InterviewSession | null;
}

const DEPTH_CONFIG: Record<InterviewDepth, { label: string; count: number; hint: string }> = {
  quick: { label: "Quick", count: 5, hint: "4–6 questions" },
  standard: { label: "Standard", count: 10, hint: "8–12 questions" },
  deep: { label: "Deep", count: 16, hint: "12–18 questions" },
};

export function CreatorStudio({ doc, initialSources, initialSession }: Props) {
  const router = useRouter();
  const [stage, setStage] = useState<"setup" | "interview">(
    initialSession && initialSession.status === "active" && initialSession.transcript_json.length > 0
      ? "interview"
      : "setup"
  );

  // Setup inputs
  const [sources, setSources] = useState<SourceMaterial[]>(initialSources);
  const [noteText, setNoteText] = useState("");
  const [crawlUrl, setCrawlUrl] = useState("");
  const [depth, setDepth] = useState<InterviewDepth>(initialSession?.depth ?? "standard");
  const [crawling, setCrawling] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Interview state
  const [sessionId, setSessionId] = useState<string | null>(initialSession?.id ?? null);
  const [transcript, setTranscript] = useState<InterviewTurn[]>(
    initialSession?.transcript_json ?? []
  );
  const [targetCount, setTargetCount] = useState<number>(
    initialSession?.target_question_count ?? DEPTH_CONFIG.standard.count
  );
  const [loadingTurn, setLoadingTurn] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Current turn answer selection draft
  const activeIndex = transcript.length - 1;
  const activeTurn = activeIndex >= 0 ? transcript[activeIndex] : null;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customReply, setCustomReply] = useState("");

  async function handleAddNote() {
    if (!noteText.trim()) return;
    setSavingNote(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: err } = await supabase
        .from("source_materials")
        .insert({
          doc_id: doc.id,
          type: "note",
          title: `Note (${noteText.trim().slice(0, 32)}${noteText.trim().length > 32 ? "…" : ""})`,
          extracted_text: noteText.trim(),
          selected: true,
          status: "ready",
        })
        .select("*")
        .single();
      if (err) throw err;
      setSources((prev) => [data, ...prev]);
      setNoteText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setSavingNote(false);
    }
  }

  async function handleCrawlUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!crawlUrl.trim()) return;
    setCrawling(true);
    setError(null);
    try {
      const res = await fetch(`/api/docs/${doc.id}/crawl`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: crawlUrl.trim(), maxPages: 10 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Crawl failed");
      setSources((prev) => [...(data.pages ?? []), ...prev]);
      setCrawlUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL crawl failed");
    } finally {
      setCrawling(false);
    }
  }

  async function handleUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/docs/${doc.id}/upload`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setSources((prev) => [data.source, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function toggleSourceSelected(source: SourceMaterial) {
    const supabase = createClient();
    const next = !source.selected;
    setSources((prev) =>
      prev.map((s) => (s.id === source.id ? { ...s, selected: next } : s))
    );
    await supabase
      .from("source_materials")
      .update({ selected: next })
      .eq("id", source.id);
  }

  async function deleteSource(id: string) {
    const supabase = createClient();
    setSources((prev) => prev.filter((s) => s.id !== id));
    await supabase.from("source_materials").delete().eq("id", id);
  }

  async function requestNextTurn(activeSessionId: string, updatedTranscript: InterviewTurn[]) {
    setLoadingTurn(true);
    setError(null);
    try {
      const res = await fetch(`/api/docs/${doc.id}/interview/next`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          transcript: updatedTranscript,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load next question");

      if (data.done) {
        await handleGenerateFaq(activeSessionId);
        return;
      }

      setTranscript(data.transcript ?? [...updatedTranscript, data.turn]);
      setSelectedIds([]);
      setCustomReply("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Interview step failed");
    } finally {
      setLoadingTurn(false);
    }
  }

  async function startInterview() {
    setError(null);
    setLoadingTurn(true);
    try {
      const supabase = createClient();
      const target = DEPTH_CONFIG[depth].count;
      const { data: session, error: sErr } = await supabase
        .from("interview_sessions")
        .insert({
          doc_id: doc.id,
          depth,
          target_question_count: target,
          status: "active",
          transcript_json: [],
        })
        .select("*")
        .single();
      if (sErr || !session) throw sErr ?? new Error("Could not start session");

      setSessionId(session.id);
      setTargetCount(target);
      setTranscript([]);
      setStage("interview");
      await requestNextTurn(session.id, []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start interview");
      setLoadingTurn(false);
    }
  }

  function handleOptionClick(turn: InterviewTurn, optId: string) {
    if (turn.selection_mode === "single") {
      setSelectedIds([optId]);
    } else {
      setSelectedIds((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]
      );
    }
  }

  async function submitAnswer(skipped = false) {
    if (!sessionId || !activeTurn) return;
    const updated = transcript.map((t, idx) =>
      idx === activeIndex
        ? {
            ...t,
            selected_option_ids: skipped ? [] : selectedIds,
            custom_text: skipped ? "" : customReply.trim(),
            skipped,
          }
        : t
    );
    setTranscript(updated);
    await requestNextTurn(sessionId, updated);
  }

  async function handleGenerateFaq(overrideSessionId?: string) {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/docs/${doc.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: overrideSessionId ?? sessionId ?? undefined,
          replaceExisting: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "FAQ generation failed");
      router.push(`/docs/${doc.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/docs/${doc.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Workspace
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {doc.title}
          </h1>
          <p className="text-sm text-gray-600">
            AI FAQ Creator — gather context, answer guided choices, and generate your draft.
          </p>
        </div>

        <button
          onClick={() => handleGenerateFaq()}
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-gray-800 disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Generate FAQ now
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {stage === "setup" ? (
        <div className="space-y-6">
          {/* Source Inputs */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Upload file */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Upload className="h-4 w-4 text-indigo-600" />
                Upload Docs
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Supports PDF, DOCX, TXT, and MD (up to 10 MB). Used only for FAQ generation, never leaked to RAG.
              </p>
              <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-5 text-sm font-medium text-gray-700 hover:border-indigo-400 hover:bg-indigo-50/40 transition">
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    Extracting text...
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4 text-gray-500" />
                    Choose file to upload
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.markdown"
                  className="hidden"
                  onChange={handleUploadFile}
                  disabled={uploading}
                />
              </label>
            </div>

            {/* Shallow URL Crawl */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Globe className="h-4 w-4 text-indigo-600" />
                Import URL (Shallow Crawl)
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Crawls the target page plus linked same-domain pages (depth 1, up to 10 pages).
              </p>
              <form onSubmit={handleCrawlUrl} className="mt-4 flex gap-2">
                <input
                  type="url"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  placeholder="https://example.com/docs"
                  className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="submit"
                  disabled={crawling || !crawlUrl.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {crawling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Crawl"}
                </button>
              </form>
            </div>
          </div>

          {/* Paste raw notes */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-gray-900">Paste Raw Notes</h2>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Paste bullet points, policies, product specs, or customer emails..."
              className="mt-3 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
            <div className="mt-2 flex justify-end">
              <button
                onClick={handleAddNote}
                disabled={savingNote || !noteText.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {savingNote && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Add Note
              </button>
            </div>
          </div>

          {/* Collected sources checklist */}
          {sources.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-gray-900">
                  Selected Sources ({sources.filter((s) => s.selected).length}/{sources.length})
                </h2>
                <span className="text-xs text-gray-500">
                  Uncheck any irrelevant crawled pages before interviewing.
                </span>
              </div>
              <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
                {sources.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                    <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={s.selected}
                        onChange={() => toggleSourceSelected(s)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-gray-600">
                            {s.type}
                          </span>
                          <span className="text-sm font-medium text-gray-900 truncate">
                            {s.title}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 truncate">
                          {s.source_uri || `${s.extracted_text.length.toLocaleString()} chars`}
                        </p>
                      </div>
                    </label>
                    <button
                      onClick={() => deleteSource(s.id)}
                      className="text-gray-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interview Depth & Start */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">
              Choose Interview Depth
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(DEPTH_CONFIG) as InterviewDepth[]).map((key) => {
                const cfg = DEPTH_CONFIG[key];
                const active = depth === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDepth(key)}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-gray-900">{cfg.label}</span>
                      {active && <Check className="h-4 w-4 text-indigo-600" />}
                    </div>
                    <p className="mt-1 text-xs text-gray-600">{cfg.hint}</p>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Or skip straight to generating from your title &amp; sources.
              </span>
              <button
                onClick={startInterview}
                disabled={loadingTurn}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
              >
                {loadingTurn ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                Start Choice Interview
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Conversational Choice Interview Stage */
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-xs text-gray-600">
            <span className="font-medium">
              Question {Math.min(transcript.length, targetCount)} of ~{targetCount}
            </span>
            <div className="h-1.5 w-48 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all"
                style={{
                  width: `${Math.min(100, (transcript.length / Math.max(1, targetCount)) * 100)}%`,
                }}
              />
            </div>
            <button
              onClick={() => setStage("setup")}
              className="text-indigo-600 hover:underline font-medium"
            >
              Edit sources
            </button>
          </div>

          {/* Prior answered turns */}
          {transcript.slice(0, -1).map((turn, idx) => {
            const labels = (turn.selected_option_ids ?? []).map(
              (id) => turn.options.find((o) => o.id === id)?.label ?? id
            );
            return (
              <div
                key={turn.id}
                className="rounded-2xl border border-gray-200/80 bg-white/70 p-4 text-sm"
              >
                <p className="font-medium text-gray-800">
                  <span className="text-gray-400 mr-2">Q{idx + 1}.</span>
                  {turn.question}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {turn.skipped ? (
                    <span className="text-xs italic text-gray-400">Skipped</span>
                  ) : (
                    <>
                      {labels.map((l) => (
                        <span
                          key={l}
                          className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
                        >
                          {l}
                        </span>
                      ))}
                      {turn.custom_text && (
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">
                          {turn.custom_text}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Active Turn */}
          {loadingTurn || generating ? (
            <div className="rounded-2xl border border-indigo-100 bg-white p-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600 mx-auto" />
              <p className="mt-3 text-sm font-medium text-gray-800">
                {generating
                  ? "Generating your categorized FAQ doc & indexing RAG chunks..."
                  : "Thinking of the next best question..."}
              </p>
            </div>
          ) : activeTurn ? (
            <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 mb-2">
                <span>
                  {activeTurn.selection_mode === "multiple"
                    ? "Select all that apply"
                    : "Choose one"}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-gray-900">
                {activeTurn.question}
              </h2>
              {activeTurn.reason && (
                <p className="mt-1 text-xs text-gray-500">{activeTurn.reason}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {activeTurn.options.map((opt) => {
                  const chosen = selectedIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleOptionClick(activeTurn, opt.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                        chosen
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                          : "border-gray-200 bg-gray-50 text-gray-800 hover:border-indigo-300 hover:bg-indigo-50/40"
                      }`}
                    >
                      {chosen && <Check className="h-3.5 w-3.5" />}
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {activeTurn.allow_custom_input && (
                <div className="mt-4">
                  <input
                    type="text"
                    value={customReply}
                    onChange={(e) => setCustomReply(e.target.value)}
                    placeholder="Other or add extra detail..."
                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              )}

              <div className="mt-5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => submitAnswer(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => submitAnswer(false)}
                  disabled={selectedIds.length === 0 && !customReply.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
