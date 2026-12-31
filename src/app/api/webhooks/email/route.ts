import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runStrictRagQuery } from "@/lib/rag-service";

function stripQuotedEmail(text: string): string {
  const lines = text.split(/\r?\n/);
  const kept: string[] = [];
  for (const line of lines) {
    if (/^On .+ wrote:$/i.test(line.trim())) break;
    if (/^>+/.test(line.trim())) continue;
    if (/^-{2,}\s*Original Message\s*-{2,}/i.test(line.trim())) break;
    kept.push(line);
  }
  return kept.join("\n").trim().slice(0, 1000);
}

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match?.[1] || raw).trim().toLowerCase();
}

async function sendEmailReply(params: {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.EMAIL_FROM_ADDRESS;
  if (!apiKey || !fromAddress) {
    return { sent: false, reason: "RESEND_API_KEY or EMAIL_FROM_ADDRESS not configured" };
  }

  const headers: Record<string, string> = {};
  if (params.inReplyTo) {
    headers["In-Reply-To"] = params.inReplyTo;
    headers["References"] = params.inReplyTo;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [params.to],
      subject: params.subject.startsWith("Re:") ? params.subject : `Re: ${params.subject}`,
      text: params.text,
      headers,
    }),
  });

  return { sent: res.ok, status: res.status };
}

/**
 * Inbound Email webhook compatible with Resend & Postmark JSON payloads.
 * Replies strictly from the bound published FAQ doc and logs missing questions to Gaps Queue.
 */
export async function POST(request: Request) {
  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization") || "";
    const customHeader = request.headers.get("x-webhook-secret") || "";
    const valid =
      customHeader === secret || authHeader === `Bearer ${secret}`;
    if (!valid) {
      return NextResponse.json({ error: "Unauthorized webhook" }, { status: 401 });
    }
  }

  try {
    const payload = await request.json();

    // Normalize both Resend ({ data: { from, to, subject, text, message_id } }) and Postmark shapes
    const data = payload?.data ?? payload;
    const rawFrom: string = Array.isArray(data?.from)
      ? data.from[0] ?? ""
      : data?.from || data?.From || "";
    const rawTo: string = Array.isArray(data?.to)
      ? data.to[0] ?? ""
      : data?.to || data?.To || "";
    const subject: string = data?.subject || data?.Subject || "Your question";
    const rawText: string =
      data?.text || data?.TextBody || data?.body || "";
    const messageId: string | undefined =
      data?.message_id || data?.MessageID || undefined;

    const fromEmail = extractEmailAddress(rawFrom);
    const toEmail = extractEmailAddress(rawTo);

    // Ignore bounces & auto-replies
    if (
      !fromEmail ||
      !toEmail ||
      /mailer-daemon|noreply|no-reply|postmaster/i.test(fromEmail)
    ) {
      return NextResponse.json({ status: "ignored" });
    }

    const question = stripQuotedEmail(rawText || subject);
    if (question.length < 3) {
      return NextResponse.json({ status: "ignored_empty" });
    }

    const supabase = await createClient();
    const { data: channels } = await supabase.rpc("resolve_faq_channel", {
      p_channel_type: "email",
      p_identifier: toEmail,
    });
    const channel = Array.isArray(channels) ? channels[0] : channels;
    if (!channel?.doc_id) {
      return NextResponse.json({ status: "no_channel_match" }, { status: 404 });
    }

    const rag = await runStrictRagQuery({
      supabase,
      docId: channel.doc_id,
      query: question,
      scope: "published",
      logGap: true,
    });

    const handoff =
      typeof channel.config_json?.handoff_contact === "string"
        ? channel.config_json.handoff_contact
        : "";

    const origin = new URL(request.url).origin;
    const faqLink = `${origin}/f/${channel.slug}`;

    let replyText = rag.answer;
    if (rag.answered && rag.citations.length > 0) {
      const cites = rag.citations
        .map((c) => `- [${c.category_title}] ${c.question}`)
        .join("\n");
      replyText += `\n\nSources:\n${cites}\n\nBrowse the full FAQ: ${faqLink}`;
    } else if (!rag.answered) {
      replyText =
        `Thanks for reaching out! We don't have an answer to that in our ${channel.title} FAQ yet, so we've logged it for our team to review.` +
        (handoff ? `\n\nFor urgent help, contact: ${handoff}` : "") +
        `\n\nFull FAQ: ${faqLink}`;
    }

    const sendResult = await sendEmailReply({
      to: fromEmail,
      subject,
      text: replyText,
      inReplyTo: messageId,
    });

    return NextResponse.json({
      status: "processed",
      answered: rag.answered,
      gap_logged: rag.gap_logged,
      email_sent: sendResult.sent,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email webhook failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
