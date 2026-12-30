import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { buildSnapshotItems, reindexChunks } from "@/lib/rag-indexer";
import type { SnapshotCategory, Visibility } from "@/lib/types";

const BodySchema = z.object({
  visibility: z.enum(["private", "unlisted", "public"]).optional(),
  note: z.string().max(400).optional(),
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

    const body = BodySchema.parse(await request.json().catch(() => ({})));

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("*")
      .eq("id", docId)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const [{ data: categories }, { data: items }, { data: latestVersions }] =
      await Promise.all([
        supabase
          .from("faq_categories")
          .select("*")
          .eq("doc_id", docId)
          .order("position", { ascending: true }),
        supabase
          .from("faq_items")
          .select("*")
          .eq("doc_id", docId)
          .order("position", { ascending: true }),
        supabase
          .from("faq_versions")
          .select("version_number")
          .eq("doc_id", docId)
          .order("version_number", { ascending: false })
          .limit(1),
      ]);

    const snapshotCategories: SnapshotCategory[] = (categories ?? []).map((cat) => ({
      id: cat.id,
      title: cat.title,
      position: cat.position,
      items: (items ?? [])
        .filter((it) => it.category_id === cat.id)
        .map((it) => ({
          id: it.id,
          question: it.question,
          answer: it.answer,
          position: it.position,
        })),
    }));

    // Uncategorized items fallback
    const uncategorized = (items ?? []).filter(
      (it) => !it.category_id || !(categories ?? []).some((c) => c.id === it.category_id)
    );
    if (uncategorized.length > 0) {
      snapshotCategories.push({
        id: "general",
        title: "General",
        position: snapshotCategories.length,
        items: uncategorized.map((it) => ({
          id: it.id,
          question: it.question,
          answer: it.answer,
          position: it.position,
        })),
      });
    }

    const nextVersionNumber = (latestVersions?.[0]?.version_number ?? 0) + 1;

    // Unpublish old versions
    await supabase
      .from("faq_versions")
      .update({ is_published: false })
      .eq("doc_id", docId)
      .eq("is_published", true);

    const { data: version, error: verErr } = await supabase
      .from("faq_versions")
      .insert({
        doc_id: docId,
        version_number: nextVersionNumber,
        snapshot_json: {
          title: doc.title,
          description: doc.description,
          categories: snapshotCategories,
        },
        is_published: true,
        note: body.note ?? "",
      })
      .select("*")
      .single();

    if (verErr || !version) {
      return NextResponse.json(
        { error: verErr?.message || "Failed to create version snapshot" },
        { status: 500 }
      );
    }

    const nextVisibility: Visibility = body.visibility ?? (doc.visibility === "private" ? "unlisted" : doc.visibility);

    const { data: updatedDoc, error: docErr } = await supabase
      .from("faq_docs")
      .update({
        published_version_id: version.id,
        visibility: nextVisibility,
      })
      .eq("id", docId)
      .select("*")
      .single();

    if (docErr) {
      return NextResponse.json({ error: docErr.message }, { status: 500 });
    }

    const indexResult = await reindexChunks({
      supabase,
      docId,
      scope: "published",
      versionId: version.id,
      items: buildSnapshotItems(snapshotCategories),
    });

    return NextResponse.json({
      doc: updatedDoc,
      version,
      indexed: indexResult.indexed,
      embeddingModel: indexResult.model,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
