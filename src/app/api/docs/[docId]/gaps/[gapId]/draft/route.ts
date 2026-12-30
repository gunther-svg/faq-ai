import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AiNotConfiguredError, generateText } from "@/lib/ai";

export async function POST(
  request: Request,
  context: { params: Promise<{ docId: string; gapId: string }> }
) {
  try {
    const { docId, gapId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id, title, description")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const { data: gap } = await supabase
      .from("unanswered_gaps")
      .select("*")
      .eq("id", gapId)
      .eq("doc_id", docId)
      .maybeSingle();
    if (!gap) return NextResponse.json({ error: "Gap not found" }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const creatorHint = typeof body.hint === "string" ? body.hint : "";

    const { text, provider } = await generateText({
      system:
        "Draft a concise, helpful FAQ answer for a previously unanswered visitor question. If specific policy/pricing details aren't provided, include a clear [TODO: confirm detail] placeholder so the creator verifies it before publishing.",
      prompt: `FAQ Title: ${doc.title}
FAQ Description: ${doc.description}
Visitor Question: ${gap.canonical_question}
Creator Context/Hint: ${creatorHint || "(none provided)"}

Write ONLY the drafted answer text.`,
      temperature: 0.3,
    });

    return NextResponse.json({ draftAnswer: text.trim(), provider });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to draft answer";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
