import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { CreatorStudio } from "@/components/CreatorStudio";

export const dynamic = "force-dynamic";

export default async function CreateFaqPage({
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

  const [{ data: sources }, { data: sessions }] = await Promise.all([
    supabase
      .from("source_materials")
      .select("*")
      .eq("doc_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("interview_sessions")
      .select("*")
      .eq("doc_id", id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa]">
      <Navbar userEmail={user.email} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <CreatorStudio
          doc={doc}
          initialSources={sources ?? []}
          initialSession={sessions?.[0] ?? null}
        />
      </main>
    </div>
  );
}
