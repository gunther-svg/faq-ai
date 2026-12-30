import type { SupabaseClient } from "@supabase/supabase-js";
import { embedTexts, toPgVector } from "./ai";
import type { SnapshotCategory } from "./types";

interface IndexItem {
  faq_item_id: string;
  category_title: string;
  question: string;
  answer: string;
}

export async function reindexChunks(params: {
  supabase: SupabaseClient;
  docId: string;
  scope: "draft" | "published";
  versionId: string | null;
  items: IndexItem[];
}) {
  const { supabase, docId, scope, versionId, items } = params;

  // Delete previous chunks for this doc + scope (for published, old version chunks are cleared too)
  if (scope === "draft") {
    await supabase
      .from("rag_chunks")
      .delete()
      .eq("doc_id", docId)
      .eq("scope", "draft");
  } else {
    await supabase
      .from("rag_chunks")
      .delete()
      .eq("doc_id", docId)
      .eq("scope", "published");
  }

  if (items.length === 0) return { indexed: 0, model: "none" };

  const contents = items.map(
    (item) => `Category: ${item.category_title}\nQ: ${item.question}\nA: ${item.answer}`
  );
  const { embeddings, model } = await embedTexts(contents);

  const rows = items.map((item, idx) => ({
    doc_id: docId,
    version_id: scope === "published" ? versionId : null,
    faq_item_id: item.faq_item_id,
    category_title: item.category_title,
    question: item.question,
    answer: item.answer,
    content: contents[idx],
    embedding: toPgVector(embeddings[idx]),
    embedding_model: embeddings[idx] ? model : "fts-only",
    scope,
  }));

  const { error } = await supabase.from("rag_chunks").insert(rows);
  if (error) throw new Error(`Failed to index RAG chunks: ${error.message}`);

  return { indexed: rows.length, model };
}

export async function reindexDraftDoc(supabase: SupabaseClient, docId: string) {
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase
      .from("faq_categories")
      .select("id, title, position")
      .eq("doc_id", docId)
      .order("position", { ascending: true }),
    supabase
      .from("faq_items")
      .select("id, category_id, question, answer, position")
      .eq("doc_id", docId)
      .order("position", { ascending: true }),
  ]);

  const catMap = new Map<string, string>();
  for (const c of categories ?? []) {
    catMap.set(c.id, c.title);
  }

  const indexItems: IndexItem[] = (items ?? []).map((it) => ({
    faq_item_id: it.id,
    category_title: (it.category_id && catMap.get(it.category_id)) || "General",
    question: it.question,
    answer: it.answer,
  }));

  return reindexChunks({
    supabase,
    docId,
    scope: "draft",
    versionId: null,
    items: indexItems,
  });
}

export function buildSnapshotItems(categories: SnapshotCategory[]): IndexItem[] {
  const out: IndexItem[] = [];
  for (const cat of categories) {
    for (const item of cat.items) {
      out.push({
        faq_item_id: item.id,
        category_title: cat.title,
        question: item.question,
        answer: item.answer,
      });
    }
  }
  return out;
}
