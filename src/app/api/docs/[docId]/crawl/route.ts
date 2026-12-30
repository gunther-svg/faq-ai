import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { shallowCrawlUrl } from "@/lib/crawler";

const BodySchema = z.object({
  url: z.string().url(),
  maxPages: z.number().int().min(1).max(12).optional(),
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
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = BodySchema.parse(await request.json());

    // Confirm ownership
    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const pages = await shallowCrawlUrl(body.url, body.maxPages ?? 10);

    const rows = pages.map((page) => ({
      doc_id: docId,
      type: "url" as const,
      title: page.title,
      source_uri: page.url,
      extracted_text: page.text,
      crawl_meta_json: {
        wordCount: page.wordCount,
        depth: page.depth,
        seedUrl: body.url,
      },
      selected: true,
      status: "ready" as const,
    }));

    const { data: inserted, error } = await supabase
      .from("source_materials")
      .insert(rows)
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ pages: inserted ?? [], count: pages.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to crawl URL";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
