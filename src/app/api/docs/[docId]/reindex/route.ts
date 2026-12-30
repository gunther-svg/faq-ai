import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { reindexDraftDoc } from "@/lib/rag-indexer";

export async function POST(
  _request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    const { docId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const result = await reindexDraftDoc(supabase, docId);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reindex";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
