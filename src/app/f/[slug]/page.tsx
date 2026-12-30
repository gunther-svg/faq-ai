import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PublicFaqView } from "@/components/PublicFaqView";
import type { FaqVersion } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PublicFaqPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: doc } = await supabase
    .from("faq_docs")
    .select("id, title, slug, description, visibility, published_version_id")
    .eq("slug", slug)
    .maybeSingle();

  if (!doc || !doc.published_version_id) {
    notFound();
  }

  const { data: version } = await supabase
    .from("faq_versions")
    .select("id, doc_id, version_number, snapshot_json, is_published, note, created_at")
    .eq("id", doc.published_version_id)
    .maybeSingle();

  if (!version) {
    notFound();
  }

  return <PublicFaqView doc={doc} version={version as FaqVersion} />;
}
