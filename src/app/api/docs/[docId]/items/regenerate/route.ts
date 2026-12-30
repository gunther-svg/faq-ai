import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AiNotConfiguredError, generateText } from "@/lib/ai";
import { reindexDraftDoc } from "@/lib/rag-indexer";

const BodySchema = z.object({
  itemId: z.string().uuid(),
  instruction: z.string().max(400).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    const { docId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = BodySchema.parse(await request.json());

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id, title")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const { data: item } = await supabase
      .from("faq_items")
      .select("*")
      .eq("id", body.itemId)
      .eq("doc_id", docId)
      .maybeSingle();
    if (!item) return NextResponse.json({ error: "FAQ item not found" }, { status: 404 });

    const { text, provider } = await generateText({
      system:
        "You improve individual FAQ answers. Return ONLY the rewritten answer text — clear, direct, helpful, and accurate. Do not add invented facts or prices.",
      prompt: `FAQ Doc: ${doc.title}
Question: ${item.question}
Current Answer: ${item.answer}
Instruction: ${body.instruction || "Make this clearer, more concise, and better structured."}`,
      temperature: 0.35,
    });

    const newAnswer = text.trim().slice(0, 8000);
    const { data: updated, error } = await supabase
      .from("faq_items")
      .update({ answer: newAnswer })
      .eq("id", item.id)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await reindexDraftDoc(supabase, docId);

    return NextResponse.json({ item: updated, provider });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "AI_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to regenerate item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
