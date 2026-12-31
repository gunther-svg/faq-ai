import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createClient();

    const { data: doc } = await supabase
      .from("faq_docs")
      .select("id, title, slug, description, visibility, published_version_id")
      .eq("slug", slug)
      .in("visibility", ["unlisted", "public"])
      .not("published_version_id", "is", null)
      .maybeSingle();

    if (!doc) {
      return NextResponse.json(
        { error: "Published FAQ not found or private" },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      {
        id: doc.id,
        title: doc.title,
        slug: doc.slug,
        description: doc.description,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load FAQ metadata" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
