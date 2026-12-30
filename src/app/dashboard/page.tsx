import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: docs } = await supabase
    .from("faq_docs")
    .select("*")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false });

  // Count open gaps per doc
  const docIds = (docs ?? []).map((d) => d.id);
  const gapCounts: Record<string, number> = {};
  const itemCounts: Record<string, number> = {};

  if (docIds.length > 0) {
    const [{ data: gaps }, { data: items }] = await Promise.all([
      supabase
        .from("unanswered_gaps")
        .select("doc_id")
        .in("doc_id", docIds)
        .eq("status", "open"),
      supabase.from("faq_items").select("doc_id").in("doc_id", docIds),
    ]);
    for (const g of gaps ?? []) {
      gapCounts[g.doc_id] = (gapCounts[g.doc_id] ?? 0) + 1;
    }
    for (const it of items ?? []) {
      itemCounts[it.doc_id] = (itemCounts[it.doc_id] ?? 0) + 1;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa]">
      <Navbar userEmail={user.email} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <DashboardClient
          userId={user.id}
          initialDocs={docs ?? []}
          gapCounts={gapCounts}
          itemCounts={itemCounts}
        />
      </main>
    </div>
  );
}
