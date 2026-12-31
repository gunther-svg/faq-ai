import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runStrictRagQuery } from "@/lib/rag-service";

const processedIds = new Set<string>();

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true; // Allows dry-run testing before Meta app secret is configured
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function sendWhatsAppText(params: {
  phoneNumberId: string;
  to: string;
  text: string;
}) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) return { sent: false, reason: "WHATSAPP_ACCESS_TOKEN not configured" };

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.to,
        type: "text",
        text: { body: params.text.slice(0, 4096) },
      }),
    }
  );
  return { sent: res.ok, status: res.status };
}

/**
 * Meta WhatsApp Business Cloud API webhook verification handshake.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

/**
 * Meta WhatsApp Business Cloud API inbound message handler.
 * Responds strictly from the bound published FAQ doc and logs missing questions to Gaps Queue.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, sig)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    const supabase = await createClient();

    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const value = change?.value;
        const phoneNumberId: string | undefined = value?.metadata?.phone_number_id;
        const messages = Array.isArray(value?.messages) ? value.messages : [];
        if (!phoneNumberId || messages.length === 0) continue;

        const { data: channels } = await supabase.rpc("resolve_faq_channel", {
          p_channel_type: "whatsapp",
          p_identifier: phoneNumberId,
        });
        const channel = Array.isArray(channels) ? channels[0] : channels;
        if (!channel?.doc_id) continue;

        const handoff =
          typeof channel.config_json?.handoff_contact === "string"
            ? channel.config_json.handoff_contact
            : "";

        for (const msg of messages) {
          if (msg?.type !== "text") continue;
          const msgId: string | undefined = msg?.id;
          const from: string | undefined = msg?.from;
          const text: string = (msg?.text?.body ?? "").trim();
          if (!from || !text || (msgId && processedIds.has(msgId))) continue;

          if (msgId) {
            processedIds.add(msgId);
            if (processedIds.size > 500) {
              const first = processedIds.values().next().value;
              if (first) processedIds.delete(first);
            }
          }

          const rag = await runStrictRagQuery({
            supabase,
            docId: channel.doc_id,
            query: text,
            scope: "published",
            logGap: true,
          });

          let reply = rag.answer;
          if (rag.answered && rag.citations.length > 0) {
            const topCite = rag.citations[0];
            reply += `\n\nSource: ${topCite.category_title} — ${topCite.question}`;
          } else if (!rag.answered) {
            reply =
              `I don't have that in our ${channel.title} FAQ yet — I've noted it for our team.` +
              (handoff ? `\nYou can reach us directly at: ${handoff}` : "");
          }

          await sendWhatsAppText({
            phoneNumberId,
            to: from,
            text: reply,
          });
        }
      }
    }

    return NextResponse.json({ status: "ok" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
