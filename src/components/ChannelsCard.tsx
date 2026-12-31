"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { FaqChannel } from "@/lib/types";
import { Check, Copy, Mail, MessageCircle, Plus, Trash2 } from "lucide-react";

interface Props {
  docId: string;
  origin: string;
  initialChannels: FaqChannel[];
  isPublishedPublic: boolean;
}

export function ChannelsCard({
  docId,
  origin,
  initialChannels,
  isPublishedPublic,
}: Props) {
  const [channels, setChannels] = useState<FaqChannel[]>(initialChannels);
  const [channelType, setChannelType] = useState<"whatsapp" | "email">("whatsapp");
  const [identifier, setIdentifier] = useState("");
  const [handoff, setHandoff] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const whatsappWebhook = `${origin}/api/webhooks/whatsapp`;
  const emailWebhook = `${origin}/api/webhooks/email`;

  async function handleAddChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("faq_channels")
        .insert({
          doc_id: docId,
          channel_type: channelType,
          identifier: identifier.trim(),
          config_json: handoff.trim() ? { handoff_contact: handoff.trim() } : {},
          enabled: true,
        })
        .select("*")
        .single();
      if (insErr) throw insErr;
      setChannels((prev) => [...prev, data as FaqChannel]);
      setIdentifier("");
      setHandoff("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add channel");
    } finally {
      setSaving(false);
    }
  }

  async function toggleEnabled(ch: FaqChannel) {
    const supabase = createClient();
    const next = !ch.enabled;
    setChannels((prev) =>
      prev.map((c) => (c.id === ch.id ? { ...c, enabled: next } : c))
    );
    await supabase.from("faq_channels").update({ enabled: next }).eq("id", ch.id);
  }

  async function deleteChannel(id: string) {
    const supabase = createClient();
    setChannels((prev) => prev.filter((c) => c.id !== id));
    await supabase.from("faq_channels").delete().eq("id", id);
  }

  function copyValue(key: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  return (
    <div className="md:col-span-2 rounded-2xl border border-gray-200 bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            WhatsApp &amp; Email Auto-Reply
          </h2>
          <p className="mt-0.5 text-xs text-gray-600">
            Route inbound Meta WhatsApp Business Cloud API messages or Resend/Postmark emails directly to this published FAQ. Unanswered questions log straight into your Gaps Queue.
          </p>
        </div>
        {!isPublishedPublic && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-medium text-amber-800">
            Publish &amp; set to Unlisted/Public to go live
          </span>
        )}
      </div>

      {/* Live Webhook Endpoints */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp Webhook URL
          </span>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate text-[11px] font-mono text-gray-700">
              {whatsappWebhook}
            </code>
            <button
              type="button"
              onClick={() => copyValue("wa", whatsappWebhook)}
              className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100"
            >
              {copiedKey === "wa" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              {copiedKey === "wa" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
            <Mail className="h-3.5 w-3.5" />
            Email Inbound Webhook URL
          </span>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate text-[11px] font-mono text-gray-700">
              {emailWebhook}
            </code>
            <button
              type="button"
              onClick={() => copyValue("em", emailWebhook)}
              className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100"
            >
              {copiedKey === "em" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              {copiedKey === "em" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {/* Add binding form */}
      <form onSubmit={handleAddChannel} className="grid gap-2.5 sm:grid-cols-12 items-end">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-gray-700 mb-1">
            Channel
          </label>
          <select
            value={channelType}
            onChange={(e) => setChannelType(e.target.value as "whatsapp" | "email")}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
          >
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </div>

        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-gray-700 mb-1">
            {channelType === "whatsapp" ? "Meta Phone Number ID" : "Inbound Email Address"}
          </label>
          <input
            type="text"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={channelType === "whatsapp" ? "109283746501928" : "support@yourdomain.com"}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-gray-700 mb-1">
            Human handoff (optional)
          </label>
          <input
            type="text"
            value={handoff}
            onChange={(e) => setHandoff(e.target.value)}
            placeholder="+234... or team@..."
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={saving || !identifier.trim()}
            className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Bind
          </button>
        </div>
      </form>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* Bound channels list */}
      {channels.length > 0 && (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {channels.map((ch) => (
            <div key={ch.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                {ch.channel_type === "whatsapp" ? (
                  <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <Mail className="h-4 w-4 text-indigo-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-mono font-medium text-gray-900 truncate">
                    {ch.identifier}
                  </p>
                  {ch.config_json?.handoff_contact && (
                    <p className="text-[11px] text-gray-500">
                      Handoff: {ch.config_json.handoff_contact}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleEnabled(ch)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    ch.enabled
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {ch.enabled ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteChannel(ch.id)}
                  className="p-1 text-gray-400 hover:text-red-600"
                  aria-label="Remove channel"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
