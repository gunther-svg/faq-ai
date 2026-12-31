import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { FaqWorkspace } from "@/components/FaqWorkspace";

export const dynamic = "force-dynamic";

export default async function DocWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: doc } = await supabase
    .from("faq_docs")
    .select("*")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!doc) notFound();

  const [
    { data: categories },
    { data: items },
    { data: versions },
    { data: gaps },
    { data: channels },
  ] = await Promise.all([
    supabase
      .from("faq_categories")
      .select("*")
      .eq("doc_id", id)
      .order("position", { ascending: true }),
    supabase
      .from("faq_items")
      .select("*")
      .eq("doc_id", id)
      .order("position", { ascending: true }),
    supabase
      .from("faq_versions")
      .select("*")
      .eq("doc_id", id)
      .order("version_number", { ascending: false }),
    supabase
      .from("unanswered_gaps")
      .select("*")
      .eq("doc_id", id)
      .order("hit_count", { ascending: false }),
    supabase
      .from("faq_channels")
      .select("*")
      .eq("doc_id", id)
      .order("created_at", { ascending: true }),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa]">
      <Navbar userEmail={user.email} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <FaqWorkspace
          initialDoc={doc}
          initialCategories={categories ?? []}
          initialItems={items ?? []}
          initialVersions={versions ?? []}
          initialGaps={gaps ?? []}
          initialChannels={channels ?? []}
        />
      </main>
    </div>
  );
}
