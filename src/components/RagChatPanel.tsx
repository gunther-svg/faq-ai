"use client";

import { useState, useRef, useEffect } from "react";
import type { RagCitation } from "@/lib/types";
import { Send, Loader2, ShieldCheck, AlertCircle, Sparkles } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: RagCitation[];
  related?: RagCitation[];
  answered?: boolean;
  confidence?: number;
  gapLogged?: boolean;
  provider?: string;
}

interface Props {
  docId: string;
  scope: "draft" | "published";
  title?: string;
  onCitationClick?: (faqItemId: string) => void;
  logGap?: boolean;
}

export function RagChatPanel({
  docId,
  scope,
  title,
  onCitationClick,
  logGap,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const query = input.trim();
    if (!query || loading) return;

    const userMsg: Message = {
      id: `u_${Date.now()}`,
      role: "user",
      content: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`/api/docs/${docId}/rag`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          scope,
          logGap: logGap ?? scope === "published",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Query failed");

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: data.answer,
          citations: data.citations ?? [],
          related: data.related ?? [],
          answered: data.answered,
          confidence: data.confidence,
          gapLogged: data.gap_logged,
          provider: data.provider,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content: err instanceof Error ? err.message : "Something went wrong.",
          answered: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-[460px] flex-col rounded-2xl border border-gray-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <span className="text-sm font-semibold text-gray-900">
            {title || (scope === "draft" ? "Draft RAG Test Chat" : "Ask FAQ AI")}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 border border-emerald-200/60">
          <ShieldCheck className="h-3 w-3" />
          Curated-only RAG
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">
            <p className="font-medium text-gray-700">
              Ask a question about this FAQ
            </p>
            <p className="mt-1 text-xs text-gray-500 max-w-xs mx-auto">
              Answers are strictly grounded in {scope === "draft" ? "your draft" : "this published"} FAQ.
              Missing topics return &ldquo;not covered yet.&rdquo;
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : msg.answered === false
                    ? "border border-amber-200 bg-amber-50/70 text-gray-900"
                    : "border border-gray-200 bg-gray-50 text-gray-900"
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {msg.role === "assistant" && msg.answered === false && msg.gapLogged && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Logged to the creator&apos;s Gaps Queue.
                  </div>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 pt-2 border-t border-gray-200/70">
                    {msg.citations.map((c) => (
                      <button
                        key={c.faq_item_id}
                        type="button"
                        onClick={() => onCitationClick?.(c.faq_item_id)}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 transition"
                      >
                        [{c.category_title}] {c.question.slice(0, 38)}
                        {c.question.length > 38 ? "…" : ""}
                      </button>
                    ))}
                  </div>
                )}

                {msg.related && msg.related.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-amber-200/70">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-amber-700 mb-1">
                      Closest entries
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.related.map((r) => (
                        <button
                          key={r.faq_item_id}
                          type="button"
                          onClick={() => onCitationClick?.(r.faq_item_id)}
                          className="rounded-full bg-white border border-amber-200 px-2 py-0.5 text-[11px] text-gray-700 hover:bg-amber-100/60"
                        >
                          {r.question.slice(0, 42)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-xs text-gray-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
              Searching curated FAQ...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="border-t border-gray-100 bg-white p-3 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question..."
          className="flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          aria-label="Send question"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
